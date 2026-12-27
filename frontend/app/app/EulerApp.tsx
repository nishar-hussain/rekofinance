"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import styles from "./euler.module.css";
import TokenIcon from "../components/TokenIcon";
import { parseAbi } from "viem";
import { useRef, useState, type FormEvent } from "react";
import { BaseError, encodeFunctionData, erc20Abi, formatEther, formatUnits, isAddressEqual, maxUint256, parseEther, parseUnits, zeroAddress, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useSwitchChain, useWalletClient } from "wagmi";
import PriceChart from "./PriceChart";
import { PRICE_AS_OF, STOCKS, formatDayChange, formatStockPrice, priceSeries, stockById, stockLabel, type StockId } from "../../src/lib/euler/stocks";
import { chain, deployment, evcAbi, policyAbi, swapAbi, vaultAbi } from "../../src/lib/euler/contracts";

type Mode = "overview" | "earn" | "borrow" | "leverage";
type Action = "supply" | "withdraw" | "collateral" | "release" | "borrow" | "repay" | "leverage";

const actions: Record<Action, string> = {
  supply: "Supply USDC", withdraw: "Withdraw USDC", collateral: "Supply collateral",
  release: "Withdraw collateral", borrow: "Borrow USDC", repay: "Repay USDC", leverage: "Borrow and swap into collateral",
};
const USDC_DECIMALS = 6;
const amountLabel = (value: bigint | undefined) =>
  value === undefined ? "—" : Number(formatUnits(value, USDC_DECIMALS)).toLocaleString("en-US", { maximumFractionDigits: 6 });
const stockAmountLabel = (value: bigint | undefined) =>
  value === undefined ? "—" : Number(formatEther(value)).toLocaleString("en-US", { maximumFractionDigits: 6 });

