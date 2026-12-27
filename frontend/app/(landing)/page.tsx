import Image from "next/image";
import Link from "next/link";
import IntegrationCode from "./IntegrationCode";
import LandingMotion from "./LandingMotion";
import LandingNav from "./LandingNav";
import LandingToken from "./LandingToken";
import MarketsStrip from "./MarketsStrip";
import ProductExperience from "./ProductExperience";
import SessionChart from "./SessionChart";
import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconPlus,
} from "./LandingIcons";
import { LANDING_STOCKS } from "./landing-markets";

const QUESTIONS = [
  {
    q: "What does Reko Finance actually do?",
    a: "Reko lets a wallet post one stock as collateral and borrow USDC from a shared Euler vault on Ink Sepolia. Borrowing limits follow the stock and the US market session.",
  },
  {
    q: "Do I need a wallet?",
    a: "Yes. Supply, borrow, repay and withdraw are wallet transactions on Ink Sepolia. Gas is paid in ETH. The landing demo does not send a transaction.",
  },
  {
    q: "Can I use more than one stock as collateral?",
    a: "Each account uses one collateral stock at a time. The markets include Tesla, NVIDIA, QQQ, SpaceX and Apple.",
  },
  {
    q: "What happens outside regular US market hours?",
    a: "Session loan-to-value limits tighten after the regular session. With prices and debt held fixed, a session change leaves health the same. The current session LTVs are 50%, 46%, 40% and 35%.",
  },
  {
    q: "When can I withdraw collateral?",
    a: "Collateral stays locked while any debt remains. Repay the loan in full, then withdraw the stock shares from the collateral vault.",
  },
  {
    q: "Is this live on Ink Sepolia?",
    a: "Yes. Reko Finance is live on Ink Sepolia. Borrowers post stock collateral and draw USDC from the shared vault.",
  },
];

