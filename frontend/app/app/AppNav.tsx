"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import BrandLogo from "../components/BrandLogo";
import { IconArrow, IconDoc, IconIsolated, IconMarketStatus, IconShield } from "../components/Icons";
import ThemeToggle from "../components/ThemeToggle";
import WalletButton from "./WalletButton";
import "./workspace.css";

const primary = [
  { href: "/app/dashboard", label: "Overview", icon: IconIsolated },
  { href: "/app/earn", label: "Earn", asset: "coins" },
  { href: "/app/borrow", label: "Borrow", asset: "hand-coins" },
  { href: "/app/simplified", label: "Leverage", asset: "trending-up" },
  { href: "/app/risk", label: "Risk", icon: IconShield },
] as const;
const secondary = [
  { href: "/app/simulator", label: "Simulator", icon: IconMarketStatus },
  { href: "/docs", label: "Documentation", icon: IconDoc },
] as const;

export default function AppNav({ children }: { children: ReactNode }) {
  const path = usePathname();
  const activePath = path === "/app" ? "/app/dashboard" : path;
  const title = [...primary, ...secondary].find(item => item.href === activePath)?.label ?? "Workspace";

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <Link className="brand" href="/" aria-label="Loki Finance home"><BrandLogo /></Link>
        <nav className="workspace-links" aria-label="App navigation">
          {primary.map(item => (
            <Link key={item.href} href={item.href} aria-current={activePath === item.href ? "page" : undefined}>
              {"icon" in item ? <item.icon /> : (
                <span className={`workspace-nav-icon workspace-icon-${item.asset}`} aria-hidden="true" />
              )}
              {item.label}
            </Link>
          ))}
        </nav>
        <nav className="workspace-links workspace-secondary" aria-label="Resources">
          {secondary.map(item => (
            <Link key={item.href} href={item.href} aria-current={activePath === item.href ? "page" : undefined}>
              <item.icon /> {item.label}
            </Link>
          ))}
          <Link href="/"><IconArrow /> Back to site</Link>
        </nav>
      </aside>
      <div className="workspace-content">
        <header className="workspace-topbar">
          <div><span className="workspace-breadcrumb">Workspace</span><strong>{title}</strong></div>
          <div className="workspace-controls">
            <span className="workspace-network"><span /> HashKey Testnet</span>
            <ThemeToggle />
            <WalletButton />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
