"use client";

import Link from "next/link";
import { useRef } from "react";
import BrandLogo from "./BrandLogo";
import { IconArrow } from "./Icons";
import ThemeToggle from "./ThemeToggle";
import "./site-nav.css";

const LINKS = [
  { href: "#markets", label: "Markets" },
  { href: "#how", label: "How it works" },
  { href: "/docs", label: "Docs" },
];

export default function SiteNav({ docs = false }: { docs?: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);
  const linkHref = (href: string) => docs && href.startsWith("#") ? `/${href}` : href;

  return (
    <header className="nav loki-site-nav">
      <nav className="wrap nav-inner" aria-label="Primary">
        <Link className="brand" href={docs ? "/" : "#top"} aria-label={docs ? "Loki Finance home" : "Loki Finance, back to top"}>
          <BrandLogo />
        </Link>
        <ul className="nav-links">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link href={linkHref(href)} aria-current={docs && href === "/docs" ? "page" : undefined}>{label}</Link>
            </li>
          ))}
        </ul>
        <div className="nav-actions">
          <ThemeToggle />
          <details
            className="mobile-nav"
            ref={menu}
            onKeyDown={(event) => {
              if (event.key === "Escape" && menu.current?.open) {
                menu.current.open = false;
                toggle.current?.focus();
              }
            }}
          >
            <summary ref={toggle} aria-label="Menu"><span className="nav-menu-label">Menu</span> <span className="menu-icon" aria-hidden="true" /></summary>
            <ul>
              {LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={linkHref(href)} aria-current={docs && href === "/docs" ? "page" : undefined} onClick={() => {
                    if (menu.current) menu.current.open = false;
                  }}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <Link className="loki-button site-launch" href="/app/dashboard">Launch app <IconArrow /></Link>
        </div>
      </nav>
    </header>
  );
}
