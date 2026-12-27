import LandingToken from "./LandingToken";
import Sparkline from "./Sparkline";
import { LANDING_STOCKS } from "./landing-markets";

export default function MarketsStrip() {
  return (
    <section data-reveal="true" id="markets" className="ll-markets">
      <div className="ll-section-label">
        <span className="ll-mono">THE COLLATERAL SET</span>
        <span className="ll-mono">STOCK COLLATERAL · ONE USDC VAULT</span>
      </div>
      <div className="ll-markets-intro">
        <h2>
          Pick a stock.
          <br />
          Keep the exposure.
        </h2>
        <p>Each account posts one stock. Prices below are illustrative figures for the landing preview.</p>
      </div>
      <div className="ll-market-grid">
        {LANDING_STOCKS.map((stock) => (
          <article key={stock.id} className="ll-market-card">
            <div className="ll-market-top">
              <LandingToken symbol={stock.id} size={40} />
              <Sparkline values={stock.spark} />
            </div>
            <strong>{stock.name}</strong>
            <span>{stock.symbol}</span>
            <em>${stock.price.toFixed(2)}</em>
          </article>
        ))}
        <article className="ll-market-card ll-market-debt">
          <div className="ll-market-top">
            <LandingToken symbol="USDC" size={40} />
            <span className="ll-mono">SHARED LIQUIDITY</span>
          </div>
          <strong>USDC</strong>
          <span>Debt vault</span>
          <em>Borrow asset</em>
        </article>
      </div>
    </section>
  );
}
