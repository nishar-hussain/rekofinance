"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import styles from "./euler.module.css";
import TokenIcon from "../components/TokenIcon";
import { parseAbi } from "viem";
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
const amountLabel = (value: bigint | undefined) =>
  value === undefined ? "—" : Number(formatEther(value)).toLocaleString("en-US", { maximumFractionDigits: 6 });

export default function EulerApp({ mode }: { mode: Mode }) {
  const { address, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const client = usePublicClient({ chainId: chain.id });
  const wallet = useWalletClient({ chainId: chain.id }).data;
  const [stock, setStock] = useState<StockId>("TSLAB");
  const [action, setAction] = useState<Action>(mode === "earn" ? "supply" : mode === "leverage" ? "leverage" : "borrow");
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
      const { debtVault, policy, markets, stable, calendar } = deployment;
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
      const [rows, totalAssets, totalBorrows, rate, fee, caps] = await Promise.all([
        Promise.all(STOCKS.map(async item => {
          const [token, vaultAddress] = markets[item.id];
          const [info, limit, threshold, session, balance] = await Promise.all([
            client.readContract({ address: policy, abi: policyAbi, functionName: "markets", args: [vaultAddress] }),
            client.readContract({ address: policy, abi: policyAbi, functionName: "borrowingLtv", args: [vaultAddress] }),
            client.readContract({ ...vault(debtVault), functionName: "LTVLiquidation", args: [vaultAddress] }),
            client.readContract({ address: calendar, abi: parseAbi(["function status(address) view returns (uint8)"]), functionName: "status", args: [token] }),
            client.readContract({ ...vault(vaultAddress), functionName: "balanceOf", args: [user] }),
          ]);
          const deposited = await client.readContract({ ...vault(vaultAddress), functionName: "convertToAssets", args: [balance] });
          return { ...item, price: info[1], healthySince: info[3], lastReport: info[4], ltv: limit, threshold, session, deposited };
        })),
        client.readContract({ ...vault(debtVault), functionName: "totalAssets" }),
        client.readContract({ ...vault(debtVault), functionName: "totalBorrows" }),
        client.readContract({ ...vault(debtVault), functionName: "interestRate" }),
        client.readContract({ ...vault(debtVault), functionName: "interestFee" }),
        client.readContract({ ...vault(debtVault), functionName: "caps" }),
      ]);
      const borrowApr = Number(rate) / 1e27 * 365.2425 * 86400 * 100;
      const utilization = totalAssets > 0n ? Number(totalBorrows) / Number(totalAssets) : 0;
      const blockTime = (await client.getBlock()).timestamp;
      return { blockTime, liquidity, debt, supplied, collateral, ltv, eligibility, walletBalance, stockBalance, price: marketInfo[1], health,
        rows, totalAssets, totalBorrows, borrowApr, supplyApr: borrowApr * utilization * (1 - fee / 10000), utilization, caps };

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
        const token = isSupply ? stable : stockToken;
        const symbol = isSupply ? "mUSDT" : `m${stock}`;
        const balance = await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] });
        if (amount > balance) {
          throw new Error(`Your connected wallet holds ${amountLabel(balance)} ${symbol}. Select the token you own or enter a smaller amount.`);
        }
        await approve(token, target, amount);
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
        const [expiry, currentLtv, block] = await Promise.all([
          client.readContract({ address: deployment.policy, abi: policyAbi, functionName: "eligibleUntil", args: [address] }),
          client.readContract({ address: deployment.policy, abi: policyAbi, functionName: "borrowingLtv", args: [collateral] }),
          client.getBlock(),
        ]);
        if (expiry <= block.timestamp) throw new Error("This wallet needs active demo borrowing eligibility from the administrator.");
        if (currentLtv === 0) throw new Error("Borrowing is paused. The market needs healthy keeper reports for 30 continuous minutes. Collateral deposits and repayments remain available.");
        if (borrowBlock) throw new Error(borrowBlock);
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
  const earn = mode === "earn";
  const overview = mode === "overview";
  const options: Action[] = earn ? ["supply", "withdraw"] : mode === "leverage" ? ["leverage", "repay", "collateral", "release"] : ["borrow", "repay", "collateral", "release"];
  const tabNames: Record<Action, string> = { supply: "Supply", withdraw: "Withdraw", borrow: "Borrow", repay: "Repay", collateral: "Supply", release: "Withdraw", leverage: "Leverage" };
  const personal = (value: bigint | undefined) => address ? amountLabel(value) : "—";
  const selected = data?.rows.find(row => row.id === stock);
  const unit = action === "collateral" || action === "release" ? `m${stock}` : "mUSDT";
  const collateralValue = data ? data.collateral * data.price / 10n ** 18n : undefined;
  const totalCollateral = data?.rows.reduce((sum, row) => sum + row.deposited * row.price / 10n ** 18n, 0n);
  const limit = data && collateralValue !== undefined ? collateralValue * BigInt(data.ltv) / 10000n : 0n;
  const remaining = data && limit > data.debt ? limit - data.debt : 0n;
  const min = (a: bigint, b: bigint) => a < b ? a : b;
  const available = !data ? undefined : action === "collateral" ? data.stockBalance : action === "release" ? (data.debt > 0n ? 0n : data.collateral) : action === "withdraw" ? min(data.supplied, data.liquidity) : action === "borrow" || action === "leverage" ? min(remaining, data.liquidity) : action === "repay" ? min(data.walletBalance, data.debt) : data.walletBalance;
  const health = !address || !data ? "—" : data.debt === 0n ? "No debt" : data.health && data.health[1] > 0n ? (Number(data.health[0]) / Number(data.health[1])).toFixed(2) : "Unavailable";
  const capLabel = (raw: number | undefined) => raw === undefined ? "—" : raw === 0 ? "Uncapped" : amountLabel(10n ** BigInt(raw & 63) * BigInt(raw >> 6) / 100n) + " mUSDT";
  const sessionNames = ["Open", "Extended", "Overnight", "Weekend", "Halted", "Corporate action"];
  const changeAction = (next: Action) => { setAction(next); setInput(""); setRepayAll(false); setStatus(""); setHash(undefined); };
  const chooseStock = (next: StockId) => { setStock(next); setInput(""); setStatus(""); setHash(undefined); };
  const supplying = action === "supply" || action === "collateral";
  const supplyBalance = action === "collateral" ? data?.stockBalance : data?.walletBalance;
  let supplyBalanceError = "";
  if (address && supplying && supplyBalance !== undefined) {
    if (supplyBalance === 0n) supplyBalanceError = `Your wallet holds no ${unit}. ${action === "collateral" ? "Select the stock token you own from the collateral table." : "You need mUSDT in your wallet to supply this vault."}`;
    else if (/^\d{1,35}(\.\d{1,18})?$/.test(input) && parseEther(input) > supplyBalance) supplyBalanceError = `You have ${amountLabel(supplyBalance)} ${unit}. Enter a smaller amount or use Max.`;
  }
  const borrowing = action === "borrow" || action === "leverage";
  let marketBlock = "";
  if (data && selected && data.ltv === 0) {
    if (selected.session >= 4) marketBlock = "Borrowing is paused by the market session. Deposits and repayments remain available.";
    else if (selected.lastReport === 0n) marketBlock = "Waiting for healthy keeper reports. Borrowing opens after 30 continuous minutes of healthy reports.";
    else if (data.blockTime - selected.lastReport >= 600n) marketBlock = "Keeper reports are stale. Restart the keeper and allow 30 minutes of healthy reports.";
    else if (data.blockTime - selected.healthySince < 1800n) marketBlock = `Keeper recovery in progress. About ${Math.ceil(Number(1800n - (data.blockTime - selected.healthySince)) / 60)} minutes remain before borrowing can open. Keep the keeper running.`;
    else marketBlock = "Borrowing is paused by the market policy. Wait for the next healthy keeper report.";
  }
  let borrowBlock = "";
  if (address && borrowing && data) {
    if (data.eligibility <= data.blockTime) borrowBlock = "This wallet needs active demo borrowing eligibility from the administrator.";
    else if (marketBlock) borrowBlock = marketBlock;
    else if (data.collateral === 0n) borrowBlock = "Supply this stock as collateral before borrowing.";
    else if (available === 0n) borrowBlock = "No borrowing capacity is available for this position.";
    else if (available !== undefined && /^\d{1,35}(\.\d{1,18})?$/.test(input) && parseEther(input) > available) borrowBlock = `Amount exceeds your current borrowing capacity of ${amountLabel(available)} mUSDT.`;
  }
  const maxAmount = () => { if (available !== undefined) { setInput(formatEther(available)); if (action === "repay" && data && data.walletBalance >= data.debt) setRepayAll(true); } };
  const riskDetails = <dl className={styles.details}>
    <div><dt>Pool liquidity</dt><dd>{amountLabel(data?.liquidity)} mUSDT</dd></div>
    <div><dt>Utilisation</dt><dd>{data ? (data.utilization * 100).toFixed(1) + "%" : "—"}</dd></div>
    <div><dt>Supply cap</dt><dd>{capLabel(data?.caps[0])}</dd></div>
    <div><dt>Shared borrow cap</dt><dd>{capLabel(data?.caps[1])}</dd></div>
    {!earn && <div><dt>Liquidation threshold</dt><dd>{selected ? selected.threshold / 100 + "%" : "—"}</dd></div>}
  </dl>;

  return <main id="app-main" tabIndex={-1} className={styles.page}>
    <section className={styles.hero}><div className="wrap">
      <div className="app-heading"><h1>{overview ? <>Your <em>dashboard.</em></> : earn ? <>Earn <em>with mUSDT.</em></> : mode === "leverage" ? <>Build <em>your position.</em></> : <>Borrow <em>against stocks.</em></>}</h1>
        {overview && <div className={styles.links}><Link href="/app/earn">Supply mUSDT</Link><Link href="/app/borrow">Borrow mUSDT</Link></div>}
      </div>
      <dl className={`${styles.stats} ${overview ? styles.statsWide : ""}`}>
        {overview ? <><div className={styles.highlight}><dt>Net position · mUSDT</dt><dd>{personal(data && totalCollateral !== undefined ? data.supplied + totalCollateral - data.debt : undefined)}</dd></div><div><dt>Collateral · demo value</dt><dd>{personal(totalCollateral)}</dd></div><div><dt>Debt · mUSDT</dt><dd>{personal(data?.debt)}</dd></div><div><dt>Supplied · mUSDT</dt><dd>{personal(data?.supplied)}</dd></div></> : earn ? <><div><dt>Your supplied mUSDT</dt><dd>{personal(data?.supplied)}</dd></div><div><dt>Wallet mUSDT</dt><dd>{personal(data?.walletBalance)}</dd></div></> : <><div><dt>Collateral · demo mUSDT value</dt><dd>{personal(totalCollateral)}</dd></div><div><dt>Debt (mUSDT)</dt><dd>{personal(data?.debt)}</dd></div></>}
      </dl>
    </div></section>
    <div className={`wrap ${styles.content}`}>
      {!deployment ? <p>Configure the Euler deployment to use this market. <Link href="/app/simulator">Open the simulator</Link></p> : <>
        {market.isError && <div role="alert" className={styles.notice}>Market data could not be loaded. <button type="button" onClick={() => void market.refetch()}>Retry</button></div>}
        {overview ? <div className={styles.overview}>
          <section className={styles.panel}><header className={styles.panelHead}><h2>Borrow position</h2><span>Stock collateral</span></header><div className={styles.body}>
            {!address ? <p>Connect your wallet to view your borrow position.</p> : !data ? <p>Loading your position…</p> : <>{data.rows.filter(row => row.deposited > 0n).map(row => <div className={styles.positionRow} key={row.id}><span className={styles.asset}><TokenIcon symbol={row.id} /><strong>m{row.id}</strong></span><span>{amountLabel(row.deposited)} supplied</span></div>)}{totalCollateral === 0n && data.debt === 0n && <p>No collateral or debt yet.</p>}<dl className={styles.details}><div><dt>Debt</dt><dd>{personal(data.debt)} mUSDT</dd></div><div><dt>Health factor</dt><dd>{health}</dd></div></dl></>}
            <Link className={styles.outlineLink} href="/app/borrow">Manage collateral</Link></div></section>
          <section className={styles.panel}><header className={styles.panelHead}><h2>Earn position</h2><span>mUSDT pool</span></header><div className={styles.body}><p>{!address ? "Connect your wallet to view your deposits." : data?.supplied === 0n ? "No mUSDT supplied yet." : `${personal(data?.supplied)} mUSDT supplied`}</p><dl className={styles.details}><div><dt>Wallet mUSDT</dt><dd>{personal(data?.walletBalance)}</dd></div><div><dt>Supply APR · variable</dt><dd>{data ? data.supplyApr.toFixed(2) + "%" : "—"}</dd></div></dl><Link className={styles.outlineLink} href="/app/earn">Manage deposits</Link></div></section>
        </div> : <div className={styles.workspace}>
          <section className={styles.panel}>
            <header className={styles.panelHead}><h2>{earn ? "mUSDT pool" : "Collateral"}</h2><span>{earn ? "One shared reserve" : "One collateral per new loan"}</span></header>
            <div className={styles.tableScroll}>
              {earn ? <table className={styles.table}><thead><tr><th>Asset</th><th>Supply APR</th><th>Borrow APR</th><th>Available</th></tr></thead><tbody><tr className={styles.selected}><td><span className={styles.asset}><TokenIcon symbol="USDT" /><span><strong>mUSDT</strong><small>Euler lending vault</small></span></span></td><td className={styles.blue}>{data ? data.supplyApr.toFixed(2) + "%" : "—"}</td><td>{data ? data.borrowApr.toFixed(2) + "%" : "—"}</td><td>{amountLabel(data?.liquidity)}</td></tr></tbody></table> : <table className={styles.table}><thead><tr><th>Stock</th><th>Demo price</th><th>Borrow LTV</th><th>Status</th><th>Liq. threshold</th></tr></thead><tbody>
                {STOCKS.map(item => { const row = data?.rows.find(row => row.id === item.id); return <tr key={item.id} className={stock === item.id ? styles.selected : ""}>
                  <td><button type="button" className={styles.assetButton} aria-pressed={stock === item.id} disabled={busy} onClick={() => chooseStock(item.id)}><TokenIcon symbol={item.id} size={32} /><span><strong>m{item.id}</strong><small>{item.name}</small></span></button></td>
                  <td>{row ? Number(formatEther(row.price)).toFixed(2) : "—"}</td><td className={styles.blue}>{row ? row.ltv / 100 + "%" : "—"}</td><td>{row ? sessionNames[row.session] ?? "Unknown" : "—"}<small>{row ? row.ltv === 0 ? "Borrowing paused" : "Borrowing open" : "Loading"}</small></td><td>{row ? row.threshold / 100 + "%" : "—"}</td>
                </tr>; })}
              </tbody></table>}
            </div>
            {earn && <div className={styles.body}><dl className={styles.details}><div><dt>Total supplied</dt><dd>{amountLabel(data?.totalAssets)} mUSDT</dd></div><div><dt>Total borrowed</dt><dd>{amountLabel(data?.totalBorrows)} mUSDT</dd></div></dl>{riskDetails}<p className={styles.muted}>All five collateral markets borrow from this shared mUSDT vault.</p></div>}
          </section>
          <form onSubmit={submit} className={styles.ticket} aria-busy={busy}>
            <header className={styles.ticketHead}><span className={styles.asset}><TokenIcon symbol={earn ? "USDT" : stock} size={36} /><strong>{earn ? "mUSDT pool" : `m${stock} / mUSDT`}</strong></span><span className={styles.apr}>{earn ? "Supply APR" : "Borrow APR"}<strong>{data ? (earn ? data.supplyApr : data.borrowApr).toFixed(2) + "%" : "—"}</strong></span></header>
            <div className={styles.body}>
              {!earn && data?.ltv === 0 && <div className={styles.notice}><strong>New borrowing is paused.</strong> {marketBlock}</div>}
              {address && data && data.eligibility <= BigInt(Math.floor(Date.now() / 1000)) && !earn && <div className={styles.notice}>This wallet needs demo eligibility from the market administrator.</div>}
              <div className={styles.tabs} role="group" aria-label="Transaction action">{options.map(option => <button type="button" key={option} disabled={busy} aria-pressed={action === option} onClick={() => changeAction(option)}>{tabNames[option]}</button>)}</div>
              <div className={styles.amountHeading}><label htmlFor="euler-amount">Amount</label><span>{personal(available)} {unit} available</span></div>
              <div className={styles.amountBox}><input id="euler-amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={input} disabled={busy || (action === "repay" && repayAll)} onChange={event => setInput(event.target.value)} aria-describedby="amount-help" /><span>{unit}</span><button type="button" onClick={maxAmount} disabled={!address || busy || available === undefined || (borrowing && !!marketBlock)}>Max</button></div>
              {action === "repay" && <label className={styles.checkbox}><input type="checkbox" checked={repayAll} disabled={busy} onChange={event => setRepayAll(event.target.checked)} />Repay all accrued debt</label>}
              <p id="amount-help" className={styles.help}>{supplyBalanceError || borrowBlock || (!address ? "Connect your wallet to view balances and continue." : action === "release" && data && data.debt > 0n ? "Repay all debt before withdrawing collateral." : action === "borrow" ? "Supply stock collateral first, then borrow mUSDT." : action === "leverage" ? "Borrow mUSDT, swap it into this stock, and deposit the purchased collateral." : action === "repay" ? "Repay all includes interest accrued up to repayment." : `Enter the amount of ${unit} to ${tabNames[action].toLowerCase()}.`)}</p>
              <div className={styles.position}><p>CURRENT POSITION</p><dl className={styles.details}>{earn ? <><div><dt>Your supplied mUSDT</dt><dd>{personal(data?.supplied)}</dd></div><div><dt>Wallet mUSDT</dt><dd>{personal(data?.walletBalance)}</dd></div></> : <><div><dt>Selected collateral · mUSDT value</dt><dd>{personal(collateralValue)}</dd></div><div><dt>Borrow limit · {data ? data.ltv / 100 : "—"}% LTV</dt><dd>{address && data ? amountLabel(limit) : "—"} mUSDT</dd></div><div><dt>Debt (mUSDT)</dt><dd>{personal(data?.debt)}</dd></div><div><dt>Health factor</dt><dd>{health}</dd></div></>}</dl></div>
              {address && chainId !== chain.id ? <button className={styles.submit} type="button" onClick={() => switchChain({ chainId: chain.id })}>Switch to HashKey Testnet</button> : <button className={styles.submit} type="submit" disabled={!address || !wallet || busy || !data || market.isError || !!supplyBalanceError || !!borrowBlock}>{busy ? "Transaction in progress…" : actions[action]}</button>}
              <div role="status" className={styles.status}>{status} {hash && <a href={`${chain.blockExplorers.default.url}/tx/${hash}`}>View transaction</a>}</div>
              <details className={styles.disclosure}><summary>{earn ? "Pool details" : "Risk and market details"}</summary>{riskDetails}<p>Mock assets and synthetic prices. Rates are variable. Borrow limits also depend on eligibility and shared vault capacity.</p><a href={`${chain.blockExplorers.default.url}/address/${deployment.debtVault}`} target="_blank" rel="noreferrer">View vault on HashKey Explorer</a></details>
            </div>
          </form>
        </div>}
      </>}
      <p className={styles.footer}>Demo market on HashKey Chain Testnet using Euler vaults. Tokens and prices are synthetic. Transactions use testnet HSK. <Link href="/app/simulator">Open the simulator.</Link></p>
    </div>
  </main>;
}
