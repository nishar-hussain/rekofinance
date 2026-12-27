"use client";

import Link from "next/link";
import { useRef } from "react";
import { IconArrowDown, IconArrowUpRight } from "./LandingIcons";

const LINKS = [
  { href: "#markets", label: "Markets" },
  { href: "#product", label: "The product" },
  { href: "#sessions", label: "Sessions" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#developers", label: "For developers" },
  { href: "/docs", label: "Documentation" },
  { href: "/litepaper", label: "Litepaper" },
  { href: "/app", label: "Open dashboard" },
];

export default function LandingNav() {
  const menu = useRef<HTMLDetailsElement>(null);

  return (
    <header className="ll-nav">
      <a className="ll-nav-side" href="#manifesto">
        OUR MANIFESTO <IconArrowDown size={13} />
      </a>
      <div className="ll-nav-center">
        <Link href="/" className="ll-brand" aria-label="Reko Finance home">
          <img src="/brand/reko-icon.png" alt="" width={36} height={36} />
          Reko
        </Link>
        <details
          className="ll-menu"
          ref={menu}
          onKeyDown={(event) => {
            if (event.key === "Escape" && menu.current?.open) menu.current.open = false;
          }}
        >
          <summary aria-label="Open navigation">
            <span /><span /><span /><span />
          </summary>
          <nav aria-label="Main navigation">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                }}
              >
                {link.label} <IconArrowUpRight size={15} />
              </Link>
            ))}
          </nav>
        </details>
      </div>
      <Link className="ll-nav-side" href="/app">
        OPEN THE APP <IconArrowUpRight size={15} />
      </Link>
    </header>
  );
}