export default function Home() {
  return (
    <div className="loki-landing">
      <a className="ll-skip" href="#main">Skip to content</a>
      <LandingMotion />
      <main id="main">
        <section className="ll-hero" aria-labelledby="hero-title">
          <Image
            className="ll-landscape"
            src="/images/access-landscape.webp"
            alt="A stone path climbing an Alpine ridge toward a gateway beneath a cobalt sky"
            fill
            priority
            sizes="100vw"
          />
          <div className="ll-hero-shade" />
          <LandingNav />
          <div className="ll-hero-title">
            <p className="ll-mono">COLLATERAL IN. LIQUIDITY ON.</p>
            <h1 id="hero-title">
              Borrow against stocks.
              <br />
              Keep your exposure.
              <span className="ll-star">✳</span>
            </h1>
          </div>
          <div className="ll-hero-bottom">
            <p>
              Post one stock.
              <br />
              Draw USDC from a shared vault.
              <br />
              Live on Ink Sepolia.
            </p>
            <Link className="ll-button-white" href="/app">
              Open your workspace <IconArrowUpRight size={20} />
            </Link>
          </div>
          <div className="ll-hero-foot">
            <span className="ll-mono">BUILT FOR PEOPLE. READY FOR MARKETS.</span>
            <a href="#manifesto" aria-label="Discover Reko Finance">
              <IconArrowDown size={18} />
            </a>
            <span className="ll-mono">LIVE ON INK SEPOLIA ↗</span>
          </div>
        </section>

        <section data-reveal="true" id="manifesto" className="ll-manifesto">
          <div className="ll-section-label">
            <span className="ll-mono">01 / THE IDEA</span>
            <span className="ll-mono">LESS FRICTION. MORE POSSIBILITY.</span>
          </div>
          <div className="ll-manifesto-grid">
            <Image
              className="ll-orbit"
              src="/images/bull-charge.jpg"
              alt="A black bull charging through snow"
              width={736}
              height={518}
              sizes="(max-width: 700px) 100vw, 420px"
            />
            <div>
              <h2>
                Collateral posted.
                <br />
                Liquidity unlocked.
              </h2>
              <p>
                A holder wants cash without selling the stock. The vault needs to know what was posted, how much can be borrowed, and when the position can be closed.
              </p>
              <p>
                Reko connects a stock vault to a shared USDC vault. Confirm the supply, draw within the session limit, and repay against the same position.
              </p>
              <a className="ll-text-link" href="#product">
                Meet the lending layer <IconArrowDown size={16} />
              </a>
            </div>
          </div>
          <div className="ll-principles">
            <div>
              <span>01</span>
              <p>
                Your stock.
                <br />
                <em>Your exposure.</em>
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                Clear limits.
                <br />
                <em>Visible health.</em>
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                Wallet approval.
                <br />
                <em>Vault capability.</em>
              </p>
            </div>
          </div>
        </section>

        <MarketsStrip />

        <section data-reveal="true" id="product" className="ll-product">
          <div className="ll-section-label">
            <span className="ll-mono">02 / ONE CONNECTED EXPERIENCE</span>
            <span className="ll-mono">FROM COLLATERAL TO WHAT’S NEXT</span>
          </div>
          <div className="ll-product-intro">
            <h2>
              One lending flow.
              <br />
              One vault stack.
            </h2>
            <div>
              <p>
                Supply a stock, borrow USDC, and repay from the same workspace. Live on Ink Sepolia. All in one place.
              </p>
              <Link className="ll-light-link" href="/app/borrow">
                Build your position <IconArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <ProductExperience />
          <div className="ll-product-caption">
            <span className="ll-mono">EXPLORE THE FLOW ABOVE. THEN OPEN THE LIVE VAULTS.</span>
            <span>Illustrative example. No real funds or shares move.</span>
          </div>
        </section>

        <section data-reveal="true" id="how-it-works" className="ll-journey">
          <div className="ll-section-label">
            <span className="ll-mono">03 / A CLEAR PATH FORWARD</span>
            <span className="ll-mono">START WITH WHAT YOU HOLD</span>
          </div>
          <div className="ll-journey-grid">
            <div className="ll-journey-heading">
              <h2>
                Your stocks.
                <br />
                Their liquidity.
              </h2>
              <p>
                Collateral for the position you keep.
                <br />
                USDC for the cash you need.
                <br />
                Limits that keep it all connected.
              </p>
              <Link className="ll-text-link" href="/docs">
                See how it fits together <IconArrowUpRight size={16} />
              </Link>
              <Image
                className="ll-path-art"
                src="/images/market-collage.jpg"
                alt="A blue collage of a banknote portrait, market charts, a Wall Street sign, and a stone keep"
                width={735}
                height={385}
                sizes="(max-width: 700px) 100vw, 420px"
              />
            </div>
            <ol className="ll-steps">
              <li>
                <span className="ll-mono">01 / SUPPLY</span>
                <h3>Post one stock.</h3>
                <p>Choose Tesla, NVIDIA, QQQ, SpaceX or Apple, supply it to its Euler vault, and enable it as collateral.</p>
                <div className="ll-step-icons">
                  {LANDING_STOCKS.map((stock) => (
                    <LandingToken key={stock.id} symbol={stock.id} size={28} />
                  ))}
                </div>
                <span className="ll-step-tag">STOCK VAULTS</span>
              </li>
              <li>
                <span className="ll-mono">02 / BORROW</span>
                <h3>Draw USDC from the shared vault.</h3>
                <p>The policy hook checks the session limit, prices and keeper heartbeat before the debt vault releases liquidity.</p>
                <div className="ll-step-icons">
                  <LandingToken symbol="USDC" size={28} />
                </div>
                <span className="ll-step-tag">DEBT VAULT &amp; POLICY</span>
              </li>
              <li>
                <span className="ll-mono">03 / REPAY</span>
                <h3>Close the loan. Unlock the stock.</h3>
                <p>Repay USDC in full, then withdraw collateral. Health stays visible while prices and debt change.</p>
                <div className="ll-step-icons">
                  <LandingToken symbol="USDC" size={28} />
                  <LandingToken symbol="TSLAB" size={28} />
                </div>
                <span className="ll-step-tag">REPAY &amp; WITHDRAW</span>
              </li>
            </ol>
          </div>
        </section>

        <SessionChart />

        <section data-reveal="true" className="ll-agents">
          <div className="ll-section-label">
            <span className="ll-mono">04 / CAPABILITY, WITH BOUNDARIES</span>
            <span className="ll-mono">SESSION LIMITS ≠ LIQUIDATION</span>
          </div>
          <figure className="ll-balance">
            <Image
              src="/images/market-balance.webp"
              alt="A bull and a bear balanced on a plank held above a quarter dollar"
              width={1200}
              height={800}
              sizes="(max-width: 700px) 100vw, 1200px"
            />
          </figure>
          <div className="ll-agents-grid">
            <div>
              <h2>
                Markets can move.
                <br />
                You set the limits.
                <br />
                <em>Exposure stays yours.</em>
              </h2>
              <p>
                Borrowing power follows the stock and the US session. A tighter limit does not by itself liquidate a healthy position.
              </p>
              <Link className="ll-button-white" href="/docs/risk">
                Read the borrowing rules <IconArrowUpRight size={18} />
              </Link>
            </div>
            <div className="ll-permission-sheet">
              <div className="ll-sheet-header">
                <span className="ll-mono">THE RISK PRINCIPLE</span>
                <IconArrowUpRight size={22} />
              </div>
              <div className="ll-permission-row">
                <span>Borrow within the session</span>
                <p>
                  One posted stock. A live price.
                  <br />
                  Room under the current loan-to-value.
                </p>
                <IconCheck size={18} />
              </div>
              <div className="ll-permission-row">
                <span>Keep health above 1</span>
                <p>
                  Liquidation uses a 62.5% threshold.
                  <br />
                  Price gaps can still change health.
                </p>
                <IconCheck size={18} />
              </div>
              <div className="ll-permission-row">
                <span>Keep control</span>
                <p>
                  Explicit wallet approvals.
                  <br />
                  Collateral stays locked until full repay.
                </p>
                <IconCheck size={18} />
              </div>
              <div className="ll-sheet-foot">
                <span className="ll-status-dot" /> Two different limits. One clear boundary.
              </div>
            </div>
          </div>
        </section>

        <section data-reveal="true" id="developers" className="ll-developers">
          <div className="ll-section-label">
            <span className="ll-mono">05 / BUILT TO FIT</span>
            <span className="ll-mono">YOUR APP. YOUR STACK.</span>
          </div>
          <div className="ll-developer-grid">
            <div>
              <h2>
                One vault model.
                <br />
                Across your stack.
              </h2>
              <p>
                Start with the Ink Sepolia workspace. Read vault state with viem. Keep the same Euler debt and collateral model wherever the product goes.
              </p>
              <div className="ll-developer-links">
                <Link className="ll-text-link" href="/docs/architecture">
                  Explore the vault architecture <IconArrowUpRight size={16} />
                </Link>
                <Link className="ll-text-link" href="/docs">
                  Read the documentation <IconArrowUpRight size={16} />
                </Link>
              </div>
              <p className="ll-small-note">
                Reko Finance is live on Ink Sepolia. See the docs for wallet setup.
              </p>
            </div>
            <IntegrationCode />
          </div>
        </section>

        <section data-reveal="true" id="questions" className="ll-faq">
          <div className="ll-section-label">
            <span className="ll-mono">06 / A FEW GOOD QUESTIONS</span>
            <span className="ll-mono">LET’S MAKE IT CLEAR</span>
          </div>
          <div className="ll-faq-grid">
            <h2>
              Your questions,
              <br />
              <em>answered.</em>
            </h2>
            <div>
              {QUESTIONS.map((item) => (
                <details className="ll-question" key={item.q}>
                  <summary>
                    {item.q}
                    <IconPlus size={19} />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <footer className="ll-footer">
          <div className="ll-footer-top">
            <span className="ll-mono">THE NEXT CHAPTER IS YOURS.</span>
            <span className="ll-mono">REKO / LIVE ON INK SEPOLIA</span>
          </div>
          <div className="ll-footer-cta">
            <h2>
              Your stock.
              <br />
              Your exposure.
            </h2>
            <Link className="ll-button-white" href="/app">
              Open your workspace <IconArrowUpRight size={20} />
            </Link>
          </div>
          <div className="ll-footer-bottom">
            <Link href="/" className="ll-brand ll-brand-large" aria-label="Reko Finance home">
              <img src="/brand/reko-icon.png" alt="" width={36} height={36} />
              Reko
            </Link>
            <nav aria-label="Footer navigation">
              <a href="#manifesto">Manifesto</a>
              <Link href="/docs">Documentation</Link>
              <Link href="/litepaper">Litepaper</Link>
              <Link href="/app">
                Dashboard <IconArrowRight size={13} />
              </Link>
            </nav>
            <span>Lending, on your terms.</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
