"use client";
import { useState, useEffect, useRef } from "react";
import { Download, Share2, ChartNoAxesCombined } from "lucide-react";
import { stats, type Trade } from "./model";
const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export function performance(rows: Trade[], cash: boolean) {
  const a = stats(rows),
    v = rows
      .map((t) => (cash ? t.net : t.r))
      .filter((x) => x != null && x !== "" && Number.isFinite(+x))
      .map(Number);
  let total = 0,
    peak = 0,
    dd = 0,
    plus = 0,
    minus = 0;
  const curve = [0];
  for (const n of v) {
    total += n;
    peak = Math.max(total, peak);
    dd = Math.max(dd, peak - total);
    if (n > 0) plus += n;
    else minus -= n;
    curve.push(total);
  }
  const fmt = (x: number) =>
    !v.length ? "—" : cash ? usd(x) : x.toFixed(2) + "R";
  return {
    a,
    curve,
    net: fmt(total),
    coverage: v.length,
    drawdown: fmt(dd),
    avg: fmt(total / v.length),
    factor: minus ? (plus / minus).toFixed(2) : plus ? "∞" : "—",
    rate: a.count ? a.rate.toFixed(1) + "%" : "—",
  };
}
export function Compare({
  done,
  privacy,
}: {
  done: Trade[];
  privacy: boolean;
}) {
  const [setup, S] = useState(false),
    [left, L] = useState(""),
    [right, R] = useState(""),
    [money, M] = useState(false);
  const key = setup ? "setup" : "strategy",
    names = [
      ...new Set<string>(
        done
          .map((t) => String(t[key] || "").trim())
          .filter((x) => !!x && x !== "Unspecified"),
      ),
    ].sort();
  const a = names.includes(left) ? left : names[0],
    b =
      names.includes(right) && right !== a ? right : names.find((n) => n !== a);
  const reports = [a, b].map((n) =>
    performance(
      done.filter((t) => String(t[key] || "").trim() === n),
      money && !privacy,
    ),
  );
  return (
    <section className="compare7">
      <div className="between">
        <h2>Side-by-side comparison</h2>
        <div className="row">
          <select
            aria-label="Comparison grouping"
            value={key}
            onChange={(e) => {
              S(e.target.value === "setup");
              L("");
              R("");
            }}
          >
            <option value="strategy">Strategies</option>
            <option value="setup">Setups</option>
          </select>
          {!privacy && (
            <select
              aria-label="Comparison units"
              value={money ? "USD" : "R"}
              onChange={(e) => M(e.target.value === "USD")}
            >
              <option value="R">Risk units (R)</option>
              <option value="USD">Net P&amp;L ($)</option>
            </select>
          )}
        </div>
      </div>
      {names.length < 2 ? (
        <p>
          Choose two {setup ? "setups" : "strategies"} with closed trades.
          Broaden the filters or tag more trades in Journal.
        </p>
      ) : (
        <>
          <div className="compareGrid">
            <span>Closed trades only</span>
            {[a, b].map((v, i) => (
              <select
                aria-label={"Compare " + (i ? "B" : "A")}
                value={v}
                key={i}
                onChange={(e) => (i ? R(e.target.value) : L(e.target.value))}
              >
                {names.map((n) => (
                  <option key={n} disabled={n === (i ? a : b)}>
                    {n}
                  </option>
                ))}
              </select>
            ))}
          </div>
          {[
            "Trades",
            "Wins / losses",
            "Win rate",
            "Usable results",
            "Net result",
            "Expectancy",
            "Profit factor",
            "Max drawdown",
          ].map((label, i) => (
            <div key={label} className="compareGrid">
              <span>{label}</span>
              {reports.map((r, j) => (
                <b key={j}>
                  {
                    [
                      r.a.count,
                      r.a.w + " / " + r.a.l,
                      r.rate,
                      r.coverage + " / " + r.a.count,
                      r.net,
                      r.avg,
                      r.factor,
                      r.drawdown,
                    ][i]
                  }
                </b>
              ))}
            </div>
          ))}
          <p>
            Win rate uses all closed trades. Other performance measures use
            available {money && !privacy ? "net USD" : "realized R"} in trade
            order.{" "}
            {reports.some((v) => v.coverage < 10)
              ? "Small samples can be misleading."
              : ""}
          </p>
        </>
      )}
    </section>
  );
}
export function Monthly({ done, privacy, demo, Modal, filtered }: any) {
  const [open, O] = useState(false),
    [month, M] = useState(""),
    [cash, C] = useState(false),
    [error, E] = useState(""),
    [ready, F] = useState<File | null>(null);
  const months = [
      ...new Set<string>(done.map((t: Trade) => t.date.slice(0, 7))),
    ]
      .sort()
      .reverse(),
    selected = months.includes(month) ? month : months[0];
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = cash && !privacy;
  useEffect(() => {
    const el = canvas.current;
    if (!el || !open || !selected) return;
    let live = true;
    F(null);
    E("");
    const trades: Trade[] = done.filter((t: Trade) =>
        t.date.startsWith(selected),
      ),
      r = performance(trades, show);
    const ctx = el.getContext("2d")!;
    const mark = new Image();
    mark.onload = () => {
      if (!live) return;
      const bg = ctx.createLinearGradient(0, 0, 1080, 940);
      bg.addColorStop(0, "#0b2732");
      bg.addColorStop(1, "#005f53");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 960);
      const put = (
        s: string,
        x: number,
        y: number,
        sz: number,
        color = "#fff",
        weight = 600,
        max = 920,
      ) => {
        ctx.font = weight + " " + sz + "px Arial";
        ctx.fillStyle = color;
        ctx.fillText(s, x, y, max);
      };
      const mint = "#73f0c8",
        muted = "#b2d9d2";
      ctx.drawImage(mark, 67, 54, 74, 74);
      put("Harifx", 155, 110, 53);
      const label = new Date(selected + "-01T12:00").toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric" },
      );
      ctx.textAlign = "right";
      put(label, 1010, 104, 34, muted);
      ctx.textAlign = "left";
      put(show ? "NET TRADE P&L" : "NET RETURN", 70, 230, 26, muted);
      put(r.net, 66, 337, 98, mint);
      put(
        r.coverage +
          " of " +
          trades.length +
          " trades with " +
          (show ? "USD results" : "realized R"),
        70,
        389,
        27,
        muted,
        400,
      );
      const hi = r.curve.reduce((n, x) => Math.max(n, x), 0),
        lo = r.curve.reduce((n, x) => Math.min(n, x), 0);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff22";
      for (const y of [450, 535, 620]) {
        ctx.beginPath();
        ctx.moveTo(70, y);
        ctx.lineTo(1010, y);
        ctx.stroke();
      }
      if (r.coverage) {
        ctx.strokeStyle = mint;
        ctx.lineWidth = 6;
        ctx.lineJoin = "round";
        ctx.beginPath();
        r.curve.forEach((n, i) =>
          ctx.lineTo(
            70 + (i * 940) / r.coverage,
            hi === lo ? 535 : 450 + (170 * (hi - n)) / (hi - lo),
          ),
        );
        ctx.stroke();
      } else put("No measured returns", 70, 537, 31, muted);
      [
        ["Closed trades", String(trades.length)],
        ["Win rate", r.rate],
        ["Wins / losses", r.a.w + " / " + r.a.l],
        ["Profit factor", r.factor],
      ].forEach(([k, v], i) => {
        put(k, 70 + i * 242, 713, 26, muted);
        put(v, 70 + i * 242, 783, 48, "white", 600, 216);
      });
      const journals = new Set(
        trades.map((t) =>
          !t.account
            ? "Backtest"
            : t.account === "personal"
              ? "Personal"
              : "Prop firm",
        ),
      );
      put(
        (demo ? "SAMPLE DATA" : [...journals].join(" + ")) +
          (filtered ? " · Filtered trades" : "") +
          " · Self-reported",
        70,
        900,
        27,
        muted,
      );
      el.toBlob((blob) => {
        if (live && blob)
          F(
            new File([blob], "Harifx-" + selected + ".png", {
              type: "image/png",
            }),
          );
      }, "image/png");
    };
    mark.onerror = () =>
      E("Unable to load the logo. Reopen the card to retry.");
    mark.src = "/harifx-light.svg?v=6";
    return () => {
      live = false;
    };
  }, [open, selected, show, done, demo, filtered]);
  if (!selected) return null;
  return (
    <>
      <button
        onClick={() => {
          C(false);
          O(true);
        }}
      >
        <ChartNoAxesCombined />
        Monthly card
      </button>
      {open && (
        <Modal title="Monthly performance" close={() => O(false)}>
          <div className="monthly7">
            <div className="between">
              <select
                aria-label="Report month"
                value={selected}
                onChange={(e) => M(e.target.value)}
              >
                {months.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              {!privacy && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={show}
                    onChange={(e) => C(e.target.checked)}
                  />{" "}
                  Show USD amounts
                </label>
              )}
            </div>
            <canvas
              ref={canvas}
              width={1080}
              height={960}
              aria-label="Monthly trading performance card"
            />
            <small>
              Only this image is shared. It reflects the current filters. No account
              names, tickets, notes or proof.
            </small>
            {error && <p role="alert">{error}</p>}
            <div className="actions5">
              <button
                disabled={!ready}
                className="primary"
                onClick={() => {
                  if (!ready) return;
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(ready);
                  a.download = ready.name;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
                }}
              >
                <Download />
                Download PNG
              </button>
              {ready && navigator.canShare?.({ files: [ready] }) && (
                <button
                  onClick={async () => {
                    try {
                      await navigator.share({ files: [ready] });
                    } catch (e: any) {
                      if (e.name !== "AbortError")
                        E("Download the PNG to share it on this device.");
                    }
                  }}
                >
                  <Share2 />
                  Share
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
