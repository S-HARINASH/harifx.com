"use client";
import { useState } from "react";
import { defaults, sizing, symbols } from "./logic";
import type { Trade } from "./model";
import { ArrowRight, Calculator } from "lucide-react";
const money = (v: number) =>
  Number.isFinite(v)
    ? v.toLocaleString("en-US", { style: "currency", currency: "USD" })
    : "—";
export default function LotCalculator({ visitor, log }: any) {
  const [t, set] = useState<Trade>({
    ...defaults("XAUUSD"),
    cash: 25,
    capital: 2000,
    riskPct: 1,
    riskMode: "USD",
    direction: "Long",
    fee: 0,
  });
  const [points, P] = useState(false);
  const put = (k: string, v: string) =>
    set({ ...t, [k]: v, ...(k === "pip" ? { pv: "" } : {}) });
  const input = (k: string, label: string, placeholder = "0.00") => (
    <label>
      {label}
      <input
        type="number"
        step="any"
        min={0}
        value={t[k] ?? ""}
        placeholder={placeholder}
        onChange={(e) => put(k, e.target.value)}
      />
    </label>
  );
  const sl = points
    ? t.distance > 0
      ? +(
          +t.entry +
          (t.direction === "Long" ? -1 : 1) * t.distance * t.pip
        ).toFixed(10)
      : 0
    : +t.sl;
  const { size, pips, cost, budget, value } = sizing({ ...t, sl });
  const issue = !t.symbol.trim()
    ? "Enter a symbol."
    : !(t.entry > 0 && sl > 0)
      ? "Enter an entry and stop price or distance."
      : (t.entry - sl) * (t.direction === "Long" ? 1 : -1) <= 0
        ? "Check the stop side for this direction."
        : !(value > 0 && t.pip > 0)
          ? "Complete the broker contract details."
          : t.riskMode === "Percent" &&
              (!(t.riskPct > 0 && t.capital > 0) || t.riskPct > 100)
            ? "Check balance and risk percentage."
            : size == null
              ? "Check risk amount, fees and volume step."
              : !size
                ? "One volume step exceeds your risk budget."
                : "";
  return (
    <>
      <div className="heading">
        <h1>Lot calculator</h1>
      </div>
      <div className="split planner">
        <section>
          <h2>Trade plan</h2>
          <div className="notes">
            <label>
              Pair or instrument
              <select
                value={t.custom ? "Custom" : t.symbol}
                onChange={(e) => {
                  const v = e.target.value;
                  set({
                    ...t,
                    ...defaults(v === "Custom" ? "" : v),
                    custom: v === "Custom",
                    entry: "",
                    sl: "",
                    distance: "",
                    fee: 0,
                  });
                }}
              >
                {[...symbols, "Custom"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Direction
              <select
                value={t.direction}
                onChange={(e) => put("direction", e.target.value)}
              >
                <option>Long</option>
                <option>Short</option>
              </select>
            </label>
            {t.custom && (
              <label>
                Symbol
                <input
                  value={t.symbol}
                  onChange={(e) => put("symbol", e.target.value.toUpperCase())}
                />
              </label>
            )}
            <label>
              Stop input
              <select
                value={points ? "Distance" : "Price"}
                onChange={(e) => P(e.target.value === "Distance")}
              >
                <option value="Price">Stop price</option>
                <option value="Distance">Pips / ticks</option>
              </select>
            </label>
            {input("entry", "Entry price")}
            {points
              ? input("distance", "Stop distance (pips / ticks)")
              : input("sl", "Stop loss price")}
            <label>
              Risk method
              <select
                value={t.riskMode}
                onChange={(e) => put("riskMode", e.target.value)}
              >
                <option value="USD">Fixed amount ($)</option>
                <option value="Percent">Balance (%)</option>
              </select>
            </label>
            {t.riskMode === "Percent" ? (
              <>
                {input("capital", "Balance ($)")}
                {input("riskPct", "Risk (%)")}
              </>
            ) : (
              input("cash", "Risk amount ($)")
            )}
          </div>
          <details className="sizer" open={!t.pv}>
            <summary>
              Broker contract ·{" "}
              {value ? money(value) + " per pip / lot" : "Enter pip value"}
            </summary>
            <div className="notes">
              {input("pip", "Pip / tick size")}
              {input(
                "pv",
                "USD per pip per lot",
                value ? value.toFixed(5) : "Required",
              )}
              {input("step", "Volume step")}
              {input("fee", "Round-trip fees per lot ($)")}
            </div>
            <small>
              Verify your broker’s contract. Gold assumes 100 oz per lot.
              Standard FX assumes 100,000 units. USD-base conversion uses entry.
              Supply your broker’s USD tick value for crosses and other
              contracts.
            </small>
          </details>
        </section>
        <section className="estimate">
          <Calculator />
          <h2>Position size</h2>
          <div className="number">
            {issue ? "—" : size} <small>lots / contracts</small>
          </div>
          {[
            ["Risk budget", money(budget)],
            ["Stop price", sl > 0 ? sl : "—"],
            ["Pips / ticks", pips ? +pips.toFixed(4) : "—"],
            ["Risk per lot", pips && value ? money(cost) : "—"],
            ["Estimated loss at stop", issue ? "—" : money(size! * cost)],
          ].map(([k, v]) => (
            <div className="between item" key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
          <p>
            {issue ||
              "Rounded down to the volume step. Slippage and gaps can increase losses."}
          </p>
          {!visitor && (
            <button
              className="primary"
              disabled={!!issue}
              onClick={() =>
                log({ ...t, sl, lots: size, customSymbol: t.custom })
              }
            >
              Use in trade <ArrowRight />
            </button>
          )}
        </section>
      </div>
    </>
  );
}
