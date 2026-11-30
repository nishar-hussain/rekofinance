import Image from "next/image";
import Link from "next/link";
import BrandLogo from "../components/BrandLogo";
import { IconArrow } from "../components/Icons";
import SiteNav from "../components/SiteNav";
import LandingSections from "./LandingSections";
import "./homepage.css";

export default function Home() {
  return (
    <div className="loki-home">
      <a className="skip" href="#main">Skip to content</a>
      <SiteNav />
      <main id="main">
        <section className="home-hero" aria-labelledby="hero-title">
          <div className="home-hero-art" aria-hidden="true">
            <Image src="/assets/loki-market-hero.webp" alt="" fill sizes="(max-width: 700px) 100vw, 68vw" preload />
          </div>
          <div className="wrap home-hero-inner">
            <p className="loki-kicker"><span /> HashKey Chain Testnet</p>
            <h1 id="hero-title">Borrow against<br /><em>stocks.</em></h1>
            <p className="home-hero-lead">Use stock tokens as collateral and borrow from a shared Euler vault. Your borrowing limit follows US market hours.</p>
            <div className="home-hero-actions">
              <Link className="loki-button" href="/app/dashboard">Launch app <IconArrow /></Link>
              <Link className="loki-button home-button-outline" href="/app/simulator">Try the simulator</Link>
            </div>
          </div>
        </section>
        <LandingSections />
      </main>
      <footer className="home-footer">
        <div className="wrap">
          <a className="brand" href="#top" aria-label="Loki Finance, back to top"><BrandLogo /></a>
          <Link href="/docs">Documentation <IconArrow /></Link>
        </div>
      </footer>
    </div>
  );
}
