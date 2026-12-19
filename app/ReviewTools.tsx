"use client";
import { useState } from "react";
import { type Trade, date, stats } from "./model";
import {Recovery} from "./TradeAnalysis";
import {review} from "./practiceMath";
import { check } from "./logic";
const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const moods = [
  "Unspecified",
  "Calm",
  "Focused",
  "Confident",
  "Anxious",
  "FOMO",
  "Frustrated",
  "Impulsive",
  "Revenge trading",
  "Fearful",
  "Overconfident",
  "Tired",
];
export function Method({ t, set, strategies }: any) {
  const [custom, C] = useState(
    !!t.strategy && !strategies.some((x: Trade) => x.name === t.strategy),
  );
  const guide = strategies.find((x: Trade) => x.name === t.strategy);
  const rules: string[] = t.rulesList || [],
    ticks: number[] = t.ticks || [];
  return (
    <>
      <h3>Strategy & discipline</h3>
      <div className="grid">
        <label>
          Strategy
          <select
            value={custom ? "__new" : t.strategy || ""}
            onChange={(e) => {
              const x = strategies.find(
                (z: Trade) => z.name === e.target.value,
              );
              C(e.target.value === "__new");
              set({
                ...t,
                strategy: x?.name || "",
                rulesList: x?.rulesList || [],
                ticks: [],
                plan: x?.plan || "",
                setup: x?.setup || "Other",
                reason: x?.reason || "Other",
                pair: "None",
                smt: "None",
              });
            }}
          >
            <option value="">No strategy</option>
            {strategies.map((x: Trade) => (
              <option key={x.name}>{x.name}</option>
            ))}
            <option value="__new">+ Custom strategy</option>
          </select>
        </label>
        {custom && (
          <label>
            Strategy name
            <input
              required
              value={t.strategy || ""}
              maxLength={70}
              onChange={(e) => set({ ...t, strategy: e.target.value })}
            />
          </label>
        )}
        {["before", "after"].map((k) => (
          <label key={k}>
            Emotion {k}
            <select
              value={t[k] || moods[0]}
              onChange={(e) => set({ ...t, [k]: e.target.value })}
            >
              {moods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Rule violation
          <input
            placeholder="Leave blank if none"
            value={t.violation || ""}
            onChange={(e) => set({ ...t, violation: e.target.value })}
          />
        </label>
      </div>
      {guide && !t.id && (
        <details className="sizer">
          <summary>View playbook · {guide.name}</summary>
          <p>{guide.invalid}</p>
          <p>{guide.exitPlan}</p>
          {guide.link && (
            <a target="_blank" rel="noreferrer" href={guide.link}>
              Example chart
            </a>
          )}
          {guide.image && (
            <img
              className="proof8"
              src={"/api?image=" + guide.image}
              alt="Playbook setup"
            />
          )}
        </details>
      )}
      {t.plan && <p className="notice">{t.plan}</p>}
      <details open={!!rules.length} className="sizer">
        <summary>
          Personal checklist ·{" "}
          {rules.length
            ? Math.round((ticks.length / rules.length) * 100) + "% followed"
            : "Add rules"}
        </summary>
        <label>
          One rule per line
          <textarea
            value={t.rawRules ?? rules.join("\n")}
            onChange={(e) =>
              set({
                ...t,
                rawRules: e.target.value,
                rulesList: e.target.value
                  .split("\n")
                  .map((x) => x.trim())
                  .filter(Boolean),
                ticks: [],
              })
            }
          />
        </label>
        {rules.map((x, i) => (
          <label className="check" key={i}>
            <input
              type="checkbox"
              checked={ticks.includes(i)}
              onChange={(e) =>
                set({
                  ...t,
                  ticks: e.target.checked
                    ? [...ticks, i]
                    : ticks.filter((v) => v !== i),
                })
              }
            />
            {x}
          </label>
        ))}
      </details>
    </>
  );
}
export function Library({ strategies, save, close }: any) {
  const [chooser, choose] = useState(0);
  const [item, S] = useState<Trade>({}),
    [err, E] = useState(""),
    [busy, B] = useState(false);
  return (
    <>
      <p>
        Define a setup, save a reference chart and reuse your checklist in Log
        trade.
      </p>
      <div className="subnav">
        <button
          onClick={() => {
            choose(chooser + 1);
            S({});
          }}
        >
          + New
        </button>
        {strategies.map((x: Trade) => (
          <button
            key={x.name}
            className={x.name === item.name ? "active" : ""}
            onClick={() => {
              choose(chooser + 1);
              S(x);
            }}
          >
            {x.name}
          </button>
        ))}
      </div>
      <form
        key={chooser}
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget),
            name = item.name?.trim();
          if (
            !name ||
            name === "__new" ||
            strategies.some(
              (x: Trade) =>
                x.id &&
                x.name.toLowerCase() === name.toLowerCase() &&
                x.id !== item.id,
            )
          )
            return E("Choose a unique strategy name.");
          fd.set(
            "trade",
            JSON.stringify({
              ...item,
              name,
              kind: "strategy",
              rulesList: (item.rawRules ?? (item.rulesList || []).join("\n"))
                .split("\n")
                .map((x: string) => x.trim())
                .filter(Boolean),
            }),
          );
          B(true);
          try {
            await save(fd, false);
            close();
          } catch (e: any) {
            E(e.message);
          } finally {
            B(false);
          }
        }}
      >
        <div className="grid">
          {[
            ["name", "Strategy name"],
            ["setup", "Setup"],
            ["reason", "Entry trigger"],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                required={k === "name"}
                value={item[k] || ""}
                maxLength={70}
                onChange={(e) => S({ ...item, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {[
          ["plan", "Strategy notes"],
          ["invalid", "Invalidation and stop rules"],
          ["exitPlan", "Exit and profit-taking rules"],
          ["rawRules", "Checklist · one rule per line"],
        ].map(([k, l]) => (
          <label key={k}>
            {l}
            <textarea
              rows={4}
              value={
                item[k] ??
                (k === "rawRules" ? item.rulesList?.join("\n") : "") ??
                ""
              }
              onChange={(e) => S({ ...item, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Example chart link
          <input
            type="url"
            placeholder="https://…"
            value={item.link || ""}
            onChange={(e) => S({ ...item, link: e.target.value })}
          />
        </label>
        {item.link && /^https?:\/\//i.test(item.link) && (
          <a target="_blank" rel="noreferrer" href={item.link}>
            View example chart
          </a>
        )}
        <label>
          Example screenshot · up to 8 MB
          <input
            name="file"
            type="file"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
        {item.image && (
          <>
            <a
              href={"/api?image=" + item.image}
              target="_blank"
              rel="noreferrer"
            >
              <img
                className="proof8"
                alt="Strategy example"
                src={"/api?image=" + item.image}
              />
            </a>
            <button type="button" onClick={() => S({ ...item, image: "" })}>
              Remove example
            </button>
          </>
        )}
        {err && <p role="alert">{err}</p>}
        <footer>
          <button disabled={busy} className="primary">
            Save strategy
          </button>
        </footer>
      </form>
    </>
  );
}
export function Insights({ done,open }: { done: Trade[],open:(t:Trade)=>void }) {
  const [day,pick]=useState("");
  const selected=day?done.filter(t=>t.date===day):[];
  const summary=review(selected);
  const cash = done.filter((x) => x.net != null && x.net !== ""),
    sum = (a: Trade[]) => a.reduce((n, x) => n + Number(x.net), 0);
  const [month, M] = useState(
    done.at(-1)?.date.slice(0, 7) || date().slice(0, 7),
  );
  const start = new Date(month + "-01T12:00"),
    days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const [group, G] = useState("Strategy");
  const groups: Record<string, (x: Trade) => string> = {
    "News event": (x) => x.news,
    Strategy: (x) => x.strategy,
    Weekday: (x) =>
      new Date((x.entryDate||x.date) + "T12:00").toLocaleDateString("en-US", {
        weekday: "long",
      }),
    "Entry hour": (x) => x.time?.slice(0, 2) && x.time.slice(0, 2) + ":00",
    "Setup × session": (x) => [x.setup, x.session].filter(Boolean).join(" · "),
    "SMT pair": (x) => x.pair,
    Mistake: (x) => x.mistake,
    "Emotion before": (x) => x.before,
    "Emotion after": (x) => x.after,
    Month: (x) => x.date.slice(0, 7),
  };
  const breakdown = (key: string) => {
    const map = new Map<string, Trade[]>();
    for (const t of cash) {
      const k = groups[key](t);
      if (!k || k === "None" || k === "Unspecified") continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(t);
    }
    return [...map]
      .map(([name, rows]) => ({
        name,
        n: rows.length,
        net: sum(rows),
        avg: sum(rows) / rows.length,
        rate: stats(rows).rate,
      }))
      .sort((a, b) =>
        key === "Month"
          ? b.name.localeCompare(a.name)
          : key === "Mistake"
            ? a.net - b.net
            : b.avg - a.avg,
      );
  };
  let eq = 0,
    high = 0,
    dd = 0,
    w = 0,
    l = 0,
    bw = 0,
    bl = 0;
  for (const x of done) {
    if (x.net !== "" && x.net != null) {
      eq += +x.net;
      high = Math.max(eq, high);
      dd = Math.max(dd, high - eq);
    }
    w = x.result === "Win" ? w + 1 : 0;
    l = x.result === "Loss" ? l + 1 : 0;
    bw = Math.max(bw, w);
    bl = Math.max(bl, l);
  }
  const scored = done.filter((x) => x.rulesList?.length),
    violations = cash.filter(
      (x) =>
        x.violation?.trim() || x.rulesList?.length > (x.ticks?.length || 0),
    );
  const daily = cash.filter((x) => x.date.startsWith(month)),
    table = breakdown(group);
  return (
    <>
      <div className="metrics">
        {[
          ["Max closed drawdown", cash.length ? money(dd) : "—"],
          ["Expectancy / trade", cash.length ? money(eq / cash.length) : "—"],
          ["Best win / loss streak", bw + "W · " + bl + "L"],
          [
            "Checklist discipline",
            scored.length
              ? Math.round(review(scored).discipline || 0) + "%"
              : "—",
          ],
        ].map(([k, v]) => (
          <section key={k}>
            <small>{k}</small>
            <h2>{v}</h2>
          </section>
        ))}
      </div>
      <div className="split research">
        <section>
          <div className="between">
            <h2>P&L calendar</h2>
            <input
              type="month"
              aria-label="Calendar month"
              value={month}
              onChange={(e) => {if(e.target.value){pick("");M(e.target.value)}}}
            />
          </div>
          <p>
            {money(sum(daily))} · {daily.length} priced trades
          </p>
          <div className="cal">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const key=month+"-"+String(i+1).padStart(2,"0");
              const trades = done.filter(t=>t.date===key),priced=trades.filter(t=>t.net!=null&&t.net!==""),net=sum(priced);
              const choose=()=>pick(day===key?"":key);
              return (
                <div
                  key={i}
                   role="button" tabIndex={0} aria-pressed={day===key}
                   aria-label={key+" · "+trades.length+" trades"} onClick={choose}
                   onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose()}}}
                  title={trades.length + " trades · " + (priced.length?money(net):"—")}
                  style={{
                    gridColumn:
                      i === 0 ? ((start.getDay() + 6) % 7) + 1 : undefined,
                  }}
                  className={net > 0 ? "pos" : net < 0 ? "neg" : ""}
                >
                  {i + 1} {trades.length>0&&<small>· {trades.length} {trades.length===1?"trade":"trades"}</small>}
                  <b>{priced.length ? money(net) : trades.length?"—":""}</b>
                </div>
              );
            })}
          </div>
          {day&&<div><p>{day} · {summary.count} trades · {summary.cash} priced · {stats(selected).w}W / {stats(selected).l}L · {summary.discipline==null?"—":summary.discipline.toFixed(0)+"%"} discipline</p>
          {selected.map(t=><button key={t.id} onClick={()=>open(t)}>{t.symbol} · {t.result} · {t.net!=null&&t.net!==""?money(+t.net):"—"} {t.news||""}</button>)}</div>}
        </section>
        <section>
          <div className="between">
            <h2>Performance</h2>
            <select value={group} onChange={(e) => G(e.target.value)}>
              {Object.keys(groups).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <p>
            {cash.length} of {done.length} closed trades have USD results.
            Groups use the dates and hours recorded.
          </p>
          {table.length ? (
            <div className="scroll5">
              <table>
                <thead>
                  <tr>
                    {["Group", "Trades", "Win", "Net", "Avg."].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.map((x) => (
                    <tr key={x.name}>
                      <td>{x.name}</td>
                      <td>{x.n}</td>
                      <td>{x.rate.toFixed(0)}%</td>
                      <td>{money(x.net)}</td>
                      <td>{money(x.avg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No priced trades in this group.</p>
          )}
        </section>
      </div>
      <section className="insights">
        <h2>Trading insights</h2>
        <Recovery done={done}/>
        <p>
          Excluding {violations.length} priced trades with a violation or missed
          checklist item would leave {money(eq - sum(violations))} versus{" "}
          {money(eq)} recorded. This is a historical comparison.
        </p>
        <div className="facts">
          {[
            "Strategy",
            "Weekday",
            "Entry hour",
            "Setup × session",
            "SMT pair",
            "Mistake",
          ].map((k) => {
            const v = breakdown(k).find((x) => x.n >= 3);
            return (
              <div key={k}>
                <small>
                  {k === "Mistake"
                    ? "Lowest net by mistake"
                    : "Top average · " + k}
                </small>
                <b>
                  {v
                    ? v.name +
                      " · " +
                      money(k === "Mistake" ? v.net : v.avg) +
                      " (" +
                      v.n +
                      ")"
                    : "Needs 3 trades per group"}
                </b>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
export function RiskCard({ x, trades, paid }: any) {
  const r = check(x),
    allow = (x.loss * x.capital) / 100,
    room = Math.min(r.remaining ?? Infinity, r.dayLeft ?? Infinity);
  const loss = trades.filter(
    (t: Trade) => t.stage === x.stage && t.account === x.id && +t.net < 0,
  );
  const avg = loss.length
    ? -loss.reduce((n: number, t: Trade) => n + Number(t.net), 0) / loss.length
    : 0;
  const last = paid
    .map((p: Trade) => p.date)
    .sort()
    .at(-1);
  const totals = new Map<string, number>();
  for (const t of trades)
    totals.set(t.date, (totals.get(t.date) || 0) + Number(t.net || 0));
  const base = [...totals.values()].reduce((s, v) => s + v, 0),
    share = base > 0 ? (Math.max(...totals.values()) * 100) / base : null;
  const anchor = last || x.rewardStart;
  const due = anchor ? new Date(anchor + "T12:00") : null;
  if (due) {
    if (x.cycle === "Monthly") {
      const d = due.getDate();
      due.setDate(1);
      due.setMonth(due.getMonth() + 1);
      due.setDate(
        Math.min(
          d,
          new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate(),
        ),
      );
    } else
      due.setDate(
        due.getDate() +
          ({ Daily: 1, Weekly: 7, Biweekly: 14 } as any)[x.cycle] ||
          due.getDate(),
      );
  }
  const next =
    (x.nextPay && (!last || x.nextPay > last) ? x.nextPay : null) ||
    (due && ["Monthly", "Daily", "Weekly", "Biweekly"].includes(x.cycle)
      ? date(due)
      : null);
  const days = next
    ? Math.round((Date.parse(next) - Date.parse(date())) / 86400000)
    : 0;
  return (
    <div className="risk5">
      <b className={room <= allow * 0.25 ? "red" : "green"}>
        {room <= 0
          ? "Limit reached"
          : room <= allow * 0.25
            ? "Low drawdown room"
            : r.flag === "Update required"
              ? "Update loss levels"
              : "Risk review"}
      </b>
      <div className="facts">
        <div>
          <small>Loss room at average loss</small>
          <b>
            {avg && Number.isFinite(room)
              ? (Math.max(0, room) / avg).toFixed(1) + "×"
              : "—"}
          </b>
        </div>
        <div>
          <small>Best day share</small>
          <b>
            {r.ratio != null
              ? r.ratio.toFixed(1) + "%"
              : share != null
                ? share.toFixed(1) + "% logged"
                : x.consistency > 0
                  ? "Update best day"
                  : "No cap"}
            {+x.consistency > 0 ? " / " + x.consistency + "%" : ""}
          </b>
        </div>
        <div>
          <small>Payout review</small>
          <b>
            {!r.funded
              ? "After funding"
              : x.status !== "Active"
                ? "Inactive"
                : next
                  ? days > 0
                    ? days + " days · " + next
                    : "Check eligibility · " + next
                  : x.cycle === "On demand"
                    ? "On demand"
                    : "Set review date"}
          </b>
        </div>
      </div>
      <small>
        Based on recorded limits and closed losses. Confirm milestones with the
        firm.
      </small>
    </div>
  );
}