export default function EulerApp({ mode }: { mode: Mode }) {
  const { address, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const client = usePublicClient({ chainId: chain.id });
  const wallet = useWalletClient({ chainId: chain.id }).data;
  const [stock, setStock] = useState<StockId>("TSLAB");
  const [query, setQuery] = useState("");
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
      if (await client.getChainId() !== chain.id) throw new Error("The RPC is not on Ink Sepolia.");
      const { debtVault, policy, markets, stable, calendar } = deployment;
      const selectedMarket = markets[stock];
      if (!selectedMarket) throw new Error("Selected stock is not listed.");
      const [stockToken, collateralVault] = selectedMarket;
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
      const calendarAbi = parseAbi(["function status(address) view returns (uint8)"]);
      const listed = STOCKS.filter(item => markets[item.id]);
      const marketReads = listed.flatMap(item => {
        const [token, vaultAddress] = markets[item.id];
        return [
          { address: policy, abi: policyAbi, functionName: "markets" as const, args: [vaultAddress] },
          { address: policy, abi: policyAbi, functionName: "borrowingLtv" as const, args: [vaultAddress] },
          { address: debtVault, abi: vaultAbi, functionName: "LTVLiquidation" as const, args: [vaultAddress] },
          { address: calendar, abi: calendarAbi, functionName: "status" as const, args: [token] },
          { address: vaultAddress, abi: vaultAbi, functionName: "balanceOf" as const, args: [user] },
        ];
      });
      const marketResults: unknown[] = [];
      for (let i = 0; i < marketReads.length; i += 80) {
        marketResults.push(...await client.multicall({ contracts: marketReads.slice(i, i + 80), allowFailure: false }));
      }
      const shareReads = listed.flatMap((item, index) => {
        const balance = marketResults[index * 5 + 4] as bigint;
        return balance > 0n ? [{ address: markets[item.id][1], abi: vaultAbi, functionName: "convertToAssets" as const, args: [balance] }] : [];
      });
      const depositedShares = shareReads.length ? await client.multicall({ contracts: shareReads, allowFailure: false }) : [];
      let shareIndex = 0;
      const rows = listed.map((item, index) => {
        const info = marketResults[index * 5] as readonly [Address, bigint, bigint, bigint, bigint];
        const balance = marketResults[index * 5 + 4] as bigint;
        const deposited = balance > 0n ? depositedShares[shareIndex++] as bigint : 0n;
        return {
          ...item,
          price: info[1],
          healthySince: info[3],
          lastReport: info[4],
          ltv: Number(marketResults[index * 5 + 1]),
          threshold: Number(marketResults[index * 5 + 2]),
          session: Number(marketResults[index * 5 + 3]),
          deposited,
        };
      });
      const [totalAssets, totalBorrows, rate, fee, caps] = await Promise.all([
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
    const stockAction = action === "collateral" || action === "release";
    const decimals = stockAction ? 18 : USDC_DECIMALS;
    if (!fullRepayment && !new RegExp(`^\\d{1,35}(\\.\\d{1,${decimals}})?$`).test(input)) {
      setStatus(`Enter a positive amount with up to ${decimals} decimal places.`);
      return;
    }
    const amount = fullRepayment ? 0n : stockAction ? parseEther(input) : parseUnits(input, USDC_DECIMALS);
    if (!fullRepayment && amount <= 0n) { setStatus("Enter a positive amount."); return; }
    const { debtVault, evc, stable, swap, markets } = deployment;
    const selectedMarket = markets[stock];
    if (!selectedMarket) { setStatus("Selected stock is not listed."); return; }
    const [stockToken, collateral] = selectedMarket;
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
        const symbol = isSupply ? "USDC" : stockLabel(stock);
        const balance = await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] });
        if (amount > balance) {
          const held = isSupply ? amountLabel(balance) : stockAmountLabel(balance);
          throw new Error(`Your connected wallet holds ${held} ${symbol}. Select the token you own or enter a smaller amount.`);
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
        if (currentLtv === 0) throw new Error("Borrowing is paused by the market session. Collateral deposits and repayments remain available.");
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
  const catalogStock = stockById(stock);
  const shownPrice = data?.price ? Number(formatEther(data.price)) : catalogStock.priceCents / 100;
  const selectedSeries = priceSeries(stock, Math.round(shownPrice * 100), catalogStock.changeBps, 36);
  const needle = query.trim().toLowerCase();
  const visibleStocks = STOCKS.filter(item => !needle || item.name.toLowerCase().includes(needle) || item.ticker.toLowerCase().includes(needle) || item.id.toLowerCase().includes(needle));
  const unit = action === "collateral" || action === "release" ? stockLabel(stock) : "USDC";
  const collateralValue = data ? data.collateral * data.price / 10n ** 30n : undefined;
  const totalCollateral = data?.rows.reduce((sum, row) => sum + row.deposited * row.price / 10n ** 30n, 0n);
  const limit = data && collateralValue !== undefined ? collateralValue * BigInt(data.ltv) / 10000n : 0n;
  const remaining = data && limit > data.debt ? limit - data.debt : 0n;
  const min = (a: bigint, b: bigint) => a < b ? a : b;
  const available = !data ? undefined : action === "collateral" ? data.stockBalance : action === "release" ? (data.debt > 0n ? 0n : data.collateral) : action === "withdraw" ? min(data.supplied, data.liquidity) : action === "borrow" || action === "leverage" ? min(remaining, data.liquidity) : action === "repay" ? min(data.walletBalance, data.debt) : data.walletBalance;
  const health = !address || !data ? "—" : data.debt === 0n ? "No debt" : data.health && data.health[1] > 0n ? (Number(data.health[0]) / Number(data.health[1])).toFixed(2) : "Unavailable";
  const capLabel = (raw: number | undefined) => raw === undefined ? "—" : raw === 0 ? "Uncapped" : amountLabel(10n ** BigInt(raw & 63) * BigInt(raw >> 6) / 100n) + " USDC";
  const sessionNames = ["Open", "Extended", "Overnight", "Weekend", "Halted", "Corporate action"];
  const changeAction = (next: Action) => { setAction(next); setInput(""); setRepayAll(false); setStatus(""); setHash(undefined); };
  const chooseStock = (next: StockId) => { setStock(next); setInput(""); setStatus(""); setHash(undefined); };
  const supplying = action === "supply" || action === "collateral";
  const supplyBalance = action === "collateral" ? data?.stockBalance : data?.walletBalance;
  let supplyBalanceError = "";
  if (address && supplying && supplyBalance !== undefined) {
    if (supplyBalance === 0n) supplyBalanceError = `Your wallet holds no ${unit}. ${action === "collateral" ? "Select the stock token you own from the collateral table." : "You need USDC in your wallet to supply this vault."}`;
    else if ((action === "collateral" ? /^\d{1,35}(\.\d{1,18})?$/.test(input) && parseEther(input) > supplyBalance : /^\d{1,35}(\.\d{1,6})?$/.test(input) && parseUnits(input, USDC_DECIMALS) > supplyBalance)) supplyBalanceError = `You have ${action === "collateral" ? stockAmountLabel(supplyBalance) : amountLabel(supplyBalance)} ${unit}. Enter a smaller amount or use Max.`;
  }
  const borrowing = action === "borrow" || action === "leverage";
  let marketBlock = "";
  if (data && selected && data.ltv === 0) {
    if (selected.session >= 4) marketBlock = "Borrowing is paused by the market session. Deposits and repayments remain available.";
    else marketBlock = "Borrowing is paused by the market policy.";
  }
  let borrowBlock = "";
  if (address && borrowing && data) {
    if (data.eligibility <= data.blockTime) borrowBlock = "This wallet needs active demo borrowing eligibility from the administrator.";
    else if (marketBlock) borrowBlock = marketBlock;
    else if (data.collateral === 0n) borrowBlock = "Supply this stock as collateral before borrowing.";
    else if (available === 0n) borrowBlock = "No borrowing capacity is available for this position.";
    else if (available !== undefined && /^\d{1,35}(\.\d{1,6})?$/.test(input) && parseUnits(input, USDC_DECIMALS) > available) borrowBlock = `Amount exceeds your current borrowing capacity of ${amountLabel(available)} USDC.`;
  }
  const maxAmount = () => { if (available !== undefined) { setInput(action === "collateral" || action === "release" ? formatEther(available) : formatUnits(available, USDC_DECIMALS)); if (action === "repay" && data && data.walletBalance >= data.debt) setRepayAll(true); } };
  const riskDetails = <dl className={styles.details}>
    <div><dt>Pool liquidity</dt><dd>{amountLabel(data?.liquidity)} USDC</dd></div>
    <div><dt>Utilisation</dt><dd>{data ? (data.utilization * 100).toFixed(1) + "%" : "—"}</dd></div>
    <div><dt>Supply cap</dt><dd>{capLabel(data?.caps[0])}</dd></div>
    <div><dt>Shared borrow cap</dt><dd>{capLabel(data?.caps[1])}</dd></div>
    {!earn && <div><dt>Liquidation threshold</dt><dd>{selected ? selected.threshold / 100 + "%" : "—"}</dd></div>}
  </dl>;

  const posted = data?.rows.filter(row => row.deposited > 0n) ?? [];
  const preview = STOCKS.slice(0, 5);
  const net = data && totalCollateral !== undefined ? data.supplied + totalCollateral - data.debt : undefined;

  if (overview) return <main id="app-main" tabIndex={-1} className={styles.dashboard} data-dashboard="">
    <section className={styles.dashHero}><div className="wrap">
      <p className={styles.dashEyebrow}>YOUR POSITION · INK SEPOLIA</p>
      <div className={styles.dashHead}>
        <div>
          <h1>Your dashboard.</h1>
          <p>Post one stock, draw USDC, and keep the exposure.</p>
        </div>
        <div className={styles.dashActions}><Link href="/app/borrow">Borrow USDC</Link><Link href="/app/earn">Supply USDC</Link></div>
      </div>
      <dl className={styles.dashStats}>
        <div><dt>Net position</dt><dd>{personal(net)}</dd></div>
        <div><dt>Collateral</dt><dd>{personal(totalCollateral)}</dd></div>
        <div><dt>Debt</dt><dd>{personal(data?.debt)}</dd></div>
        <div><dt>Supplied</dt><dd>{personal(data?.supplied)}</dd></div>
      </dl>
    </div></section>
    <div className={`wrap ${styles.dashBody}`}>
      {!deployment ? <p>Configure the Euler deployment to use this market.</p> : <>
        {market.isError && <div role="alert" className={styles.notice}>Market data could not be loaded. <button type="button" onClick={() => void market.refetch()}>Retry</button></div>}
        <div className={styles.dashGrid}>
          <section className={styles.dashCard}>
            <header><h2>Borrow</h2><span>One stock per loan</span></header>
            {!address ? <p>Connect a wallet to see collateral and debt.</p> : !data ? <p>Loading your position…</p> : <>
              {posted.map(row => <div className={styles.dashRow} key={row.id}><span className={styles.asset}><TokenIcon symbol={row.id} size={28} /><span><strong>{stockLabel(row.id)}</strong><small>{row.name}</small></span></span><span>{stockAmountLabel(row.deposited)}</span></div>)}
              {posted.length === 0 && data.debt === 0n && <p>No stock posted yet.</p>}
              <dl className={styles.dashDetails}><div><dt>Debt</dt><dd>{personal(data.debt)} USDC</dd></div><div><dt>Health</dt><dd>{health}</dd></div></dl>
            </>}
            <Link className={styles.dashLink} href="/app/borrow">Open borrow</Link>
          </section>
          <section className={styles.dashCard}>
            <header><h2>Earn</h2><span>Shared USDC vault</span></header>
            <p>{!address ? "Connect a wallet to see deposits." : !data ? "Loading your deposits…" : data.supplied === 0n ? "No USDC supplied yet." : `${personal(data.supplied)} USDC supplied`}</p>
            <dl className={styles.dashDetails}><div><dt>Wallet USDC</dt><dd>{personal(data?.walletBalance)}</dd></div><div><dt>Supply APR</dt><dd>{data ? data.supplyApr.toFixed(2) + "%" : "—"}</dd></div><div><dt>Pool liquidity</dt><dd>{amountLabel(data?.liquidity)} USDC</dd></div></dl>
            <Link className={styles.dashLink} href="/app/earn">Open earn</Link>
          </section>
        </div>
        <section className={styles.dashMarkets}>
          <header>
            <div>
              <p className={styles.dashEyebrow}>THE COLLATERAL SET</p>
              <h2>Pick a stock.<br />Keep the exposure.</h2>
            </div>
            <p>Each account posts one stock. Open Borrow to use any of the {STOCKS.length} listed names.</p>
          </header>
          <div className={styles.dashMarketGrid}>
            {preview.map(item => {
              const row = data?.rows.find(entry => entry.id === item.id);
              const price = row ? Number(formatEther(row.price)) : item.priceCents / 100;
              const change = "changeBps" in item ? item.changeBps : 0;
              return <Link className={styles.dashMarket} href="/app/borrow" key={item.id}>
                <span className={styles.dashMarketTop}>
                  <TokenIcon symbol={item.id} size={28} />
                  <PriceChart values={priceSeries(item.id, Math.round(price * 100), change)} changeBps={change} label={`${stockLabel(item.id)} price chart`} />
                </span>
                <strong>{item.name}</strong>
                <span>{stockLabel(item.id)}</span>
                <b>${price.toFixed(2)}</b>
                <em className={change > 0 ? styles.up : change < 0 ? styles.down : ""}>{formatDayChange(change)}</em>
              </Link>;
            })}
            <Link className={`${styles.dashMarket} ${styles.dashMarketDebt}`} href="/app/earn">
              <span className={styles.dashMarketTop}><TokenIcon symbol="USDC" size={28} /><small>SHARED LIQUIDITY</small></span>
              <strong>USDC</strong>
              <span>Debt vault</span>
              <b>{amountLabel(data?.liquidity)} USDC</b>
              <em>Borrow asset</em>
            </Link>
          </div>
        </section>
      </>}
      <p className={styles.dashFoot}>Live on Ink Sepolia. Stock prices are mock testnet quotes. Borrowing uses USDC.</p>
    </div>
  </main>;

  return <main id="app-main" tabIndex={-1} className={styles.page}>
    <section className={styles.hero}><div className="wrap">
      <div className="app-heading"><h1>{earn ? <>Earn <em>with USDC.</em></> : mode === "leverage" ? <>Build <em>your position.</em></> : <>Borrow <em>against stocks.</em></>}</h1>
      </div>
      <dl className={styles.stats}>
        {earn ? <><div><dt>Your supplied USDC</dt><dd>{personal(data?.supplied)}</dd></div><div><dt>Wallet USDC</dt><dd>{personal(data?.walletBalance)}</dd></div></> : <><div><dt>Collateral · demo USDC value</dt><dd>{personal(totalCollateral)}</dd></div><div><dt>Debt (USDC)</dt><dd>{personal(data?.debt)}</dd></div></>}
      </dl>
    </div></section>
    <div className={`wrap ${styles.content}`}>
      {!deployment ? <p>Configure the Euler deployment to use this market. <Link href="/app/simulator">Open the simulator</Link></p> : <>
        {market.isError && <div role="alert" className={styles.notice}>Market data could not be loaded. <button type="button" onClick={() => void market.refetch()}>Retry</button></div>}
        <div className={styles.workspace}>
          <section className={styles.panel}>
            <header className={styles.panelHead}><h2>{earn ? "USDC pool" : "Collateral"}</h2><span>{earn ? "One shared reserve" : `${STOCKS.length} stocks · one per loan`}</span></header>
            {!earn && <div className={styles.toolbar}>
              <label className={styles.search}><span>Search</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Apple, TSLA, Microsoft" /></label>
              <p>Mock prices from the {PRICE_AS_OF} close. Green is up, red is down.</p>
            </div>}
            <div className={styles.tableScroll}>
              {earn ? <table className={styles.table}><thead><tr><th>Asset</th><th>Supply APR</th><th>Borrow APR</th><th>Available</th></tr></thead><tbody><tr className={styles.selected}><td><span className={styles.asset}><TokenIcon symbol="USDC" /><span><strong>USDC</strong><small>Euler lending vault</small></span></span></td><td className={styles.blue}>{data ? data.supplyApr.toFixed(2) + "%" : "—"}</td><td>{data ? data.borrowApr.toFixed(2) + "%" : "—"}</td><td>{amountLabel(data?.liquidity)}</td></tr></tbody></table> : <table className={styles.table}><thead><tr><th>Stock</th><th>Price</th><th>Day</th><th>Chart</th></tr></thead><tbody>
                {visibleStocks.map(item => {
                  const row = data?.rows.find(entry => entry.id === item.id);
                  const price = row ? Number(formatEther(row.price)) : item.priceCents / 100;
                  const series = priceSeries(item.id, Math.round(price * 100), item.changeBps);
                  const tone = item.changeBps > 0 ? styles.up : item.changeBps < 0 ? styles.down : "";
                  return <tr key={item.id} className={stock === item.id ? styles.selected : ""}>
                    <td><button type="button" className={styles.assetButton} aria-pressed={stock === item.id} disabled={busy} onClick={() => chooseStock(item.id)}><TokenIcon symbol={item.id} size={32} /><span><strong>{item.ticker}</strong><small>{item.name}{row ? ` · ${sessionNames[row.session] ?? "Unknown"}` : ""}</small></span></button></td>
                    <td>{price.toFixed(2)}</td>
                    <td className={tone}>{formatDayChange(item.changeBps)}</td>
                    <td><PriceChart values={series} changeBps={item.changeBps} label={`${item.ticker} price chart, ${formatDayChange(item.changeBps)}`} /></td>
                  </tr>;
                })}
                {!visibleStocks.length && <tr><td colSpan={4}>No stocks match that search.</td></tr>}
              </tbody></table>}
            </div>
            {earn && <div className={styles.body}><dl className={styles.details}><div><dt>Total supplied</dt><dd>{amountLabel(data?.totalAssets)} USDC</dd></div><div><dt>Total borrowed</dt><dd>{amountLabel(data?.totalBorrows)} USDC</dd></div></dl>{riskDetails}<p className={styles.muted}>All stock collateral markets borrow from this shared USDC vault.</p></div>}
          </section>
          <form onSubmit={submit} className={styles.ticket} aria-busy={busy}>
            <header className={styles.ticketHead}><span className={styles.asset}><TokenIcon symbol={earn ? "USDC" : stock} size={36} /><strong>{earn ? "USDC pool" : `${stockLabel(stock)} / USDC`}</strong></span><span className={styles.apr}>{earn ? "Supply APR" : "Borrow APR"}<strong>{data ? (earn ? data.supplyApr : data.borrowApr).toFixed(2) + "%" : "—"}</strong></span></header>
            {!earn && <div className={styles.quote}>
              <div><span>{catalogStock.name}</span><strong>{shownPrice.toFixed(2)}</strong><em className={catalogStock.changeBps > 0 ? styles.up : catalogStock.changeBps < 0 ? styles.down : ""}>{formatDayChange(catalogStock.changeBps)}</em></div>
              <PriceChart values={selectedSeries} changeBps={catalogStock.changeBps} width={220} height={64} label={`${catalogStock.ticker} session chart`} />
            </div>}
            <div className={styles.body}>
              {!earn && data?.ltv === 0 && <div className={styles.notice}><strong>New borrowing is paused.</strong> {marketBlock}</div>}
              {address && data && data.eligibility <= BigInt(Math.floor(Date.now() / 1000)) && !earn && <div className={styles.notice}>This wallet needs demo eligibility from the market administrator.</div>}
              <div className={styles.tabs} role="group" aria-label="Transaction action">{options.map(option => <button type="button" key={option} disabled={busy} aria-pressed={action === option} onClick={() => changeAction(option)}>{tabNames[option]}</button>)}</div>
              <div className={styles.amountHeading}><label htmlFor="euler-amount">Amount</label><span>{!address || available === undefined ? "—" : action === "collateral" || action === "release" ? stockAmountLabel(available) : amountLabel(available)} {unit} available</span></div>
              <div className={styles.amountBox}><input id="euler-amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={input} disabled={busy || (action === "repay" && repayAll)} onChange={event => setInput(event.target.value)} aria-describedby="amount-help" /><span>{unit}</span><button type="button" onClick={maxAmount} disabled={!address || busy || available === undefined || (borrowing && !!marketBlock)}>Max</button></div>
              {action === "repay" && <label className={styles.checkbox}><input type="checkbox" checked={repayAll} disabled={busy} onChange={event => setRepayAll(event.target.checked)} />Repay all accrued debt</label>}
              <p id="amount-help" className={styles.help}>{supplyBalanceError || borrowBlock || (!address ? "Connect your wallet to view balances and continue." : action === "release" && data && data.debt > 0n ? "Repay all debt before withdrawing collateral." : action === "borrow" ? "Supply stock collateral first, then borrow USDC." : action === "leverage" ? "Borrow USDC, swap it into this stock, and deposit the purchased collateral." : action === "repay" ? "Repay all includes interest accrued up to repayment." : `Enter the amount of ${unit} to ${tabNames[action].toLowerCase()}.`)}</p>
              <div className={styles.position}><p>CURRENT POSITION</p><dl className={styles.details}>{earn ? <><div><dt>Your supplied USDC</dt><dd>{personal(data?.supplied)}</dd></div><div><dt>Wallet USDC</dt><dd>{personal(data?.walletBalance)}</dd></div></> : <><div><dt>Selected collateral · USDC value</dt><dd>{personal(collateralValue)}</dd></div><div><dt>Borrow limit · {data ? data.ltv / 100 : "—"}% LTV</dt><dd>{address && data ? amountLabel(limit) : "—"} USDC</dd></div><div><dt>Debt (USDC)</dt><dd>{personal(data?.debt)}</dd></div><div><dt>Health factor</dt><dd>{health}</dd></div></>}</dl></div>
              {address && chainId !== chain.id ? <button className={styles.submit} type="button" onClick={() => switchChain({ chainId: chain.id })}>Switch to Ink Sepolia</button> : <button className={styles.submit} type="submit" disabled={!address || !wallet || busy || !data || market.isError || !!supplyBalanceError || !!borrowBlock}>{busy ? "Transaction in progress…" : actions[action]}</button>}
              <div role="status" className={styles.status}>{status} {hash && <a href={`${chain.blockExplorers.default.url}/tx/${hash}`}>View transaction</a>}</div>
              <details className={styles.disclosure}><summary>{earn ? "Pool details" : "Risk and market details"}</summary>{riskDetails}<p>Stock tokens and prices are synthetic. The debt asset is Ink Sepolia USDC. Rates are variable. Borrow limits also depend on eligibility and shared vault capacity.</p><a href={`${chain.blockExplorers.default.url}/address/${deployment.debtVault}`} target="_blank" rel="noreferrer">View vault on Ink Explorer</a></details>
            </div>
          </form>
        </div>
      </>}
      <p className={styles.footer}>Demo market on Ink Sepolia using Euler vaults. Tokens and prices are synthetic. Transactions use testnet ETH. <Link href="/app/simulator">Open the simulator.</Link></p>
    </div>
  </main>;
}
