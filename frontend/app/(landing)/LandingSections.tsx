import Link from "next/link";
import { STOCKS } from "../../src/lib/blue/pool";
import { IconArrow, IconIsolated, IconMarketStatus, IconShield } from "../components/Icons";
import TokenIcon from "../components/TokenIcon";

const sessions = [
  { label: "Regular", limit: "50%" },
  { label: "Extended", limit: "46%" },
  { label: "Overnight", limit: "40%" },
  { label: "Weekend", limit: "35%" },
];

export default function LandingSections() {
  return (
    <>
      <div className="home-protocol">
        <div className="wrap">
          <span>Lending engine <strong>Euler Vault Kit</strong></span>
          <span>Network <strong>HashKey Testnet</strong></span>
          <span>Borrow asset <strong>Mock USDT</strong></span>
        </div>
      </div>

      <section className="wrap home-section" id="markets" aria-labelledby="markets-title">
        <header className="home-section-header">
          <div>
            <p className="loki-kicker">Collateral markets</p>
            <h2 id="markets-title">Choose a stock.</h2>
          </div>
          <p>Five mock stock tokens share one lending vault. Each borrower uses one stock market at a time.</p>
        </header>
        <ul className="home-markets">
          {STOCKS.map(stock => (
            <li key={stock.id}>
              <Link href={`/app/borrow?market=${stock.id}`}>
                <TokenIcon symbol={stock.id} size={40} />
                <span><strong>{stock.name}</strong><small>m{stock.id}</small></span>
                <IconArrow />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-how" id="how" aria-labelledby="how-title">
        <div className="wrap home-section">
          <header className="home-section-header">
            <div>
              <p className="loki-kicker">How it works</p>
              <h2 id="how-title">Borrowing follows<br />the market.</h2>
            </div>
            <p>New borrowing gets more conservative outside US trading hours. Halts and stale keeper reports pause new loans.</p>
          </header>
          <dl className="home-session-grid" aria-label="Maximum borrowing LTV by market session">
            {sessions.map(session => (
              <div key={session.label}>
                <dt>{session.label}</dt>
                <dd className="loki-number">{session.limit}</dd>
              </div>
            ))}
          </dl>
          <div className="home-feature-grid">
            <article><IconIsolated /><h3>Shared liquidity</h3><p>Supply mUSDT to the Euler lending vault, or use stock tokens to borrow from it.</p></article>
            <article><IconMarketStatus /><h3>Session-based limits</h3><p>See how the borrowing limit changes while Euler tracks liquidation health separately.</p></article>
            <article><IconShield /><h3>Testnet eligibility</h3><p>Demo borrowers need eligibility from the vault administrator. The simulator works without a wallet.</p></article>
          </div>
          <Link className="loki-button secondary" href="/docs#risk">Read the borrowing rules <IconArrow /></Link>
        </div>
      </section>
    </>
  );
}
