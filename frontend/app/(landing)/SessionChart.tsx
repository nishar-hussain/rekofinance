"use client";

import { useMemo, useState } from "react";
import {
  DAYS,
  STATUS_LABEL,
  STEPS_PER_DAY,
  WEEK_STEPS,
  formatStep,
  statusAt,
  type SessionStatus,
} from "../components/market-status";
import { LIQUIDATION_LTV, SESSION_LTV, SESSION_NOTE } from "./landing-markets";

const W = 720;
const H = 220;
const PAD_L = 36;
const PAD_R = 12;
const TOP = 18;
const BOTTOM = 178;
const MAX = 0.7;
const COLLATERAL = 1000;

const SESSIONS: SessionStatus[] = ["open", "extended", "closed", "weekend"];
const JUMPS: Record<SessionStatus, number> = {
  open: 2 * STEPS_PER_DAY + 22,
  extended: 3 * STEPS_PER_DAY + 34,
  closed: STEPS_PER_DAY + 44,
  weekend: 5 * STEPS_PER_DAY + 24,
};

const x = (step: number) => PAD_L + (step / WEEK_STEPS) * (W - PAD_L - PAD_R);
const y = (ltv: number) => TOP + ((MAX - ltv) / MAX) * (BOTTOM - TOP);
const pct = (value: number) => `${(value * 100).toFixed(0)}%`;

export default function SessionChart() {
  const [session, setSession] = useState<SessionStatus>("open");
  const step = JUMPS[session];
  const ltv = SESSION_LTV[session];

  const { bands, line, area } = useMemo(() => {
    const bands: { from: number; to: number; status: SessionStatus }[] = [];
    let path = "";
    for (let s = 0; s < WEEK_STEPS; s++) {
      const status = statusAt(s);
      const last = bands[bands.length - 1];
      if (last && last.status === status) last.to = s + 1;
      else bands.push({ from: s, to: s + 1, status });
      const value = SESSION_LTV[status];
      path += `${s === 0 ? "M" : "L"}${x(s).toFixed(1)} ${y(value).toFixed(1)} L${x(s + 1).toFixed(1)} ${y(value).toFixed(1)} `;
    }
    return {
      bands,
      line: path.trim(),
      area: `${path}L${x(WEEK_STEPS).toFixed(1)} ${BOTTOM} L${x(0).toFixed(1)} ${BOTTOM} Z`,
    };
  }, []);

  return (
    <section data-reveal="true" id="sessions" className="ll-sessions">
      <div className="ll-section-label">
        <span className="ll-mono">MARKET HOURS</span>
        <span className="ll-mono">US EASTERN · ILLUSTRATIVE WEEK</span>
      </div>
      <div className="ll-sessions-grid">
        <div>
          <h2>
            Limits follow
            <br />
            the session.
          </h2>
          <p>
            Borrowing power tightens after the regular session. Liquidation stays at 62.5%. With price and debt fixed, health does not change when the session changes.
          </p>
          <div className="ll-session-picks" role="group" aria-label="Market session">
            {SESSIONS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={session === item}
                onClick={() => setSession(item)}
              >
                {STATUS_LABEL[item]}
                <small>{pct(SESSION_LTV[item])}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="ll-session-board">
          <div className="ll-session-readout">
            <span className="ll-mono">{formatStep(step)}</span>
            <strong>{pct(ltv)} borrow LTV</strong>
            <p>{SESSION_NOTE[session]}</p>
          </div>
          <svg className="ll-session-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Borrowing limit across a sample US week">
            {bands.map((band) => (
              <rect
                key={`${band.from}-${band.status}`}
                className={`ll-band ll-band-${band.status}${band.status === session ? " is-active" : ""}`}
                x={x(band.from)}
                y={TOP}
                width={Math.max(x(band.to) - x(band.from), 0.6)}
                height={BOTTOM - TOP}
              />
            ))}
            <line className="ll-liq-line" x1={PAD_L} x2={W - PAD_R} y1={y(LIQUIDATION_LTV)} y2={y(LIQUIDATION_LTV)} />
            <text className="ll-chart-tick" x={4} y={y(LIQUIDATION_LTV) + 3}>62.5%</text>
            <text className="ll-chart-tick" x={4} y={y(0.5) + 3}>50%</text>
            <text className="ll-chart-tick" x={4} y={y(0.35) + 3}>35%</text>
            <path className="ll-session-area" d={area} />
            <path className="ll-session-line" d={line} />
            <circle className="ll-session-dot" cx={x(step + 0.5)} cy={y(ltv)} r="5" />
            {DAYS.map((day, index) => (
              <text key={day} className="ll-chart-day" x={x(index * STEPS_PER_DAY + STEPS_PER_DAY / 2)} y={H - 12}>
                {day}
              </text>
            ))}
          </svg>
          <div className="ll-session-example">
            <div>
              <span>On $1,000 collateral</span>
              <strong>${(COLLATERAL * ltv).toFixed(0)} USDT</strong>
            </div>
            <div>
              <span>Liquidation threshold</span>
              <strong>62.5%</strong>
            </div>
            <div>
              <span>Health if fully borrowed</span>
              <strong>{(LIQUIDATION_LTV / ltv).toFixed(2)}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
