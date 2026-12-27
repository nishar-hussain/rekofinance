import type { ReactNode } from "react";
import Link from "next/link";
import { DocsSearch, DocsSidebar } from "./DocsChrome";
import "./docs.css";

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="xd">
      <a className="skip" href="#docs-main">Skip to content</a>
      <header className="xd-top">
        <Link className="xd-brand" href="/">
          <img src="/brand/reko-mark.png" alt="" width={26} height={26} />
          Reko
        </Link>
        <nav aria-label="Docs">
          <Link href="/docs" aria-current="page">Docs</Link>
          <Link href="/litepaper">Litepaper</Link>
          <Link href="/app">App</Link>
        </nav>
        <DocsSearch />
      </header>
      <div className="xd-frame">
        <DocsSidebar />
        {children}
        <footer className="xd-foot">2026 Reko Finance. Documentation for stock-backed USDT lending.</footer>
      </div>
    </div>
  );
}
