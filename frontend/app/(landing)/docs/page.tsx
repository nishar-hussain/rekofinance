import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Euler on HashKey | Loki Finance" };

export default function DocsPage() {
  return (
    <main className="wrap docs-main" id="docs-main" tabIndex={-1}>
      <header className="docs-title">
        <h1>Euler on HashKey</h1>
        <p>Loki Finance uses Euler Vault Kit on HashKey Chain Testnet (133).</p>
      </header>
      <div className="docs-prose">
        <section id="architecture">
          <h2>Vaults and borrowing</h2>
          <p>One mUSDT vault provides shared liquidity for five test stock collateral vaults. Suppliers receive Euler vault shares. Borrowers deposit one kind of collateral and authorize the mUSDT vault as controller through the Ethereum Vault Connector.</p>
        </section>
        <section id="risk">
          <h2>Market hours and eligibility</h2>
          <p>A borrow hook checks your demo eligibility, keeper heartbeat and the borrowing limit for the current US market session. Euler calculates liquidation health using a separate threshold. Repay your debt before withdrawing collateral.</p>
        </section>
        <section id="deployment">
          <h2>Demo workspace</h2>
          <p>The markets use synthetic prices and mock tokens. Connect a funded HashKey testnet wallet to the configured demo, or use the browser simulator.</p>
          <p><Link href="/app/earn">Earn</Link> · <Link href="/app/borrow">Borrow</Link> · <Link href="/app/simplified">Simplified leverage</Link> · <Link href="/app/simulator">Simulator</Link></p>
        </section>
        <section>
          <h2>Previous version</h2>
          <p><Link href="/docs/deployment">BNB Chain deployment archive</Link></p>
        </section>
      </div>
    </main>
  );
}
