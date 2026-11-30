import Link from "next/link";
import { STOCKS } from "../../src/lib/blue/pool";
import { formatVaultAmount, type EulerWorkspace } from "../../src/lib/euler/workspace";
import { IconArrow, IconIsolated, IconShield } from "../components/Icons";
import TokenIcon from "../components/TokenIcon";
import "./overview.css";

type Props = {
  data: EulerWorkspace | undefined;
  configured: boolean;
  pending: boolean;
  failed: boolean;
  connected: boolean;
  refresh: () => void;
};

export default function EulerOverview({ data, configured, pending, failed, connected, refresh }: Props) {
  const health = data?.health && data.health[1] > 0n ? (Number(data.health[0]) / Number(data.health[1])).toFixed(2) : "—";
  return (
    <main id="app-main" tabIndex={-1} className="euler-page">
      <header className="euler-page-header">
        <div>
          <h1>Overview</h1>
          <p>Manage lending and collateral across Loki’s Euler vaults.</p>
        </div>
        <Link className="loki-button" href="/app/earn">Supply mUSDT <IconArrow /></Link>
      </header>

      {!configured && (
        <div className="euler-notice">
          <div><strong>Vault connection unavailable</strong><p>This workspace needs an Euler deployment configuration to show onchain balances.</p></div>
          <Link className="loki-button secondary" href="/app/simulator">Open simulator</Link>
        </div>
      )}
      {failed && (
        <div className="euler-notice" role="alert">
          <div><strong>Vault data couldn’t load</strong><p>Check your RPC connection and refresh the dashboard.</p></div>
          <button className="loki-button secondary" type="button" onClick={refresh}>Retry</button>
        </div>
      )}
      {pending && <p className="euler-load" role="status">Loading vault data…</p>}

      <section className="euler-overview-grid" aria-label="Vault and wallet summary" aria-busy={pending}>
        <article className="euler-liquidity">
          <div className="euler-liquidity-label"><TokenIcon symbol="USDT" size={24} /> Shared lending vault</div>
          <p className="euler-liquidity-amount loki-number">{formatVaultAmount(data?.liquidity)} <span>mUSDT</span></p>
          <p>Available liquidity</p>
          <dl>
            <div><dt>Total supplied</dt><dd className="loki-number">{formatVaultAmount(data?.totalAssets)}</dd></div>
            <div><dt>Total borrowed</dt><dd className="loki-number">{formatVaultAmount(data?.totalBorrows)}</dd></div>
          </dl>
        </article>

        <article className="euler-position">
          <h2>Your position</h2>
          <p>{connected ? "Balances for your connected wallet." : "Connect a wallet to view your balances."}</p>
          <dl>
            <div><dt><IconIsolated /> Supplied</dt><dd>{formatVaultAmount(data?.supplied)} <small>mUSDT</small></dd></div>
            <div><dt><TokenIcon symbol="USDT" size={18} /> Debt</dt><dd>{formatVaultAmount(data?.debt)} <small>mUSDT</small></dd></div>
            <div><dt><IconShield /> Liquidation health</dt><dd>{health}</dd></div>
          </dl>
        </article>
      </section>

      <section className="euler-markets" aria-labelledby="euler-markets-title">
        <header>
          <div><h2 id="euler-markets-title">Collateral markets</h2><p>Mock stock tokens and testnet borrowing limits.</p></div>
          <Link href="/docs#risk">Borrowing rules <IconArrow /></Link>
        </header>
        <div className="euler-market-scroll" tabIndex={0} role="region" aria-label="Collateral market table">
          <table>
            <thead><tr><th scope="col">Market</th><th scope="col">Demo price</th><th scope="col">Borrow LTV</th><th scope="col">Borrowing</th><th scope="col"><span className="sr-only">Open market</span></th></tr></thead>
            <tbody>
              {STOCKS.map(stock => {
                const market = data?.collateralMarkets.find(item => item.id === stock.id)?.data;
                return (
                  <tr key={stock.id}>
                    <th scope="row"><span className="euler-market-name"><TokenIcon symbol={stock.id} size={32} /><span>{stock.name}<small>m{stock.id}</small></span></span></th>
                    <td className="loki-number">{market ? `${formatVaultAmount(market.price, 2)} mUSDT` : "—"}</td>
                    <td className="loki-number">{market ? `${market.ltv / 100}%` : "—"}</td>
                    <td><span className={`euler-market-state${market && market.ltv > 0 ? " available" : ""}`}>{market ? market.ltv > 0 ? "Available" : "Paused" : "Unavailable"}</span></td>
                    <td><Link className="euler-market-link" href={`/app/borrow?market=${stock.id}`} aria-label={`Open ${stock.name} market`}><IconArrow /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
