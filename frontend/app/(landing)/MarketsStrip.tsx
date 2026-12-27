import Link from "next/link";
import LandingToken from "./LandingToken";
import { IconArrowRight } from "./LandingIcons";
import { STOCKS } from "../../src/lib/euler/stocks";

const FEATURED = ["TSLAB", "META", "NVDAB", "GOOGL", "AAPLB", "AMZN", "MSFT", "NFLX", "QQQB", "MCD", "SPCXB", "JPM"] as const;

const featured = FEATURED.map((id) => {
  const stock = STOCKS.find((item) => item.id === id);
  if (!stock) throw new Error(`Missing landing stock ${id}.`);
  return stock;
});

const FACTS = ["Ink Sepolia", "USDC vault", "52 stocks", "Session limits"];

export default function MarketsStrip() {
  return (
    <section data-reveal="true" id="markets" className="ll-markets">
      <div className="ll-markets-split">
        <div className="ll-markets-copy">
          <p className="ll-mono">WHAT ARE THE MARKETS?</p>
          <h2>
            Stock collateral.
            <br />
            One USDC vault.
          </h2>
          <p className="ll-markets-lead">
            Post one listed stock, keep the exposure, and draw USDC from the shared vault on Ink Sepolia.
          </p>
          <p>
            Each account uses one collateral stock at a time. Borrowing limits follow that stock and the US market session. Prices on this page are mock testnet quotes.
          </p>
          <ul className="ll-markets-facts">
            {FACTS.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
        <div className="ll-markets-board">
          <ul className="ll-markets-list">
            {featured.map((stock) => (
              <li key={stock.id}>
                <LandingToken symbol={stock.id} size={40} />
                <span>
                  <strong>{stock.ticker}</strong>
                  <small>{stock.name}</small>
                </span>
              </li>
            ))}
          </ul>
          <Link className="ll-markets-cta" href="/app/borrow">
            Explore all markets <IconArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}
