"use client";

import { useState } from "react";
import LandingToken from "./LandingToken";
import PositionChart from "./PositionChart";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconReset,
  IconShield,
  IconWallet,
} from "./LandingIcons";
import { LANDING_STOCKS, type LandingStockId } from "./landing-markets";

const TOUR = [
  {
    label: "01 / SUPPLY",
    title: "A stock your wallet can post.",
    body: "Choose one stock, review the illustrative price, and supply it as collateral. Each account uses one stock.",
  },
  {
    label: "02 / BORROW",
    title: "Collateral becomes borrow power.",
    body: "After the supply is confirmed, the sample position can draw USDC up to the session loan-to-value limit.",
  },
  {
    label: "03 / REPAY",
    title: "Every repay has a clear result.",
    body: "Repay the sample debt to unlock the collateral. Real vault actions need a wallet on Ink Sepolia and ETH for gas.",
  },
];

export default function ProductExperience() {
  const [step, setStep] = useState(0);
  const [stockId, setStockId] = useState<LandingStockId>("TSLAB");
  const [supplied, setSupplied] = useState(false);
  const [borrowed, setBorrowed] = useState(false);
  const [message, setMessage] = useState("Choose a stock to explore the collateral flow.");

  const selected = LANDING_STOCKS.find((stock) => stock.id === stockId) ?? LANDING_STOCKS[0];
  const collateralValue = selected.qty * selected.price;
  const borrowLimit = collateralValue * 0.5;
  const debt = borrowed ? 100 : 0;
  const health = debt === 0 ? null : (collateralValue * 0.625) / debt;

  function reset() {
    setStep(0);
    setStockId("TSLAB");
    setSupplied(false);
    setBorrowed(false);
    setMessage("Choose a stock to explore the collateral flow.");
  }

  function choose(next: LandingStockId) {
    const stock = LANDING_STOCKS.find((item) => item.id === next) ?? LANDING_STOCKS[0];
    setStockId(next);
    setSupplied(false);
    setBorrowed(false);
    setMessage(`${stock.symbol} selected. Illustrative demo price, not a live feed.`);
  }

  return (
    <div className="ll-experience">
      <div className="ll-experience-tour">
        <div className="ll-tour-label">FOLLOW A SAMPLE LOAN</div>
        {TOUR.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={step === index}
            className={step === index ? "ll-tour-active" : ""}
            onClick={() => setStep(index)}
          >
            <span>{item.label}</span>
            <h3>{item.title}</h3>
            {step === index && <p>{item.body}</p>}
            <IconArrowRight size={18} />
          </button>
        ))}
        <a href="/app/borrow">
          Open the live vaults <IconArrowUpRight size={15} />
        </a>
      </div>

      <div className="ll-experience-window">
        <div className="ll-experience-chrome">
          <span><i /><i /><i /></span>
          <span>reko / borrow</span>
          <button type="button" onClick={reset} aria-label="Reset interactive example">
            <IconReset /> Reset
          </button>
        </div>
        <div className="ll-example-label">INTERACTIVE EXAMPLE · NO REAL TRANSACTIONS</div>
        <div className="ll-example-head">
          <strong>Reko Finance<span>Keep your stock exposure.</span></strong>
          <span><IconWallet /> Example wallet</span>
        </div>
        <div className="ll-example-tabs">
          {["Supply stock", "Borrow USDC", "Repay"].map((label, index) => (
            <button key={label} type="button" aria-pressed={step === index} onClick={() => setStep(index)}>
              {label}
            </button>
          ))}
        </div>
        <div className="ll-example-content">
          {step === 0 && (
            <>
              <h4>Post one stock as collateral.</h4>
              <p>Pick the stock that fits this sample loan.</p>
              <div className="ll-stock-picks">
                {LANDING_STOCKS.map((stock) => (
                  <button
                    key={stock.id}
                    type="button"
                    aria-pressed={stockId === stock.id}
                    onClick={() => choose(stock.id)}
                  >
                    <LandingToken symbol={stock.id} size={28} />
                    <span>{stock.symbol}</span>
                    <small>${stock.price.toFixed(2)}</small>
                    <i>{stockId === stock.id && <IconCheck size={11} />}</i>
                  </button>
                ))}
              </div>
              <div className="ll-example-checkout">
                <span>
                  <LandingToken symbol={selected.id} size={22} />
                  {selected.qty} {selected.symbol} · ${collateralValue.toFixed(2)}
                  <small>Illustrative collateral value</small>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSupplied(true);
                    setBorrowed(false);
                    setStep(1);
                    setMessage("Sample collateral supplied. Borrowing power is now available. No wallet request was sent.");
                  }}
                >
                  {supplied ? "Confirm example again" : "Simulate collateral supply"}
                  <IconArrowRight size={14} />
                </button>
              </div>
              <p className="ll-example-disclaimer">
                In the live app, the wallet supplies the stock to its Euler vault and enables it as collateral.
              </p>
            </>
          )}

          {step === 1 && (
            <div className="ll-example-grant">
              <span className="ll-example-state">{supplied ? "COLLATERAL ACTIVE" : "AWAITING SUPPLY"}</span>
              <h4>{supplied ? "Your sample borrow is ready." : "Start with supplied collateral."}</h4>
              <p>
                {supplied
                  ? "This sample position keeps collateral and debt in one view."
                  : "Choose a stock and simulate supply to unlock this example."}
              </p>
              {supplied ? (
                <>
                  <div className="ll-grant-balance">
                    <strong>
                      {borrowLimit.toFixed(0)}
                      <small>USDC borrow limit</small>
                    </strong>
                    <span>
                      50% open-session LTV
                      <small>Example figures, not a live vault read</small>
                    </span>
                  </div>
                  <PositionChart collateral={collateralValue} limit={borrowLimit} debt={0} />
                  <button
                    type="button"
                    className="ll-example-primary"
                    onClick={() => {
                      setBorrowed(true);
                      setStep(2);
                      setMessage("Sample borrow confirmed. 100 USDC of debt is open. No transaction was sent.");
                    }}
                  >
                    Simulate a 100 USDC borrow <IconArrowRight size={14} />
                  </button>
                </>
              ) : (
                <button type="button" className="ll-example-primary" onClick={() => setStep(0)}>
                  Go to supply <IconArrowRight size={14} />
                </button>
              )}
            </div>
          )}

          {step === 2 && (
            <>
              <h4>Repay to unlock the stock.</h4>
              <p>Collateral stays locked while any sample debt remains.</p>
              <div className="ll-grant-balance">
                <strong>
                  {debt}
                  <small>USDC debt</small>
                </strong>
                <span>
                  {health ? `Health ${health.toFixed(2)}` : "No debt"}
                  <small>{borrowed ? "Ready to repay" : "Borrow first"}</small>
                </span>
              </div>
              <PositionChart collateral={supplied ? collateralValue : 0} limit={supplied ? borrowLimit : 0} debt={debt} />
              <button
                type="button"
                className="ll-example-primary"
                disabled={!borrowed}
                onClick={() => {
                  setBorrowed(false);
                  setMessage("Sample debt repaid. Collateral can be withdrawn in this example.");
                }}
              >
                Repay sample debt <IconArrowRight size={14} />
              </button>
              {(!supplied || !borrowed) && (
                <button type="button" className="ll-example-text-button" onClick={reset}>
                  Start a new example →
                </button>
              )}
              <p className="ll-example-disclaimer">
                The live vault requires a full repay before collateral shares can move.
              </p>
            </>
          )}
        </div>
        <div className="ll-example-message" role="status" aria-live="polite">
          <IconShield />
          <span>{message}</span>
        </div>
        <div className="ll-experience-foot">
          <span>Powered by Reko</span>
          <a href="/docs">How the vaults work ↗</a>
        </div>
      </div>
    </div>
  );
}
