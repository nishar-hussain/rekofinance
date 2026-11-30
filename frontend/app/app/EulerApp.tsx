"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { BaseError, encodeFunctionData, erc20Abi, isAddressEqual, maxUint256, parseEther, zeroAddress, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useSwitchChain, useWalletClient } from "wagmi";
import { STOCK_IDS, STOCKS, type StockId } from "../../src/lib/blue/pool";
import { chain, deployment, evcAbi, swapAbi, vaultAbi } from "../../src/lib/euler/contracts";

import { formatVaultAmount as amountLabel, readEulerWorkspace } from "../../src/lib/euler/workspace";

import EulerOverview from "./EulerOverview";
import WalletButton from "./WalletButton";
import TokenIcon from "../components/TokenIcon";
import "./transaction.css";

type Mode = "overview" | "earn" | "borrow" | "leverage";
type Action = "supply" | "withdraw" | "collateral" | "release" | "borrow" | "repay" | "leverage";

const actions: Record<Action, string> = {
  supply: "Supply mUSDT", withdraw: "Withdraw mUSDT", collateral: "Supply collateral",
  release: "Withdraw collateral", borrow: "Borrow mUSDT", repay: "Repay mUSDT", leverage: "Borrow and swap into collateral",
};
const sections = {
  earn: { title: "Earn", description: "Supply mock USDT to the shared Euler vault or withdraw your balance." },
  borrow: { title: "Borrow", description: "Use a mock stock as collateral for a testnet loan." },
  leverage: { title: "Leverage", description: "Borrow and add collateral in one Euler transaction." },
};
export default function EulerApp({ mode, initialStock = "TSLAB" }: { mode: Mode; initialStock?: StockId }) {
  const { address, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const client = usePublicClient({ chainId: chain.id });
  const wallet = useWalletClient({ chainId: chain.id }).data;
  const [stock, setStock] = useState<StockId>(initialStock);
  const [action, setAction] = useState<Action>(mode === "earn" ? "supply" : mode === "leverage" ? "leverage" : "collateral");
  const [input, setInput] = useState("");
  const [repayAll, setRepayAll] = useState(false);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [hash, setHash] = useState<Hex>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const markets = mode === "overview" ? STOCK_IDS : mode === "earn" ? [] : [stock];
  const market = useQuery({
    queryKey: ["euler", chain.id, deployment?.debtVault, address, markets],
    enabled: !!client && !!deployment,
    refetchInterval: 15_000,
    queryFn: () => readEulerWorkspace(client!, address, markets),
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!deployment || !client || !wallet || !address || chainId !== chain.id || pending.current) return;
    setFailed(false);
    const fullRepayment = action === "repay" && repayAll;
    if (!fullRepayment && !/^\d{1,35}(\.\d{1,18})?$/.test(input)) {
      setFailed(true);
      setStatus("Enter a positive amount with up to 18 decimal places.");
      return;
    }
    const amount = fullRepayment ? 0n : parseEther(input);
    if (!fullRepayment && amount <= 0n) {
      setFailed(true);
      setStatus("Enter a positive amount.");
      return;
    }
    const { debtVault, evc, stable, swap, markets } = deployment;
    const [stockToken, collateral] = markets[stock];
    pending.current = true;
    setBusy(true);
    setHash(undefined);
    try {
      if (await client.getChainId() !== chain.id) throw new Error("Incorrect RPC network.");
      async function send(to: Address, data: Hex, label: string) {
        setStatus(`Checking ${label}…`);
        await client!.call({ account: address, to, data });
        setStatus(`Confirm ${label} in your wallet.`);
        const hash = await wallet!.sendTransaction({ chain, account: address!, to, data });
        setHash(hash);
        const receipt = await client!.waitForTransactionReceipt({ hash, timeout: 120_000 });
        if (receipt.status !== "success") throw new Error(`${label} reverted.`);
      }
      async function approve(token: Address, spender: Address, required: bigint) {
        const allowance = await client!.readContract({ address: token, abi: erc20Abi, functionName: "allowance", args: [address!, spender] });
        if (allowance < required) {
          await send(token, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spender, required] }), "token approval");
        }
      }

      if (action === "supply" || action === "collateral") {
        const isSupply = action === "supply";
        const target = isSupply ? debtVault : collateral;
        await approve(isSupply ? stable : stockToken, target, amount);
        await send(target, encodeFunctionData({ abi: vaultAbi, functionName: "deposit", args: [amount, address] }), actions[action]);
      } else if (action === "withdraw" || action === "release") {
        await send(action === "withdraw" ? debtVault : collateral,
          encodeFunctionData({ abi: vaultAbi, functionName: "withdraw", args: [amount, address, address] }), actions[action]);
      } else if (action === "repay") {
        const debt = await client.readContract({ address: debtVault, abi: vaultAbi, functionName: "debtOf", args: [address] });
        if (!debt) throw new Error("This account has no debt.");
        if (!fullRepayment && amount > debt) throw new Error("Use Repay all to close the position.");
        const walletBalance = await client.readContract({ address: stable, abi: erc20Abi, functionName: "balanceOf", args: [address] });
        const buffer = debt + debt / 100n + 1n;
        const required = fullRepayment ? (walletBalance < buffer ? walletBalance : buffer) : amount;
        if (fullRepayment && walletBalance < debt) throw new Error("Your wallet balance is below the accrued debt.");
        await approve(stable, debtVault, required);
        await send(debtVault, encodeFunctionData({
          abi: vaultAbi, functionName: "repay", args: [fullRepayment ? maxUint256 : amount, address],
        }), actions[action]);
      } else {
        const item = (targetContract: Address, data: Hex) => ({
          targetContract, data, value: 0n, onBehalfOfAccount: targetContract === evc ? zeroAddress : address,
        });
        const enabled = await client.readContract({ address: evc, abi: evcAbi, functionName: "getCollaterals", args: [address] });
        const other = enabled.filter(vault => !isAddressEqual(vault, collateral));
        if (other.length && data?.debt) throw new Error("Repay the current loan before choosing another collateral market.");
        if (other.some(vault => !Object.values(markets).some(([, known]) => isAddressEqual(vault, known)))) {
          throw new Error("Disable external collateral in the EVC before borrowing.");
        }
        const batch = [
          ...other.map(vault => item(evc, encodeFunctionData({
            abi: evcAbi, functionName: "disableCollateral", args: [address, vault],
          }))),
          item(evc, encodeFunctionData({ abi: evcAbi, functionName: "enableCollateral", args: [address, collateral] })),
          item(evc, encodeFunctionData({ abi: evcAbi, functionName: "enableController", args: [address, debtVault] })),
          item(debtVault, encodeFunctionData({ abi: vaultAbi, functionName: "borrow", args: [amount, address] })),
        ];
        if (action === "leverage") {
          const output = await client.readContract({ address: swap, abi: swapAbi, functionName: "quote", args: [collateral, amount] });
          const minimum = output * 995n / 1_000n;
          if (!minimum) throw new Error("The swap amount is too small.");
          await approve(stable, swap, amount);
          await approve(stockToken, collateral, minimum);
          const expiry = (await client.getBlock()).timestamp + 180n;
          batch.push(
            item(swap, encodeFunctionData({ abi: swapAbi, functionName: "buy", args: [collateral, amount, minimum, expiry] })),
            item(collateral, encodeFunctionData({ abi: vaultAbi, functionName: "deposit", args: [minimum, address] })),
          );
        }
        await send(evc, encodeFunctionData({ abi: evcAbi, functionName: "batch", args: [batch] }), actions[action]);
      }
      setInput("");
      setStatus(`${actions[action]} confirmed.`);
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : "Transaction failed.");
    } finally {
      await market.refetch();
      pending.current = false;
      setBusy(false);
    }
  }

  const data = market.data;
  const selected = selected?.collateralMarkets.find(item => item.id === stock)?.data;
  const options: Action[] = mode === "earn" ? ["supply", "withdraw"]
    : mode === "leverage" ? ["collateral", "leverage", "repay", "release"]
    : ["collateral", "borrow", "repay", "release"];

  if (mode === "overview") {
    return <EulerOverview data={data} configured={!!deployment} pending={!!deployment && market.isPending}
      failed={market.isError} connected={!!address} refresh={() => void market.refetch()} />;
  }

  const info = sections[mode];
  const asset = action === "collateral" || action === "release" ? `m${stock}` : "mUSDT";

  function selectAction(option: Action) {
    setAction(option);
    setInput("");
    setRepayAll(false);
    setStatus("");
    setFailed(false);
    setHash(undefined);
  }

  return (
    <main id="app-main" tabIndex={-1} className="euler-page">
      <header className="euler-page-header">
        <div><h1>{info.title}</h1><p>{info.description}</p></div>
        <Link className="loki-button secondary" href="/app/dashboard">Back to overview</Link>
      </header>
      {!deployment ? (
        <div className="euler-notice">
          <div><strong>Vault connection unavailable</strong><p>Configure an Euler deployment to use transactions.</p></div>
          <Link className="loki-button secondary" href="/app/simulator">Open simulator</Link>
        </div>
      ) : (
        <>
          {market.isError && (
            <div className="euler-notice" role="alert">
              <strong>Vault data couldn’t load</strong>
              <button type="button" className="loki-button secondary" onClick={() => void market.refetch()}>Retry</button>
            </div>
          )}
          {market.isPending && <p className="euler-load" role="status">Loading vault data…</p>}
          <div className="euler-transaction-grid">
            <form onSubmit={submit} className="euler-ticket">
              <div className="euler-ticket-actions" role="group" aria-label="Transaction action">
                {options.map(option => (
                  <button key={option} type="button" aria-pressed={option === action} disabled={busy} onClick={() => selectAction(option)}>
                    {option === "leverage" ? "Increase leverage" : actions[option]}
                  </button>
                ))}
              </div>
              {mode !== "earn" && (
                <label className="euler-field">Collateral market
                  <select disabled={busy} value={stock} onChange={event => setStock(event.target.value as StockId)}>
                    {STOCKS.map(item => <option value={item.id} key={item.id}>{item.name} · m{item.id}</option>)}
                  </select>
                </label>
              )}
              {action === "repay" && (
                <label className="euler-repay"><input type="checkbox" checked={repayAll} disabled={busy}
                  onChange={event => setRepayAll(event.target.checked)} /> Repay all accrued debt</label>
              )}
              {!(action === "repay" && repayAll) && (
                <label className="euler-field">Amount
                  <span className="euler-amount-field">
                    <input inputMode="decimal" placeholder="0.00" value={input}
                      onChange={event => setInput(event.target.value)} disabled={busy} />
                    <span>{asset}</span>
                  </span>
                </label>
              )}
              {(action === "borrow" || action === "leverage") && selected?.ltv === 0 &&
                <p className="euler-ticket-hint">New borrowing is paused for this market.</p>}
              {(action === "borrow" || action === "leverage") && address && data?.eligibility !== undefined &&
                data.eligibility <= BigInt(Math.floor(Date.now() / 1000)) &&
                <p className="euler-ticket-hint">This wallet needs testnet eligibility from the vault administrator.</p>}
              {!address ? <WalletButton /> : chainId !== chain.id
                ? <button type="button" className="loki-button" onClick={() => switchChain({ chainId: chain.id })}>Switch to HashKey Testnet</button>
                : <button type="submit" className="loki-button" disabled={!wallet || busy || !data || market.isError}>
                    {busy ? "Transaction in progress…" : actions[action]}
                  </button>}
              {(status || hash) && (
                <p className={`euler-feedback${failed ? " failed" : ""}`} role={failed ? "alert" : "status"}>
                  {status} {hash && <a href={`${chain.blockExplorers.default.url}/tx/${hash}`}>View transaction</a>}
                </p>
              )}
            </form>
            <aside className="euler-ticket euler-ticket-summary" aria-label="Vault balances">
              <h2><TokenIcon symbol={mode === "earn" ? "USDT" : stock} size={28} /> {mode === "earn" ? "Shared vault" : STOCKS.find(item => item.id === stock)?.name}</h2>
              <dl>
                <div><dt>Wallet mUSDT</dt><dd>{amountLabel(data?.walletBalance)}</dd></div>
                <div><dt>Available liquidity</dt><dd>{amountLabel(data?.liquidity)} mUSDT</dd></div>
                {mode === "earn" ? <div><dt>Your supplied mUSDT</dt><dd>{amountLabel(data?.supplied)}</dd></div> : <>
                  <div><dt>Collateral supplied</dt><dd>{amountLabel(selected?.collateral)}</dd></div>
                  <div><dt>Stock tokens in wallet</dt><dd>{amountLabel(selected?.stockBalance)}</dd></div>
                  <div><dt>Demo price</dt><dd>{selected ? `${amountLabel(selected.price, 2)} mUSDT` : "—"}</dd></div>
                  <div><dt>Borrow LTV</dt><dd>{selected ? `${selected.ltv / 100}%` : "—"}</dd></div>
                  <div><dt>Accrued debt</dt><dd>{amountLabel(data?.debt)} mUSDT</dd></div>
                </>}
              </dl>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
