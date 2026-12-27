import type { Metadata } from "next";
import Link from "next/link";
import "./litepaper.css";

export const metadata: Metadata = {
  title: "Litepaper | Reko Finance",
  description: "Technical overview of Reko Finance: stock collateral, USDT borrowing, session limits, and the formal risk model.",
};

const CONTENTS = [
  ["01", "The Problem", "problem"],
  ["02", "The Solution", "solution"],
  ["03", "Architecture", "architecture"],
  ["04", "Markets", "markets"],
  ["05", "Borrowing Limits", "limits"],
  ["06", "Health and Liquidation", "health"],
  ["07", "Rates and Liquidity", "rates"],
  ["08", "Security and Operations", "security"],
  ["09", "Roadmap", "roadmap"],
  ["10", "Conclusion", "conclusion"],
  ["11", "References", "references"],
] as const;

function Eq({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <div className="lp-eq">
      <div className="lp-eq-body">{children}</div>
      <span>({n})</span>
    </div>
  );
}

function Section({ n, id, title, children }: { n: string; id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id}>
      <div className="lp-section-head">
        <span>{n}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function LitepaperPage() {
  return (
    <div className="lp">
      <header className="lp-top">
        <Link className="lp-brand" href="/">
          <img src="/brand/reko-icon.png" alt="" width={28} height={28} />
          Reko Finance
        </Link>
        <nav aria-label="Litepaper">
          <Link href="/docs">Docs</Link>
          <Link href="/">Back to site</Link>
        </nav>
      </header>

      <div className="lp-shell">
        <aside className="lp-toc">
          <p>Contents</p>
          <ol>
            {CONTENTS.map(([n, label, id]) => (
              <li key={id}><a href={`#${id}`}>{n} {label}</a></li>
            ))}
          </ol>
        </aside>

        <article>
          <p className="lp-kicker">Reko Finance litepaper</p>
          <h1>Stock-backed USDT lending with session-aware limits</h1>
          <p className="lp-deck">
            A technical overview of Reko Finance, a lending layer that lets a wallet post one tokenized stock as collateral and borrow USDT from a shared vault, while the amount that can be drawn follows the US market session.
          </p>
          <div className="lp-meta">
            <span>Version 1.0</span>
            <span>Live on Ink Mainnet</span>
            <span>Formal model included</span>
          </div>

          <div className="lp-abstract">
            <p className="lp-abstract-label">Abstract</p>
            <p>
              Reko Finance connects five stock collateral vaults to one USDT debt vault. A borrower supplies one stock, enables it as collateral, and draws USDT up to a session loan-to-value. Euler accounts for debt, interest, and liquidation. A policy hook checks eligibility, keeper freshness, collateral count, and the current borrow limit before a draw. This paper formalizes collateral value, the session limit, health, and vault utilization as a small set of equations, each tied to the documentation in Section 11.
            </p>
          </div>

          <Section n="01" id="problem" title="The Problem">
            <p>
              A holder of tokenized stock often wants cash without selling the position. Selling gives up the exposure the holder meant to keep. An informal loan has no shared vault, no published limit, and no common rule for what happens when the US market is closed.
            </p>
            <p>
              Stock risk is not constant across the week. A price that can be observed during the regular session is harder to act on overnight, on a weekend, or on an exchange holiday. A lending market that uses one loan-to-value for every hour treats those periods as if they were the same.
            </p>
            <blockquote>The stock can stay in the wallet’s position. The cash still has to come from somewhere with a clear limit.</blockquote>
            <p>
              The missing piece is a vault that knows three things at once: what collateral was posted, how much USDT that collateral can support in the current session, and whether the position remains healthy after prices and debt change.
            </p>
          </Section>

          <Section n="02" id="solution" title="The Solution">
            <p>
              Reko Finance is the lending layer for that position. It is not a separate brokerage account. A wallet supplies a stock to its collateral vault, borrows USDT from one shared debt vault, and repays that same debt before the collateral can leave.
            </p>
            <p>The product is organized as five layers, each depending on the one below it:</p>
            <div className="lp-layers">
              <div className="lp-layer"><strong>I · Workspace</strong><p>Dashboard, earn, borrow, and repay screens read vault state and ask the wallet to approve each action.</p></div>
              <div className="lp-layer"><strong>II · Session policy</strong><p>The policy hook sets the borrow loan-to-value from the US market calendar and blocks a draw when eligibility, prices, or the keeper heartbeat are not current.</p></div>
              <div className="lp-layer"><strong>III · Debt vault</strong><p>One USDT vault holds shared liquidity. Suppliers receive vault shares. Borrowers draw from the same reserve.</p></div>
              <div className="lp-layer"><strong>IV · Collateral vaults</strong><p>Each listed stock has its own vault. One account uses one collateral stock for a new loan.</p></div>
              <div className="lp-layer"><strong>V · Risk accounting</strong><p>Euler values the position against a liquidation threshold that stays separate from the session borrow limit.</p></div>
            </div>
          </Section>

          <Section n="03" id="architecture" title="Architecture">
            <p>
              The Ethereum Vault Connector links the borrower, the collateral vault, and the USDT vault. A new borrow is checked by the policy hook on the debt vault. Collateral share withdrawals stay locked while any USDT debt remains.
            </p>
            <ol className="lp-flow">
              <li>Supply one stock to its collateral vault and enable that vault as collateral.</li>
              <li>Authorize the USDT vault as controller.</li>
              <li>Borrow USDT only up to the current session limit.</li>
              <li>Repay the debt in full, including accrued interest.</li>
              <li>Withdraw the collateral shares.</li>
            </ol>
            <p className="lp-fig">Fig. 1 Borrow lifecycle: supply, enable collateral, draw USDT, repay, and withdraw.</p>
            <div className="lp-cards">
              <div className="lp-card"><strong>USDT debt vault</strong><p>Shared liquidity, vault shares, debt accounting, interest, and the aggregate borrow cap.</p></div>
              <div className="lp-card"><strong>Stock collateral vaults</strong><p>One vault per listed stock. Shares represent the posted collateral.</p></div>
              <div className="lp-card"><strong>Policy hook</strong><p>Checks eligibility, one enabled collateral, keeper heartbeat, price age, and the session loan-to-value.</p></div>
              <div className="lp-card"><strong>Market calendar</strong><p>Classifies each stock as open, extended, closed, weekend, halted, or corporate action.</p></div>
            </div>
            <div className="lp-code">
              <p className="lp-code-label">Borrow call</p>
              <pre>{`const vault = getContract({
  address: debtVault,
  abi: vaultAbi,
  client,
});

await vault.write.borrow([amount, account]);`}</pre>
            </div>
          </Section>

          <Section n="04" id="markets" title="Markets">
            <p>
              The listed collateral set is Tesla, NVIDIA, Invesco QQQ, SpaceX, and Alphabet. USDT is the only borrowable asset. Suppliers add USDT once, and every stock market draws from that shared reserve.
            </p>
            <table className="lp-table">
              <thead>
                <tr><th>Market</th><th>Role</th><th>Borrow asset</th></tr>
              </thead>
              <tbody>
                <tr><td>Tesla</td><td>Collateral</td><td>USDT</td></tr>
                <tr><td>NVIDIA</td><td>Collateral</td><td>USDT</td></tr>
                <tr><td>Invesco QQQ</td><td>Collateral</td><td>USDT</td></tr>
                <tr><td>SpaceX</td><td>Collateral</td><td>USDT</td></tr>
                <tr><td>Alphabet</td><td>Collateral</td><td>USDT</td></tr>
                <tr><td>USDT</td><td>Shared liquidity</td><td>USDT</td></tr>
              </tbody>
            </table>
            <blockquote>The workspace shows the position. The vaults hold the collateral and the debt.</blockquote>
            <p>
              Product copy presents Reko Finance as live on Ink Mainnet. Wallet setup for the current workspace build is described in the documentation, including the network that build is configured to use.
            </p>
          </Section>

          <Section n="05" id="limits" title="Borrowing Limits">
            <p>
              A new draw is allowed only when the account is eligible, exactly one collateral is enabled, the keeper report is fresh, the borrow price is current, and the resulting debt stays inside the session limit.
            </p>
            <p>Collateral value is the posted share balance converted to stock units and priced in USDT:</p>
            <Eq n="5.1">V(a, t) = q(a, t) · p<sub>s</sub>(t)</Eq>
            <p>The session loan-to-value depends only on the calendar state of that stock:</p>
            <Eq n="5.2">L(s) = 0.50, 0.46, 0.40, 0.35, or 0</Eq>
            <p>
              The four positive values apply to the open, extended, closed, and weekend states. A halted market, a corporate action, a stale price, or a missed keeper heartbeat sets the borrow loan-to-value to zero.
            </p>
            <Eq n="5.3">B(a, t) = V(a, t) · L(s(t))</Eq>
            <p>A borrow of size x is accepted only when the gates pass and the debt after the draw stays within that limit:</p>
            <Eq n="5.4">Borrow(a, x, t) ⇔ G(a, t) ∧ D(a, t) + x ≤ B(a, t)</Eq>
            <div className="lp-note">
              <div><code>V(a, t)</code><span>USDT value of account a’s collateral at time t</span></div>
              <div><code>q(a, t)</code><span>collateral shares converted to stock units</span></div>
              <div><code>p_s(t)</code><span>USDT price of stock s</span></div>
              <div><code>L(s)</code><span>session borrow loan-to-value</span></div>
              <div><code>B(a, t)</code><span>maximum debt supported by the collateral</span></div>
              <div><code>G(a, t)</code><span>eligibility, collateral count, heartbeat, and price gates</span></div>
              <div><code>D(a, t)</code><span>USDT debt of account a</span></div>
            </div>
            <p>
              On $1,000 of collateral, the open-session limit is $500 of debt. The same collateral supports $350 of debt in the weekend state. Available vault cash and the vault borrow cap can reduce the amount further.
            </p>
          </Section>

          <Section n="06" id="health" title="Health and Liquidation">
            <p>
              The session limit controls new borrowing. Liquidation uses a separate threshold. In the current vault configuration that threshold is 62.5 percent.
            </p>
            <Eq n="6.1">θ = 0.625</Eq>
            <Eq n="6.2">H(a, t) = (V(a, t) · θ) / D(a, t)</Eq>
            <p>A position can be liquidated when health falls below 1, which is the same condition as debt exceeding the liquidation value of the collateral:</p>
            <Eq n="6.3">H(a, t) &lt; 1 ⇔ D(a, t) &gt; V(a, t) · θ</Eq>
            <p>
              If prices and debt stay fixed, a change in the session loan-to-value does not by itself change health, because θ does not depend on L(s). A tighter session can still stop a new draw or a withdrawal that would leave debt above the new borrow limit.
            </p>
            <div className="lp-note">
              <div><code>θ</code><span>liquidation threshold</span></div>
              <div><code>H(a, t)</code><span>health factor</span></div>
              <div><code>L(s)</code><span>borrow limit, not the liquidation line</span></div>
            </div>
            <p>Collateral shares cannot be withdrawn or transferred while D(a, t) is greater than zero. Repayment remains available during a borrow halt.</p>
          </Section>

          <Section n="07" id="rates" title="Rates and Liquidity">
            <p>
              USDT suppliers earn a variable rate set by vault utilization. The debt vault uses Euler’s linear kink model. Utilization is borrowed assets divided by total assets:
            </p>
            <Eq n="7.1">U(t) = D<sub>vault</sub>(t) / A<sub>vault</sub>(t)</Eq>
            <p>The borrow rate rises with utilization, and the slope steepens after the kink. The configured kink is 80 percent utilization:</p>
            <Eq n="7.2">r(U) = r₀ + U · k₁ if U ≤ U*</Eq>
            <Eq n="7.3">r(U) = r₀ + U* · k₁ + (U − U*) · k₂ if U &gt; U*</Eq>
            <p>A draw also needs cash in the vault and room under the aggregate borrow cap:</p>
            <Eq n="7.4">x ≤ cash(t) ∧ D<sub>vault</sub>(t) + x ≤ cap(t)</Eq>
            <div className="lp-note">
              <div><code>U(t)</code><span>vault utilization</span></div>
              <div><code>r(U)</code><span>variable borrow rate</span></div>
              <div><code>U*</code><span>kink utilization, 0.80</span></div>
              <div><code>cash(t)</code><span>USDT available to borrow</span></div>
            </div>
            <p>
              Interest accrues to borrower debt and to supplier claims. There is no separate Reko token in this model. The economics of the vault are the borrow rate, the supply rate, and the liquidity left after loans are drawn.
            </p>
          </Section>

          <Section n="08" id="security" title="Security and Operations">
            <p>
              Reko Finance does not take custody of a wallet’s keys. Each supply, borrow, repay, and withdrawal is a wallet transaction against the vaults. The policy hook fails closed: a missing heartbeat, a stale borrow price, or a zero session loan-to-value blocks the draw.
            </p>
            <p>
              The keeper renews market reports. Borrow checks require a report newer than 10 minutes and a recovery window of 30 minutes after a market becomes healthy. Borrow prices older than 1 hour are rejected. Valuation prices may be up to 24 hours old.
            </p>
            <blockquote>A lending market is only as safe as the limit it actually enforces.</blockquote>
            <p>
              Liquidation, interest, and health remain Euler’s responsibility. The policy adds the stock-session rules on top of that accounting. This paper is a technical description of those rules. It is not investment advice.
            </p>
          </Section>

          <Section n="09" id="roadmap" title="Roadmap">
            <p>The next work stays inside the same lending flow.</p>
            <div className="lp-cards">
              <div className="lp-card"><strong>01 · Published vault addresses</strong><p>Document the live vault set for the network the workspace uses.</p></div>
              <div className="lp-card"><strong>02 · Live price feeds</strong><p>Replace fixed demo quotes with production stock prices and explicit staleness rules.</p></div>
              <div className="lp-card"><strong>03 · Per-stock debt visibility</strong><p>Show how much of the shared USDT vault is borrowed against each collateral.</p></div>
              <div className="lp-card"><strong>04 · Keeper status</strong><p>Surface heartbeat, recovery, and halt state in the workspace.</p></div>
              <div className="lp-card"><strong>05 · Additional collateral</strong><p>Add stocks only with the same one-collateral rule and session limits.</p></div>
              <div className="lp-card"><strong>06 · Public risk pages</strong><p>Keep the formal limits in this paper aligned with the docs and the vault configuration.</p></div>
            </div>
          </Section>

          <Section n="10" id="conclusion" title="Conclusion">
            <p>
              Reko Finance lets a holder keep stock exposure and borrow USDT against it. The borrow limit follows the session. Health follows a separate liquidation threshold. Every claim in this paper, from the collateral value in (5.1) to the liquidity check in (7.4), is written so it can be compared with the vault rules and the documentation.
            </p>
            <blockquote>Post the stock. Borrow within the session. Repay before the collateral moves.</blockquote>
          </Section>

          <Section n="11" id="references" title="References">
            <p>The equations in Sections 5–7 formalize the lending rules. The current product description is the documentation:</p>
            <table className="lp-table">
              <tbody>
                <tr><td><Link href="/docs">1 Introduction</Link></td><td>What Reko Finance does</td></tr>
                <tr><td><Link href="/docs/how-reko-works">2 How Reko works</Link></td><td>Supply, borrow, repay, and withdraw</td></tr>
                <tr><td><Link href="/docs/frequently-asked-questions">3 Frequently asked questions</Link></td><td>Short answers for holders and borrowers</td></tr>
                <tr><td><Link href="/docs/sessions">4 Market sessions</Link></td><td>Open, extended, closed, and weekend limits</td></tr>
                <tr><td><Link href="/docs/risk">5 Risk and liquidation</Link></td><td>Health, threshold, and locked collateral</td></tr>
                <tr><td><Link href="/docs/architecture">6 Vault architecture</Link></td><td>Debt vault, collateral vaults, and the policy hook</td></tr>
                <tr><td><Link href="/docs/network">7 Network and wallet</Link></td><td>How the workspace connects</td></tr>
                <tr><td><Link href="/litepaper#limits">8 Formal model</Link></td><td>Equations (5.1) through (7.4)</td></tr>
              </tbody>
            </table>
          </Section>

          <div className="lp-cta">
            <h2>Read the rules, then open a position</h2>
            <p>The documentation covers the same vault flow in shorter form. The workspace is where a wallet supplies, borrows, and repays.</p>
            <div className="lp-cta-actions">
              <Link href="/docs">Read the docs</Link>
              <Link href="/app">Open the app</Link>
            </div>
            <p className="lp-foot">Reko Finance is a lending interface for tokenized stocks. This document describes the protocol rules and is not financial advice.</p>
          </div>
        </article>
      </div>
    </div>
  );
}
