"use client";
import { useState, useMemo, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Target,
  CalendarDays,
  Play,
  Pause,
  Smartphone,
} from "lucide-react";
import { type Trade, date, stats } from "./model";
import { dollars, monday, shift, review, simulate } from "./practiceMath";
const pretty = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
function Figures({ items }: { items: [string, string | number][] }) {
  return (
    <div className="fig8">
      {items.map(([title, v]) => (
        <div key={title}>
          <small>{title}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}
export function Weekly({ done, privacy }: { done: Trade[]; privacy: boolean }) {
  const [week, W] = useState("");
  const weeks = [...new Set(done.map((t) => monday(t.date)))].reverse();
  const start = weeks.includes(week) ? week : weeks[0];
  if (!start) return null;
  const within = (d: string) =>
    done.filter((x) => x.date >= d && x.date < shift(d, 7));
  const current = within(start),
    prev = within(shift(start, -7)),
    a = review(current),
    b = review(prev);
  const issues = a.misses.filter((x) => x.count >= 2);
  return (
    <section className="week8">
      <div className="between">
        <h2>
          <CalendarDays />
          Weekly review
        </h2>
        <select
          aria-label="Trading week"
          value={start}
          onChange={(e) => W(e.target.value)}
        >
          {weeks.map((w) => (
            <option key={w} value={w}>
              {pretty(w)} – {pretty(shift(w, 6))}, {shift(w, 6).slice(0, 4)}
            </option>
          ))}
        </select>
      </div>
      <Figures
        items={[
          ["Closed trades", a.count],
          ["Win rate", stats(current).rate.toFixed(1) + "%"],
          ["Net P&L", privacy || !a.cash ? "—" : dollars(a.net)],
          [
            "Rules followed",
            a.discipline == null ? "—" : a.discipline.toFixed(1) + "%",
          ],
        ]}
      />
      <p>
        {a.cash} priced trades · {a.disciplined} with checklists.{" "}
        {b.count
          ? "Previous week had " +
            b.count +
            " closed trades" +
            (!privacy && b.cash === b.count && a.cash === a.count
              ? " · P&L change " + dollars(a.net - b.net)
              : "") +
            "."
          : "No prior-week trades in this selection."}
      </p>
      <h3>Repeated mistakes and missed rules</h3>
      {issues.length ? (
        <>
          {issues.slice(0, 5).map((x) => (
            <div key={x.label} className="between item">
              <b>{x.label}</b>
              <span>
                {x.count} trades
                {!privacy && x.priced === x.count ? " · " + dollars(x.net) : ""}
              </span>
            </div>
          ))}
          <p className="notice">
            Next week, check “{issues[0].label}” before entry. Figures show
            tagged trades, which can overlap.
          </p>
        </>
      ) : (
        <p>
          No repeated tags this week. Use the mistake, violation or checklist
          fields when logging a trade.
        </p>
      )}
    </section>
  );
}
export function Goals({ real, save, trades, accounts, label }: any) {
  const latest = real
    .filter((x: Trade) => x.kind === "goal")
    .sort((a: Trade, b: Trade) => b.month.localeCompare(a.month));
  const first =
    latest.find((x: Trade) => x.month === date().slice(0, 7)) || latest[0];
  const [month, M] = useState<string>(first?.month || date().slice(0, 7)),
    [account, A] = useState<string>(first?.scope || ""),
    [msg, N] = useState(""),
    [busy, B] = useState(false);
  const goal = real.find(
    (x: Trade) => x.kind === "goal" && x.month === month && x.scope === account,
  );
  const rows = trades.filter(
    (x: Trade) =>
      x.result !== "Open" &&
      (x.closeDate||x.date).startsWith(month) &&
      (!account || (x.account || "backtest") === account),
  );
  const a = review(rows);
  const metrics: [string, string, number | null, string][] = [
    ["profit", "Net P&L", a.cash ? a.net : null, "$"],
    ["rules", "Rules followed", a.discipline, "%"],
    ["days", "Trading days", new Set(rows.map((x: Trade) => x.date)).size, ""],
  ];
  return (
    <section className="goals8">
      <div className="between">
        <h2>
          <Target />
          Monthly goals
        </h2>
        <div className="row">
          <input
            aria-label="Goal month"
            type="month"
            value={month}
            disabled={busy}
            onChange={(e) => {
              if (e.target.value) M(e.target.value);
              N("");
            }}
          />
          <select
            disabled={busy}
            aria-label="Goal journal"
            value={account}
            onChange={(e) => {
              A(e.target.value);
              N("");
            }}
          >
            <option value="">All journals</option>
            <option value="backtest">Backtesting</option>
            <option value="personal">Personal</option>
            {accounts.map((x: Trade) => (
              <option value={x.id} key={x.id}>
                {label(x.id)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p>
        Full month across the selected journal, independent of dashboard
        filters. {a.count} closed · {a.cash} priced · {a.disciplined} with
        checklists.
      </p>
      <div className="grid">
        {metrics.map(([k, title, v, u]) => {
          const aim = +goal?.[k],
            fmt = (x: number) => (u === "$" ? dollars(x) : +x.toFixed(1) + u);
          return (
            <div key={k}>
              <small>{title}</small>
              <h3>
                {v == null ? "—" : fmt(v)}{" "}
                {aim > 0 && <small> / {fmt(aim)}</small>}
              </h3>
              <div className="track">
                <div
                  style={{
                    width:
                      (v != null && aim > 0
                        ? Math.min(100, Math.max(0, (v / aim) * 100))
                        : 0) + "%",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <details key={month + account + (goal?.id || "")} open={!goal}>
        <summary>{goal ? "Edit targets" : "Set targets"}</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              data: Trade = {
                kind: "goal",
                id: goal?.id, revision: goal?.revision,
                month,
                scope: account,
              };
            for (const [k] of metrics) data[k] = Number(fd.get(k)) || null;
            if (!data.profit && !data.days && !data.rules)
              return N("Enter at least one target.");
            const body = new FormData();
            body.set("trade", JSON.stringify(data));
            B(true);
            try {
              await save(body, false);
              N("Targets saved.");
            } catch (err: any) {
              N(err.message);
            } finally {
              B(false);
            }
          }}
        >
          <div className="grid">
            {metrics.map(([k, t, , u]) => (
              <label key={k}>
                {t} {u}
                <input
                  type="number"
                  min={k === "profit" ? 0.01 : 1}
                  step={k === "days" ? 1 : "any"}
                  max={
                    k === "rules"
                      ? 100
                      : k === "days"
                        ? new Date(
                            +month.slice(0, 4),
                            +month.slice(5),
                            0,
                          ).getDate()
                        : undefined
                  }
                  name={k}
                  placeholder="Optional"
                  defaultValue={goal?.[k] || ""}
                />
              </label>
            ))}
          </div>
          <button disabled={busy} className="primary">
            Save targets
          </button>
        </form>
      </details>
      <small role="status">{msg}</small>
    </section>
  );
}
export function Replay({ done }: { done: Trade[] }) {
  const [index, I] = useState(0),
    [revealed, V] = useState(false),
    [playing, P] = useState(false);
  const t = done[index];
  function go(i: number) {
    I(i);
    V(false);
    P(false);
  }
  useEffect(() => {
    if (!playing) return;
    const h = setTimeout(() => {
      if (!revealed) V(true);
      else if (index + 1 < done.length) {
        V(false);
        I(index + 1);
      } else P(false);
    }, 4500);
    return () => clearTimeout(h);
  }, [playing, index, revealed, done.length]);
  if (!t) return <p>Close a trade to replay it.</p>;
  return (
    <div className="practice8">
      <div className="between">
        <b>
          {index + 1} of {done.length} · {t.entryDate||t.date} {t.time}
        </b>
        <button onClick={() => P(!playing)}>
          {playing ? <Pause /> : <Play />}
          {playing ? "Pause" : "Auto play"}
        </button>
      </div>
      <input
        aria-label="Replay position"
        type="range"
        min={1}
        max={done.length}
        value={index + 1}
        onChange={(e) => go(+e.target.value - 1)}
      />
      <div className="phaseStats">
        <h2>
          {t.symbol} · {t.direction}
        </h2>
        <p>
          {[t.strategy, t.setup, t.tf, t.session].filter(Boolean).join(" · ")}
        </p>
        <Figures
          items={[
            ["Entry", t.entry],
            ["Stop loss", t.sl || "—"],
            ["Target", t.tp || "—"],
            ["Size", t.lots || "—"],
          ]}
        />
        <p>{t.why || t.reason || "No entry notes"}</p>
        {t.stop && <p>Stop · {t.stop}</p>}
        {t.target && <p>Target · {t.target}</p>}
      </div>
      {(t.image||(revealed&&t.exitShot?.image))&&<div className="shots15">
        {[["Before",t.image],["After",revealed?t.exitShot?.image:null]].map(([label,id])=>id?<a key={label} href={"/api?image="+id} target="_blank" rel="noreferrer"><b>{label}</b><img alt={label+" trade"} src={"/api?image="+id}/></a>:null)}
      </div>}
      {revealed ? (
        <>
          <Figures
            items={[
              ["Result", t.result],
              ["Exit", t.exit || "—"],
              [
                "Net P&L",
                t.net != null && t.net !== "" ? dollars(+t.net) : "—",
              ],
              ["Realized R", t.r != null ? (+t.r).toFixed(2) + "R" : "—"],
            ]}
          />
          <p>
            {t.mistake && t.mistake !== "None"
              ? "Mistake · " + t.mistake + " · "
              : ""}
            {t.lesson || "No lesson recorded."}
          </p>
          {t.link && (
            <a href={t.link} rel="noreferrer" target="_blank">
              Open chart
            </a>
          )}
        </>
      ) : (
        <p>
          Would you take this setup again? Reveal the recorded outcome when
          ready.
        </p>
      )}
      <footer>
        <button disabled={!index} onClick={() => go(index - 1)}>
          <ChevronLeft />
          Back
        </button>
        <button
          className="primary"
          onClick={() => {
            V(!revealed);
            P(false);
          }}
        >
          {revealed ? "Hide exit" : "Reveal exit"}
        </button>
        <button
          disabled={index === done.length - 1}
          onClick={() => go(index + 1)}
        >
          Next
          <ChevronRight />
        </button>
      </footer>
    </div>
  );
}
export function Simulator({ done, accounts, label }: any) {
  const [v, S] = useState<Trade>({
    start: 2000,
    limit: 100,
    risk: 10,
    steps: 30,
    mode: "static",
    source: "history",
    scope: "",
    seed: 73,
  });
  const put = (k: string, x: string) => S({ ...v, [k]: x });
  const sample = done
    .filter((t: Trade) => t.r != null && Number.isFinite(t.r))
    .map((t: Trade) => Number(t.r));
  const { start, limit, risk, steps, mode, source } = v;
  const colors = ["#305eb3", "#007760", "#b14b16"],
    risks = [+risk / 2, +risk, +risk * 2];
  const results = useMemo(
    () =>
      risks.map((r) =>
        simulate(
          +start,
          +limit,
          r,
          +steps,
          source === "history" ? sample : [-1],
          mode === "trailing",
          v.seed,
        ),
      ),
    [start, limit, risk, steps, mode, source, v.seed, sample.join(",")],
  );
  const result = results[1];
  const field = (k: string, title: string) => (
    <label>
      {title}
      <input
        type="number"
        min={k === "steps" ? 1 : 0.01}
        step={k === "steps" ? 1 : "any"}
        max={k === "steps" ? 500 : undefined}
        value={v[k]}
        onChange={(e) => put(k, e.target.value)}
      />
    </label>
  );
  return (
    <div className="practice8 sim9">
      <div className="control9">
        <h3>Scenario settings</h3>
        <label>
          Starting values
          <select
            value={v.scope}
            onChange={(e) => {
              const x = accounts.find((a: Trade) => a.id === e.target.value);
              if (!x) return put("scope", "");
              const floor =
                x.mode === "Static"
                  ? +x.capital * (1 - x.loss / 100)
                  : x.floor !== "" && x.floor != null
                    ? +x.floor
                    : null;
              S({
                ...v,
                start: +x.balance,
                limit:
                  floor == null
                    ? ""
                    : Math.max(0, +(+x.balance - floor).toFixed(2)),
                mode: x.mode === "Static" ? "static" : "trailing",
                scope: x.id,
              });
            }}
          >
            <option value="">Custom</option>
            {accounts.map((x: Trade) => (
              <option key={x.id} value={x.id}>
                {label(x.id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Scenario
          <select
            value={source}
            onChange={(e) => put("source", e.target.value)}
          >
            <option value="history">Resample recorded R</option>
            <option value="stress">Consecutive −1R losses</option>
          </select>
        </label>
        {field("start", "Starting balance ($)")}
        {field("limit", "Loss room ($)")}
        {field("risk", "Risk per trade ($)")}
        {field("steps", "Trades (1–500)")}
        <label>
          Loss floor
          <select value={mode} onChange={(e) => put("mode", e.target.value)}>
            <option value="static">Static</option>
            <option value="trailing">Trailing closed balance</option>
          </select>
        </label>
      </div>
      {result ? (
        <div className="out9">
          <div className="between">
            <h3>Survival by trade</h3>
            {source === "history" && (
              <button onClick={() => S({ ...v, seed: v.seed + 1 })}>
                Resample
              </button>
            )}
          </div>
          <p>
            {source === "history" ? (
              <>
                1,000 scenarios · {sample.length} of {done.length} trades with
                realized R {sample.length < 30 && " · Small sample"}
              </>
            ) : (
              "Stress test · Every trade loses 1R"
            )}
          </p>
          <svg
            viewBox="0 0 480 180"
            width="100%"
            role="img"
            aria-label="Percentage of scenarios still above the loss floor after each trade"
          >
            {[0, 25, 50, 75, 100].map((y) => (
              <g key={y}>
                <text x="38" textAnchor="end" y={152 - y * 1.36}>
                  {y}%
                </text>
                <path d={"M45 " + (148 - y * 1.36) + "h420"} stroke="#e3eaef" />
              </g>
            ))}
            {Array.from({ length: Math.min(+steps, 4) + 1 }, (_, i) =>
              Math.round((i * steps) / Math.min(+steps, 4)),
            ).map((n) => (
              <text
                key={n}
                x={45 + (420 * n) / steps}
                y="170"
                textAnchor="middle"
              >
                {n}
              </text>
            ))}
            {[0, 2, 1].map((i) => (
              <polyline
                key={i}
                fill="none"
                stroke={colors[i]}
                strokeWidth={i === 1 ? 3 : 2}
                strokeDasharray={i === 0 ? "6 3" : i === 2 ? "2 3" : undefined}
                points={results[i]!.survival.map(
                  (n, j) => 45 + (j * 420) / steps + "," + (148 - n * 1.36),
                ).join(" ")}
              />
            ))}
          </svg>
          <div className="compare9">
            <div>
              <span>Risk / trade</span>
              <span>Survival</span>
              <span>Median end</span>
              <span>Losses to floor</span>
            </div>
            {results.map((r, i) => (
              <div key={i} className={i === 1 ? "base9" : ""}>
                <strong style={{ color: colors[i] }}>
                  {["½×", "1×", "2×"][i]} {dollars(risks[i])}
                </strong>
                <b>{((1000 - r!.breached) / 10).toFixed(1)}%</b>
                <span>{dollars(r!.median)}</span>
                <span>{Math.ceil(limit / risks[i] - 1e-10)}</span>
              </div>
            ))}
          </div>
          <p>
            At {dollars(+risk)} risk,{" "}
            {source === "history"
              ? result.breached + " of 1,000 scenarios hit the limit"
              : result.breached
                ? "the limit was reached"
                : "the balance stayed above the floor"}
            . Initial floor {dollars(start - limit)}.
          </p>
          <details className="detail9">
            <summary>How to read these results</summary>
            <div>
              Survival means staying above the floor through the selected
              trades. Losses to floor counts consecutive −1R losses from the
              start. Median balances include stopped paths. At normal risk, the
              95th percentile drawdown is {dollars(result.dd)}.{" "}
              {source === "history" &&
                "All sizes use identical independent draws from the filtered trade history. Selecting an account only prefills the balance and limits."}{" "}
              Trailing floors rise with closing highs. Daily limits, floating
              losses, gaps and firm-specific locks are excluded. This is a
              scenario test, not a forecast.
            </div>
          </details>
        </div>
      ) : (
        <p role="alert">
          {source === "history" && !sample.length
            ? "No realized R in this selection. Try consecutive losses or add a trade with a stop."
            : "Enter positive amounts, loss room up to the balance and 1–500 whole trades."}
        </p>
      )}
    </div>
  );
}
export function Install({ Modal }: any) {
  const [invite, I] = useState<any>(() =>
      typeof window !== "undefined" ? (window as any).__installHarifx : null,
    ),
    [show, S] = useState(false),
    [installed, D] = useState(false);
  useEffect(() => {
    const capture = (e: Event) => {
        e.preventDefault();
        I(e);
      },
      finish = () => {
        D(true);
        S(false);
      };
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as any).standalone
    )
      finish();
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);
  if (installed) return null;
  return (
    <>
      <button
        className="install8"
        aria-label="Install Harifx"
        title="Install Harifx"
        onClick={() => S(true)}
      >
        <Smartphone />
      </button>
      {show && (
        <Modal title="Install Harifx" close={() => S(false)}>
          <div className="practice8">
            <p>
              Open Harifx in your phone’s browser to add it to your home screen.
              Your journal stays in your account and needs an internet
              connection.
            </p>
            {invite && (
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await invite.prompt();
                    await invite.userChoice;
                  } finally {
                    I(null);
                    delete (window as any).__installHarifx;
                  }
                }}
              >
                Install app
              </button>
            )}
            <h3>iPhone or iPad</h3>
            <p>
              Open Safari, tap Share, then Add to Home Screen. Enable Open as
              Web App if offered.
            </p>
            <h3>Android</h3>
            <p>
              In Chrome, open the menu and choose Add to Home screen or Install
              app.
            </p>
            <h3>Desktop</h3>
            <p>
              Use the browser’s install icon in the address bar or its app menu
              if available.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
