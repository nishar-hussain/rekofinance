"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { BaseError, encodeFunctionData, erc20Abi, formatEther, isAddressEqual, maxUint256, parseEther, zeroAddress, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useSwitchChain, useWalletClient } from "wagmi";
import { STOCKS, type StockId } from "../../src/lib/blue/pool";
import { chain, deployment, evcAbi, policyAbi, swapAbi, vaultAbi } from "../../src/lib/euler/contracts";

type Mode = "overview" | "earn" | "borrow" | "leverage";
type Action = "supply" | "withdraw" | "collateral" | "release" | "borrow" | "repay" | "leverage";

const actions: Record<Action, string> = {
  supply: "Supply mUSDT", withdraw: "Withdraw mUSDT", collateral: "Supply collateral",
  release: "Withdraw collateral", borrow: "Borrow mUSDT", repay: "Repay mUSDT", leverage: "Borrow and swap into collateral",
};
const sections: Record<Mode, string> = {
  overview: "Euler vaults", earn: "Earn", borrow: "Borrow", leverage: "Simplified leverage",
};
const amountLabel = (value: bigint | undefined) =>
  value === undefined ? "—" : Number(formatEther(value)).toLocaleString("en-US", { maximumFractionDigits: 6 });

export default function EulerApp({ mode }: { mode: Mode }) {
  const { address, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const client = usePublicClient({ chainId: chain.id });
  const wallet = useWalletClient({ chainId: chain.id }).data;
  const [stock, setStock] = useState<StockId>("TSLAB");
  const [action, setAction] = useState<Action>(mode === "earn" ? "supply" : mode === "leverage" ? "leverage" : "collateral");
  const [input, setInput] = useState("");
  const [repayAll, setRepayAll] = useState(false);
  const [status, setStatus] = useState("");
  const [hash, setHash] = useState<Hex>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const market = useQuery({
    queryKey: ["euler", chain.id, deployment?.debtVault, address, stock],
    enabled: !!client && !!deployment,
    refetchInterval: 15_000,
    async queryFn() {
      if (!client || !deployment) throw new Error("Missing deployment.");
      if (await client.getChainId() !== chain.id) throw new Error("The RPC is not on HashKey Chain Testnet.");
      const { debtVault, policy, markets, stable } = deployment;
      const [stockToken, collateralVault] = markets[stock];
      const user = address ?? zeroAddress;
      const vault = (address: Address) => ({ address, abi: vaultAbi }) as const;
      const [liquidity, debt, shares, collateralShares, ltv, eligibility, walletBalance, stockBalance, marketInfo] = await Promise.all([
        client.readContract({ ...vault(debtVault), functionName: "cash" }),
        client.readContract({ ...vault(debtVault), functionName: "debtOf", args: [user] }),
        client.readContract({ ...vault(debtVault), functionName: "balanceOf", args: [user] }),
        client.readContract({ ...vault(collateralVault), functionName: "balanceOf", args: [user] }),
        client.readContract({ address: policy, abi: policyAbi, functionName: "borrowingLtv", args: [collateralVault] }),
        client.readContract({ address: policy, abi: policyAbi, functionName: "eligibleUntil", args: [user] }),
        client.readContract({ address: stable, abi: erc20Abi, functionName: "balanceOf", args: [user] }),
        client.readContract({ address: stockToken, abi: erc20Abi, functionName: "balanceOf", args: [user] }),
        client.readContract({ address: policy, abi: policyAbi, functionName: "markets", args: [collateralVault] }),
      ]);
      const [supplied, collateral, health] = await Promise.all([
        client.readContract({ ...vault(debtVault), functionName: "convertToAssets", args: [shares] }),
        client.readContract({ ...vault(collateralVault), functionName: "convertToAssets", args: [collateralShares] }),
        debt === 0n ? undefined : client.readContract({ ...vault(debtVault), functionName: "accountLiquidity", args: [user, true] })
          .catch(() => undefined),
      ]);
      return { liquidity, debt, supplied, collateral, ltv, eligibility, walletBalance, stockBalance, price: marketInfo[1], health };
    },
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!deployment || !client || !wallet || !address || chainId !== chain.id || pending.current) return;
    const fullRepayment = action === "repay" && repayAll;
    if (!fullRepayment && !/^\d{1,35}(\.\d{1,18})?$/.test(input)) {
      setStatus("Enter a positive amount with up to 18 decimal places.");
      return;
    }
    const amount = fullRepayment ? 0n : parseEther(input);
    if (!fullRepayment && amount <= 0n) { setStatus("Enter a positive amount."); return; }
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
      setStatus(error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : "Transaction failed.");
    } finally {
      await market.refetch();
      pending.current = false;
      setBusy(false);
    }
  }

  const data = market.data;
  const options: Action[] = mode === "earn" ? ["supply", "withdraw"]
    : mode === "leverage" ? ["collateral", "leverage", "repay", "release"]
    : ["collateral", "borrow", "repay", "release"];

  return (
    <main id="app-main" tabIndex={-1}>
      <section className="app-masthead">
        <div className="wrap">
          <div className="app-heading"><h1>{sections[mode]}</h1></div>
          <p>Euler Vault Kit on HashKey Chain Testnet. All assets and price quotes in this demo are synthetic.</p>
          {!deployment ? (
            <><p>Configure an Euler deployment to use onchain markets.</p><Link href="/app/simulator">Open the simulator</Link></>
          ) : (
            <>
              <dl className="app-summary app-summary-overview">
                <div><dt>Available mUSDT</dt><dd>{amountLabel(data?.liquidity)}</dd></div>
                <div><dt>Your supplied mUSDT</dt><dd>{amountLabel(data?.supplied)}</dd></div>
                <div><dt>Your mUSDT debt</dt><dd>{amountLabel(data?.debt)}</dd></div>
                <div><dt>Liquidation health</dt><dd>{data?.health && data.health[1] > 0n ? (Number(data.health[0]) / Number(data.health[1])).toFixed(2) : "—"}</dd></div>
              </dl>
              {market.isError && <p role="alert">The Euler vault could not be read. <button type="button" onClick={() => void market.refetch()}>Retry</button></p>}
              {mode === "overview" ? (
                <p><Link href="/app/earn">Supply liquidity</Link> · <Link href="/app/borrow">Manage collateral and debt</Link></p>
              ) : (
                <form onSubmit={submit} className="app-form">
                  {mode !== "earn" && <>
                    <label>Collateral market <select disabled={busy} value={stock} onChange={event => setStock(event.target.value as StockId)}>
                      {STOCKS.map(item => <option value={item.id} key={item.id}>{item.name} · m{item.id}</option>)}
                    </select></label>
                    <p>Collateral supplied {amountLabel(data?.collateral)} · Wallet {amountLabel(data?.stockBalance)} · Demo price {amountLabel(data?.price)} mUSDT · Borrow LTV {data ? data.ltv / 100 + "%" : "—"}</p>
                    {data?.ltv === 0 && <p>New borrowing is paused for this market.</p>}
                    {address && data && data.eligibility <= BigInt(Math.floor(Date.now() / 1000)) &&
                      <p>This wallet needs demo eligibility from the market administrator.</p>}
                  </>}
                  <p>Wallet mUSDT {amountLabel(data?.walletBalance)}</p>
                  <label>Action <select disabled={busy} value={action} onChange={event => setAction(event.target.value as Action)}>
                    {options.map(option => <option value={option} key={option}>{actions[option]}</option>)}
                  </select></label>
                  {action === "repay" && <label><input type="checkbox" checked={repayAll} disabled={busy}
                    onChange={event => setRepayAll(event.target.checked)} /> Repay all accrued debt</label>}
                  {!(action === "repay" && repayAll) && <label>Amount <input inputMode="decimal" value={input}
                    onChange={event => setInput(event.target.value)} disabled={busy} /></label>}
                  {address && chainId !== chain.id
                    ? <button type="button" className="btn" onClick={() => switchChain({ chainId: chain.id })}>Switch to HashKey Testnet</button>
                    : <button type="submit" className="btn" disabled={!address || !wallet || busy || !data || market.isError}>{actions[action]}</button>}
                  {!address && <p>Connect your wallet from the navigation to continue.</p>}
                  <p role="status">{status} {hash && <a href={`${chain.blockExplorers.default.url}/tx/${hash}`}>View transaction</a>}</p>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
