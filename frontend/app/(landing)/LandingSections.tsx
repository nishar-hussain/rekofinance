import Link from "next/link";
import { STOCKS } from "../../src/lib/blue/pool";
import { IconArrow } from "../components/Icons";
import TokenIcon from "../components/TokenIcon";

const sessions = [
  { label: "Regular trading", limit: "50%" },
  { label: "Extended hours", limit: "46%" },
  { label: "Overnight", limit: "40%" },
  { label: "Weekend", limit: "35%" },
];

export default function LandingSections() {
  return (
    <div className="wrap home-directory">
      <section className="home-section" id="markets" aria-labelledby="markets-title">
        <header className="home-section-header">
          <h2 id="markets-title">Collateral markets</h2>
          <p>Five demo stock tokens share one lending vault. Each borrower can use one stock as collateral at a time.</p>
        </header>
        <ul className="home-markets">
          {STOCKS.map(stock => (
            <li key={stock.id}>
              <Link href={`/app/borrow?market=${stock.id}`}>
                <TokenIcon symbol={stock.id} size={30} />
                <strong>{stock.name}</strong>
                <small>m{stock.id}</small>
                <IconArrow />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-section" id="how" aria-labelledby="how-title">
        <header className="home-section-header">
          <h2 id="how-title">Limits follow market hours.</h2>
          <p>Borrowing limits tighten when the US market closes. Trading halts or missing keeper reports can pause new borrowing.</p>
          <Link className="home-text-link" href="/docs#risk">Read the borrowing rules <IconArrow /></Link>
        </header>
        <dl className="home-sessions" aria-label="Maximum loan-to-value by market session">
          {sessions.map(session => (
            <div key={session.label}>
              <dt>{session.label}</dt>
              <dd className="loki-number">{session.limit}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
