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
          <Image className="home-hero-art" src="/assets/loki-gallery.webp" alt="" fill
            sizes="(max-width: 1450px) 100vw, 1400px" preload />
          <header className="home-hero-heading">
            <p className="home-hero-network">Euler vaults on HashKey Testnet</p>
            <h1 id="hero-title">Borrow against <em>stocks.</em></h1>
          </header>
          <div className="home-hero-controls">
            <Link className="home-simulator" href="/app/simulator">Try the simulator <IconArrow /></Link>
            <div className="home-hero-panel">
              <p>Use mock stock tokens as collateral to borrow mUSDT. Your borrowing limit follows US market hours.</p>
              <Link className="home-entry" href="/app/dashboard">Open the app <IconArrow /></Link>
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
