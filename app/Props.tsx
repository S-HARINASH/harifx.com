"use client";
import News from "./News";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { RiskCard } from "./ReviewTools";
import { useState } from "react";
import {
  Plus,
  Landmark,
  Wallet,
  Medal,
  Layers,
  ShieldCheck,
  BookOpen,
  Paperclip,
} from "lucide-react";
import { check, cents, dailyMetrics } from "./logic";
import { advance, create, plans, findPlans, fundedTerms } from "./plans";
import { date, type Trade } from "./model";
import { Scan } from "./Scan";
const money = (n: any) =>
  n == null
    ? "—"
    : Number(n).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });
const firms = [...new Set(plans.map((p) => p.firm))];
const name = (a: Trade) => a.custom || a.firm;
export function accountName(a: Trade) {
  return name(a) + " · " + (a.alias || a.plan);
}
function choice(label: string, options: string[], value: string, set: any) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  );
}
function Report({ a }: any) {
  const r = check(a);
  return (
    <div className="report">
      <div className="between">
        <b className={/reached|Failed/.test(r.flag) ? "red" : "green"}>
          {r.flag}
        </b>
        <small>As of {a.checked}</small>
      </div>
      <div className="between">
        <span>Stage P&amp;L</span>
        <b>
          {a.balance==null||a.balance===""?"—":money(r.profit)}
          {!r.funded && " / " + money(r.target)}
        </b>
      </div>
      {!r.funded && (
        <div className="track">
          <div
            style={{
              width:
                Math.min(100, Math.max(0, (r.profit / (r.target || 1)) * 100)) +
                "%",
            }}
          />
        </div>
      )}
      <div className="between">
        <span>
          Max loss · {a.mode} ({+Number(a.loss).toFixed(4)}%)
        </span>
        <b>{money((a.capital * a.loss) / 100)}</b>
      </div>
      <div className="between">
        <span>Loss floor</span>
        <b>{r.max == null ? "Enter firm floor" : money(r.max)}</b>
      </div>
      <div className="between">
        <span>Remaining loss room</span>
        <b>{money(r.remaining)}</b>
      </div>
      <div className="between">
        <span>Daily room</span>
        <b>{+a.daily ? money(r.dayLeft) : "No limit"}</b>
      </div>
      {r.guard && (
        <div className="between">
          <span>{a.hardFloating ? "Floating loss limit" : "Goat Guard"} · {r.guard.pct}% ({money(r.guard.limit)})</span>
          <b>{r.guard.hits} / {r.guard.breachAt} hits{r.guard.split != null && " · " + r.guard.split + "% split"}</b>
        </div>
      )}
      {a.ftmoBasis && (
        <div className="between">
          <span>{r.legacy ? "Positive days" : "Total closed profit"}</span>
          <b>{money(r.basis ?? 0)}</b>
        </div>
      )}
      {(!r.funded || +a.min > 0) && (
        <div className="between">
          <span>{a.dayType} days{r.funded ? " for payout" : ""}</span>
          <b>
            {r.days} / {a.min}
          </b>
        </div>
      )}
      {+a.consistency > 0 && (
        <div className="between">
          <span>Best day share</span>
          <b>
            {r.ratio == null ? "—" : r.ratio.toFixed(2) + "%"} / {a.consistency}
            %
          </b>
        </div>
      )}
    </div>
  );
}
export default function Props({
  visitor,
  removed=[],
  accounts,
  payouts,
  trades,
  save,
  Modal,
  certificates,
  proofs,
  log,
}: any) {
  const [view, V] = useState("Accounts"),
    [phase, H] = useState<any>(null);
  const [a, A] = useState<Trade | null>(null),
    [busy, B] = useState(false),
    [scan, S] = useState(false),
    [error, E] = useState(""),
    [filter, F] = useState("All firms"),
    [sel, Q] = useState("All accounts"),
    [lib, L] = useState(false),
    [market, setMarket] = useState("All markets"),
    [query, search] = useState(""),
    [del, D] = useState(false);
  const matched = lib ? findPlans(market, query) : [];
  const list: Trade[] = accounts.filter(
    (x: Trade) => filter === "All firms" || name(x) === filter,
  );
  const visible = list.filter((x) => sel === "All accounts" || x.id === sel);
  const paid: Trade[] = payouts.filter((x: Trade) =>
    visible.some((v) => v.id === x.account),
  );
  const docs: Trade[] = [
    ...certificates,
    ...paid.filter((p) => p.image),
  ].filter((p) => visible.some((x) => x.id === p.account));
  const expense = (x: Trade) => Number(x.fees || 0) + Number(x.extraCost || 0);
  const spent = visible.reduce((n, x) => n + expense(x), 0),
    earned = paid.reduce((n, x) => n + Number(x.amount), 0);
  const roi = (n: number, c: number) =>
    c > 0 ? (((n - c) / c) * 100).toFixed(1) + "%" : "—";
  const acct = (id: string) => accounts.find((x: Trade) => x.id === id);
  const open = (v: any) => {
    if (visitor) return;
    E("");
    D(false);
    S(false);
    A(v);
  };
  async function moveAccount(record:Trade,action:"restore"|"remove"){
    if(visitor||busy||scan)return
    E("");B(true)
    const fd=new FormData()
    fd.set("accountAction",action)
    fd.set("trade",JSON.stringify({id:record.id,kind:"account",revision:record.revision}))
    try{
      await save(fd,false)
      F("All firms");Q("All accounts");H(null);open(null)
    }catch(err:any){E(err.message||"Account change failed. Try again.")}
    finally{B(false)}
  }
  const update = (v: Trade) => A(old => {
    if (!old) return null;
    const next = { ...old, ...v };
    if (next.goatRules && ("date" in v || "hardFloating" in v)) {
      next.fundMin = next.date >= "2026-07-25" ? 4 : 3;
      if (next.stage === "Funded") next.min = next.fundMin;
      if ("hardFloating" in v) next.guardHits = "";
    }
    if ((next.qualifyPct || next.ftmoBasis) && ("capital" in v || "cycleFrom" in v || "stage" in v)) {
      Object.assign(next, dailyMetrics(next, next.id ? trades.filter((t: Trade) =>
        t.account === next.id && t.stage === next.stage) : []));
    }
    return next;
  });
  const put = (k: string, v: any) =>
    update({
      [k]: v,
      ...(k === "balance" && +a!.balance === +a!.equity ? { equity: v } : {}),
      ...(["amount", "date", "qr", "image"].includes(k)
        ? { manual: false }
        : {}),
      ...(k === "capital" &&
      !a?.id &&
      a?.balance == a?.capital &&
      a?.equity == a?.capital
        ? { balance: v, equity: v }
        : {}),
      ...([
        "date", "mergeDate", "hardFloating", "fundConsistency",
        "mode",
        "daily",
        "loss",
        "consistency",
        "dayType",
        "min",
        "capital",
        "option",
      ].includes(k)
        ? { verified: false }
        : {}),
    });
  function field(k: string, label: string, type = "number", required = false) {
    return (
      <label>
        {label}
        {type === "area" ? (
          <textarea
            rows={3}
            value={a![k] || ""}
            onChange={(e) => put(k, e.target.value)}
          />
        ) : (
          <input
            type={type}
            required={required}
            step={type === "number" ? "any" : undefined}
            min={
              type === "number" &&
              !["balance", "equity", "floor", "dayFloor", "closedTotal"].includes(k)
                ? 0
                : undefined
            }
            value={a![k] ?? ""}
            onChange={(e) => put(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  function tick(k: string, l: string) {
    return (
      <label className="check">
        <input
          type="checkbox"
          checked={!!a![k]}
          onChange={(e) => put(k, e.target.checked)}
        />
        {l}
      </label>
    );
  }
  function select(k: string, l: string, options: string[]) {
    return choice(l, options, a![k], (v: string) => put(k, v));
  }
  const linked =
    a && a.id
      ? trades.filter((t: Trade) => t.account === a.id && t.stage === a.stage)
      : [];
  const done = linked.filter((t: Trade) => t.result !== "Open");
  const net = done.reduce((n: number, t: Trade) => n + Number(t.net), 0);
  function payout(x: Trade) {
    open({ kind: "payout", date: date(), account: x.id, stage: x.stage });
  }
  function apply(v: Trade) {
    if (a!.kind === "account" && v.date) {
      v.checked = v.date;
      delete v.date;
    }
    if (a!.kind === "account") v.flat = false;
    if (
      a!.kind === "account" &&
      v.balance &&
      !v.equity &&
      +a!.balance === +a!.equity
    )
      v.equity = v.balance;
    if (a!.kind !== "account") v.manual = false;
    update(v);
  }
  return (
    <>
      <div className="heading between">
        <h1>Prop firms</h1>
        <div className="row">
          <button onClick={() => L(!lib)}>
            <BookOpen />
            {lib ? "Portfolio" : "Rule library"}
          </button>
          <button
            hidden={visitor}
            className="primary"
            onClick={() => open(create())}
          >
            <Plus />
            Add account
          </button>
        </div>
      </div>
      {lib ? (
        <section>
          <div className="between rules9">
            <div>
              <h2>Rule library</h2>
              <small>{matched.length} {matched.length === 1 ? "program" : "programs"}</small>
            </div>
            <select className="quick" aria-label="Program market" value={market} onChange={e => setMarket(e.target.value)}>
              {["All markets", "Forex & CFDs", "Futures", "Custom"].map(m => <option key={m}>{m}</option>)}
            </select>
            <input
              type="search"
              aria-label="Search firm or plan"
              placeholder="Search firm or plan"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <p>
            December 2026 templates · Open a plan for details. Check the
            issuer’s terms for your purchase date. Existing accounts keep their
            saved rules.
          </p>
          {!matched.length && (
            <p>
              No matching plan.{" "}
              <button onClick={() => {search(""); setMarket("All markets")}}>Clear filters</button>
            </p>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Firm",
                    "Program",
                    "Targets",
                    "Max loss",
                    "Daily",
                    "Min. days",
                    "Rules",
                    "",
                  ].map((l) => (
                    <th key={l}>{l}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matched.map((p) => (
                    <tr key={p.firm + p.plan}>
                      <td>{p.firm}</td>
                      <td>
                        <details className="detail9">
                          <summary>{p.plan}</summary>
                          <p>{p.note}</p>
                        </details>
                      </td>
                      <td>
                        {p.targets.map((n: number) => n + "%").join(" / ") ||
                          "Direct"}
                      </td>
                      <td>
                        {+p.loss.toFixed(3)}% · {p.mode}
                      </td>
                      <td>{p.daily ? p.daily + "%" : "—"}</td>
                      <td>
                        {p.min} {p.dayType.toLowerCase()}
                      </td>
                      <td>
                        {p.url && (
                          <a href={p.url} target="_blank" rel="noreferrer">
                            Source
                          </a>
                        )}
                      </td>
                      <td>
                        <button
                          hidden={visitor}
                          onClick={() => open(create(p))}
                        >
                          Use plan
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <>
          <div className="row accountfilter">
            {choice(
              "Firm",
              ["All firms", ...new Set<string>(accounts.map(name))],
              filter,
              (v: string) => {
                F(v);
                Q("All accounts");
              },
            )}
            <label>
              Account
              <select value={sel} onChange={(e) => Q(e.target.value)}>
                <option>All accounts</option>
                {list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {accountName(x)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="metrics">
            {[
              ["Accounts", visible.length, Landmark],
              [
                "Funded",
                visible.filter(
                  (x) => x.stage === "Funded" && x.status === "Active",
                ).length,
                Layers,
              ],
              ["Payouts", paid.length, Medal],
              [
                "Received",
                money(paid.reduce((n, x) => n + Number(x.amount), 0)),
                Wallet,
              ],
            ].map(([k, v, Icon]: any) => (
              <section key={k}>
                <div className="row">
                  <Icon />
                  {k}
                </div>
                <div className="number">{v}</div>
              </section>
            ))}
          </div>
          <div className="subnav">
            {[
              "Accounts",
              "Dashboard",
              "News",
              "Costs & ROI",
              "Payouts",
              "Certificates",
            ].map((k) => (
              <button
                key={k}
                className={view === k ? "active" : ""}
                onClick={() => V(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {view==="Accounts"&&!visitor&&removed.length>0&&<details className="detail9 bin14">
            <summary>Deleted accounts ({removed.length})</summary>
            <p>Restoring an account brings back its phases, trades, payouts and proof.</p>
            {removed.map((x:Trade)=><div className="between item" key={x.id}>
              <div><b>{accountName(x)}</b><small>{x.stage} · {money(x.capital)} · Deleted {new Date(x.removedAt).toLocaleDateString()}</small></div>
              <button disabled={busy} onClick={()=>moveAccount(x,"restore")}>Restore account</button>
            </div>)}
            {!a&&error&&<strong role="alert">{error}</strong>}
          </details>}
          {view==="News"&&<News/>}
          {view === "Accounts" &&
            (!visible.length ? (
              <section className="empty">
                <ShieldCheck />
                <h2>Track your first account</h2>
                <p>
                  Choose a program, match the purchased rules and add your
                  latest balance.
                </p>
                <button
                  hidden={visitor}
                  className="primary"
                  onClick={() => L(true)}
                >
                  Browse programs
                </button>
              </section>
            ) : (
              <>
                <div className="accounts">
                  {visible.map((x) => {
                    const pp = paid.filter((y) => y.account === x.id);
                    const positions = trades.filter(
                      (t: Trade) =>
                        t.account === x.id &&
                        t.stage === x.stage &&
                        t.result !== "Open",
                    );
                    const tradeSum = positions.reduce(
                      (n: number, t: Trade) => n + Number(t.net),
                      0,
                    );
                    return (
                      <section key={x.id}>
                        <div className="between">
                          <h2>{name(x)}</h2>
                          <div className="phases">
                            {[
                              ...x.targets.map(
                                (_: number, i: number) => "Phase " + (i + 1),
                              ),
                              "Funded",
                            ].map((stage: string) => {
                              const archive = x.history.find(
                                (y: Trade) => y.stage === stage,
                              );
                              const current = x.stage === stage;
                              const positions = trades.filter(
                                (t: Trade) =>
                                  t.account === x.id && t.stage === stage,
                              );
                              return (
                                <button
                                  key={stage}
                                  className={
                                    current && x.status === "Failed"
                                      ? "failed"
                                      : archive ||
                                          (current &&
                                            stage === "Funded" &&
                                            x.status === "Active")
                                        ? "passed"
                                        : current
                                          ? "now"
                                          : ""
                                  }
                                  onClick={() =>
                                    H({ x, stage, archive, current, positions })
                                  }
                                >
                                  {stage}
                                  {archive
                                    ? " ✓"
                                    : current && x.status === "Failed"
                                      ? " ×"
                                      : ""}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <p>
                          {x.alias} · {x.plan} · {money(x.capital)}
                        </p>
                        <strong>{money(x.balance)} balance</strong>
                        <Report a={x} />
                        <RiskCard x={x} paid={pp} trades={positions} />
                        {!!positions.length && (
                          <p>
                            {positions.length} linked closed trades ·{" "}
                            {money(tradeSum)} net
                          </p>
                        )}
                        <p>
                          Tracked status · {x.status}
                          <br />
                          {x.history.map((h: any) => h.stage + " completed · ")}
                          {pp.length} payouts ·{" "}
                          {money(pp.reduce((n, t) => n + Number(t.amount), 0))}
                        </p>
                        <div className="row">
                          <button hidden={visitor} onClick={() => open(x)}>
                            Manage
                          </button>
                          <button
                            hidden={visitor}
                            className="primary"
                            disabled={x.status !== "Active"}
                            onClick={() => log(x)}
                          >
                            Log trade
                          </button>
                          <button hidden={visitor} onClick={() => payout(x)}>
                            <Plus />
                            Payout
                          </button>
                        </div>
                      </section>
                    );
                  })}
                </div>
                <p className="notice">
                  Estimates use your last snapshot in USD. They cannot detect
                  earlier intraday breaches, open risk between updates or
                  prohibited activity. Only the firm can confirm a pass or
                  payout. Select a phase to view its trades and proof.
                </p>
              </>
            ))}
          {view === "Dashboard" && <FirmMonth paid={paid} visible={visible} />}
          {view === "Dashboard" && (
            <Earnings
              paid={paid}
              visible={visible}
              earned={earned}
              spent={spent}
              roi={roi}
            />
          )}
          {view === "Costs & ROI" && (
            <section>
              <h2>Costs & ROI</h2>
              <p>
                Based on recorded net payments and fees in USD. Account profits
                and unclaimed rewards are excluded.
              </p>
              <div className="returns">
                {[
                  ["Total spent", money(spent)],
                  ["Received", money(earned)],
                  ["Net earnings", money(earned - spent)],
                  ["ROI", roi(earned, spent)],
                ].map(([title, value]) => (
                  <div key={title}>
                    <small>{title}</small>
                    <h2>{value}</h2>
                  </div>
                ))}
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Account",
                        "Purchase fee",
                        "Other costs",
                        "Payouts",
                        "Net earned",
                        "ROI",
                        "",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((x) => {
                      const cash = paid
                        .filter((y) => y.account === x.id)
                        .reduce((n, y) => n + Number(y.amount), 0);
                      return (
                        <tr key={x.id}>
                          <td>{accountName(x)}</td>
                          <td>{money(x.fees || 0)}</td>
                          <td>{money(x.extraCost || 0)}</td>
                          <td>{money(cash)}</td>
                          <td>{money(cash - expense(x))}</td>
                          <td>{roi(cash, expense(x))}</td>
                          <td>
                            <button hidden={visitor} onClick={() => open(x)}>
                              Edit costs
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {["Payouts", "Certificates"].includes(view) && (
            <section>
              <div className="between">
                <h2>{view}</h2>
                {!!visible.length && (
                  <button
                    hidden={visitor}
                    onClick={() =>
                      view === "Payouts"
                        ? payout(visible[0])
                        : open({
                            kind: "certificate",
                            account: visible[0].id,
                            date: date(),
                          })
                    }
                  >
                    <Plus />
                    {view === "Payouts" ? "Add payout" : "Add certificate"}
                  </button>
                )}
              </div>
              <Records
                key={view + filter + sel}
                rows={view === "Payouts" ? paid : docs}
                gallery={view === "Certificates"}
                open={open}
                visitor={visitor}
                acct={acct}
                Modal={Modal}
              />
            </section>
          )}
          {phase && (
            <Modal
              title={accountName(phase.x) + " · " + phase.stage}
              close={() => H(null)}
            >
              <div className="phasebody">
                {!phase.current && !phase.archive ? (
                  <p>No saved snapshot for this phase.</p>
                ) : (
                  <Phase
                    part={phase.archive || phase.x}
                    current={phase.current}
                    positions={phase.positions}
                  />
                )}
                <div className="between">
                  <h3>Proof</h3>
                  {(phase.current || phase.archive) && (
                    <button
                      hidden={visitor}
                      onClick={() => {
                        open({
                          kind: "proof",
                          date: date(),
                          account: phase.x.id,
                          stage: phase.stage,
                        });
                        H(null);
                      }}
                    >
                      Add proof
                    </button>
                  )}
                </div>
                {proofs
                  .filter(
                    (d: Trade) =>
                      d.account === phase.x.id && d.stage === phase.stage,
                  )
                  .map((d: Trade) => (
                    <div className="between item" key={d.id}>
                      <a target="_blank" href={"/api?image=" + d.image}>
                        {d.date} · {d.note || "View proof"}
                      </a>
                      <button
                        hidden={visitor}
                        onClick={() => {
                          H(null);
                          open(d);
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                <div className="gallery">
                  {[
                    ...((phase.archive || (phase.current && phase.x))?.proofs ||
                      []),
                    phase.archive || (phase.current && phase.x),
                  ]
                    .filter((x) => x?.image)
                    .map((x, i) => (
                      <a key={i} href={"/api?image=" + x.image} target="_blank">
                        <img
                          src={"/api?image=" + x.image}
                          alt="Account snapshot"
                        />
                        Snapshot · {x.checked || x.date}
                      </a>
                    ))}
                </div>
                {!phase.positions.length && (
                  <p>No linked trades for this phase.</p>
                )}
                {phase.positions.map((t: Trade) => (
                  <div className="item" key={t.id}>
                    <div className="between">
                      <b>
                        {t.symbol} · {t.direction} {t.lots}
                      </b>
                      <strong className={t.net < 0 ? "red" : "green"}>
                        {t.result === "Open" ? "Open" : money(t.net)}
                      </strong>
                    </div>
                    <small>
                      {t.date} {t.time} · {t.result}{" "}
                      {t.ticket && " · #" + t.ticket}
                    </small>
                    <div className="facts">
                      {[
                        ["Entry", t.entry],
                        ["Exit", t.exit],
                        ["Stop loss", t.sl],
                        ["Take profit", t.tp],
                        ["Commission", money(t.commission)],
                        ["Swap", money(t.swap || 0)],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <small>{k}</small>
                          <b>{v || "—"}</b>
                        </div>
                      ))}
                    </div>
                    {t.why && <p>{t.why}</p>}
                    {t.image && (
                      <a target="_blank" href={"/api?image=" + t.image}>
                        <Paperclip /> Trade screenshot{" "}
                      </a>
                    )}
                    {t.link && (
                      <a href={t.link} target="_blank" rel="noreferrer">
                        Chart link
                      </a>
                    )}
                    {t.exitShot?.image&&<a target="_blank" rel="noreferrer" href={"/api?image="+t.exitShot.image}>Closing chart</a>}
                    {!t.image && !t.link && !t.exitShot?.image && <small>Proof missing</small>}
                  </div>
                ))}
                {phase.current && phase.x.status === "Active" && (
                  <button
                    hidden={visitor}
                    className="primary"
                    onClick={() => {
                      H(null);
                      log(phase.x);
                    }}
                  >
                    Log trade
                  </button>
                )}
              </div>
            </Modal>
          )}
        </>
      )}
      {a&&del&&a.kind==="account" ? (
        <Modal key="delete-account" title="Delete account?" close={()=>{if(!busy){D(false);E("")}}}>
          <div className="bin14">
            <h3>{accountName(a)}</h3>
            <p>{a.stage} · {money(a.capital)} · {a.plan}</p>
            <div className="report">{[[trades,"Trades"],[payouts,"Payouts"],[certificates,"Certificates"],[proofs,"Phase proofs"]].map(([items,title])=>
              <div key={title} className="between"><span>{title}</span><b>{items.filter((x:Trade)=>x.account===a.id).length}</b></div>)}</div>
            <p>This removes the account and its linked records from Harifx reports and visitor views. Restore them under Prop firms → Accounts → Deleted accounts.</p>
            <small>Your actual trading account at the firm stays open. Unsaved edits will be discarded.</small>
            {error&&<strong role="alert">{error}</strong>}
          </div>
          <footer><button disabled={busy} onClick={()=>{D(false);E("")}}>Keep account</button>
            <button className="danger" disabled={busy} onClick={()=>moveAccount(a,"remove")}>{busy?"Deleting…":"Delete account"}</button></footer>
        </Modal>
      ) : a && (
        <Modal
          title={(a.id ? "Manage " : "Add ") + a.kind}
          close={() => !busy && !scan && open(null)}
        >
          <form
            key={a.id || a.plan || "pay"}
            onChange={() => E("")}
            onSubmit={async (e) => {
              e.preventDefault();
              E("");
              if (
                !del &&
                a.kind === "account" &&
                (!(a.capital > 0) ||
                  !(a.loss > 0) ||
                  a.loss > 100 ||
                  a.daily > 100 ||
                  a.consistency > 100 ||
                  a.fundConsistency > 100 ||
                  (a.qualifyPct && a.good !== "" && !Number.isInteger(+a.good)) ||
                  (a.ftmoBasis && a.mergeDate && a.mergeDate < a.date) ||
                  a.split > 100 ||
                  a.targets.some((x: any) => !(x > 0)))
              )
                return E(
                  "Check the starting size, targets and loss limits. Use percentages from your contract.",
                );
              if (a.kind === "account" && check(a).guard?.breached && a.status !== "Failed" &&
                !window.confirm("These confirmed floating loss hits mark the account failed. Save this result?")) return;
              if (!del && scan) return;
              if (!del && a.kind === "payout" && !(a.amount > 0))
                return E("Enter the amount received.");
              const fd = new FormData(e.currentTarget);
              if (error.startsWith("Possible duplicate."))
                fd.set("confirmedDuplicate", "yes");
              if (
                !del &&
                ["certificate", "proof"].includes(a.kind) &&
                !a.image &&
                !(fd.get("file") as File)?.size
              )
                return E("Attach an image.");
              if (!del && a.kind === "account" && a.balance < 0)
                return E(
                  "Enter the current balance or use Stage P&L for a loss.",
                );
              if (!del && a.kind==="account" && a.stage!=="Funded" && !a.hold && (a.status==="Passed" || check(a).flag==="Targets met")) {
                if(window.confirm("Has your firm confirmed this pass? OK archives this phase and resets its balance. Cancel keeps the phase active.")) fd.set("confirmedPass","1");
                else if(a.status==="Passed")return E("Choose Active to keep the current phase.");
              }
              fd.set(
                "trade",
                JSON.stringify({
                  ...a,
                  manual:
                    (fd.get("file") as File)?.size && a.image
                      ? false
                      : a.manual,
                }),
              );
              if (del) fd.set("delete", "1");
              B(true);
              try {
                await save(fd, del);
                F("All firms");
                Q("All accounts");
                L(false);
                open(null);
              } catch (err: any) {
                E(err.message || "Save failed. Check the image size.");
              } finally {
                B(false);
              }
            }}
          >
            {a.kind === "account" ? (
              <>
                {!a.id && (
                  <div className="notes choose">
                    {choice("Firm", firms, a.firm, (v: string) =>
                      open(create(plans.find((x) => x.firm === v))),
                    )}
                    {choice(
                      "Program",
                      plans.filter((x) => x.firm === a.firm).map((x) => x.plan),
                      a.plan,
                      (v: string) =>
                        open(
                          create(
                            plans.find(
                              (x) => x.firm === a.firm && x.plan === v,
                            ),
                          ),
                        ),
                    )}
                  </div>
                )}
                <h3>
                  {a.firm} · {a.plan}
                </h3>
                <p>
                  {a.note}{" "}
                  {a.url && (
                    <a href={a.url} target="_blank" rel="noreferrer">
                      Check official rules
                    </a>
                  )}
                </p>
                <div className="grid">
                  {a.firm === "Custom" &&
                    field("custom", "Firm name", "text", true)}
                  {field("alias", "Account nickname", "text", true)}
                  {field("date", "Purchase date", "date", true)}
                  {field("capital", "Stage size ($)", "number", true)}
                  {a.ftmoBasis && field("mergeDate", "Merger date (if merged)", "date")}
                  {a.goatRules && <>
                    {tick("hardFloating", "Purchased the 1% hard floating loss option")}
                    <small>{a.hardFloating
                      ? "First hit breaches the account in any phase. Goat Guard does not apply."
                      : a.date >= "2026-12-02"
                      ? "Funded Goat Guard · 1% floating loss. Splits fall to 60%, 40%, then 20%. Fourth hit breaches."
                      : "Funded Goat Guard · 2% floating loss. First hit reduces the split to 50%. Second hit breaches."}</small>
                    {(a.hardFloating || a.stage === "Funded") && <label>Firm-confirmed hits
                      <input type="number" min="0" step="1" value={a.guardHits ?? ""}
                        onChange={e => put("guardHits", e.target.value)} />
                      <small>Enter confirmed hits only. Saving a breach marks this account failed.</small>
                    </label>}
                  </>}
                  {a.firm === "Custom" &&
                    choice(
                      "Evaluation phases",
                      ["0", "1", "2", "3"],
                      String(a.targets.length),
                      (v: string) =>
                        update({
                          targets: Array.from(
                            { length: +v },
                            (_, i) => a.targets[i] || 0,
                          ),
                          stage: +v ? "Phase 1" : "Funded",
                          verified: false,
                        }),
                    )}
                  {a.id ? (
                    <label>
                      Current stage<output>{a.stage}</output>
                    </label>
                  ) : (
                    choice(
                      "Current stage",
                      [
                        ...a.targets.map(
                          (_: any, i: number) => "Phase " + (i + 1),
                        ),
                        "Funded",
                      ],
                      a.stage,
                      (v: string) =>
                        update({
                          stage: v,
                          verified: false,
                          flat: false,
                          dayFloor: "",
                          floor: "",
                          days: 0,
                          good: a.qualifyPct ? "" : 0,
                          guardHits: "", cycleFrom: "", closedTotal: "",
                          best: "",
                          base: "",
                          ...(v === "Funded"
                            ? {
                                evaluationTerms: { mode: a.mode, dayType: a.dayType, daily: a.daily, loss: a.loss, min: a.min, consistency: a.consistency },
                                ...fundedTerms(a),
                              }
                            : a.stage === "Funded" ? a.evaluationTerms ?? {} : {}),
                        }),
                    )
                  )}
                  {select("status", "Firm status", [
                    "Active",
                    "Passed",
                    "Failed",
                    "Paused",
                    "Archived",
                  ])}
                  {field("fees", "Purchase fee ($)")}
                  {field("extraCost", "Resets & other fees ($)")}
                  {field("cap", "Net payout cap ($)")}
                </div>
                <h3>Purchased rules</h3>
                <div className="grid">
                  {a.targets.map((v: any, i: number) => (
                    <label key={i}>
                      Phase {i + 1} target %
                      <input
                        required
                        type="number"
                        min="0"
                        step="any"
                        value={v}
                        onChange={(e) =>
                          update({
                            verified: false,
                            targets: a.targets.map((n: any, j: number) =>
                              j === i ? e.target.value : n,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                  {field("loss", "Max loss %", "number", true)}
                  <label>
                    Max loss ($)
                    <input
                      type="number"
                      min="0"
                      step="any"
                      disabled={!(a.capital > 0)}
                      value={
                        a.loss === "" ? "" : cents((a.loss * a.capital) / 100)
                      }
                      onChange={(e) =>
                        put(
                          "loss",
                          e.target.value === ""
                            ? ""
                            : +((+e.target.value * 100) / a.capital).toFixed(9),
                        )
                      }
                    />
                  </label>
                  {a.stage !== "Funded" && (
                    <label>
                      Funded max loss %
                      <input
                        type="number"
                        min="0.000001"
                        max="100"
                        step="any"
                        placeholder="Same as evaluation"
                        value={a.fundLoss ?? ""}
                        onChange={(e) =>
                          put("fundLoss", e.target.value || null)
                        }
                      />
                    </label>
                  )}
                  {field("daily", "Daily % · 0 if none", "number", true)}
                  {select("mode", "Drawdown", [
                    "Static",
                    "EOD trailing",
                    "Trailing",
                  ])}
                  {field("min", "Minimum days", "number", true)}
                  {select("dayType", "Count days by", [
                    "Trading",
                    "Profitable",
                  ])}
                  {field("consistency", "Consistency % · 0 off")}
                  {a.stage !== "Funded" && a.fundConsistency != null &&
                    field("fundConsistency", "Funded consistency %")}
                  {check(a).guard?.split != null
                    ? <label>Adjusted payout split<output>{check(a).guard?.split}%</output></label>
                    : field("split", "Your payout split %")}
                  {choice(
                    "Reward cycle",
                    [
                      "Check contract",
                      "Daily",
                      "Weekly",
                      "Biweekly",
                      "Monthly",
                      "On demand",
                      "Other",
                    ],
                    a.cycle || "Check contract",
                    (v: string) => put("cycle", v),
                  )}
                  {field("rewardStart", "Cycle starts", "date")}
                  {field("nextPay", "Next payout date · override", "date")}
                  {field("option", "Add-ons / variant", "text")}
                </div>
                {tick("soft", "Daily limit pauses trading only")}
                {field(
                  "rules",
                  "Other conditions · news, lot limits, inactivity, payout rules",
                  "area",
                )}
                {tick(
                  "verified",
                  "I checked this stage against my purchased rules.",
                )}
                <h3>Account snapshot</h3>
                {a.balance < 0 && (
                  <p role="alert">
                    A negative history total cannot be used as your balance.
                    Enter the correct stage P&L or balance below.
                  </p>
                )}
                <p>
                  Use Log trade on the account for MT5 history, stop loss and
                  take profit. Upload only an account dashboard here.
                </p>
                <Scan kind="account" apply={apply} working={S} />
                {!!linked.length && (
                  <div className="notice">
                    {done.length} closed journal trades · {money(net)} net
                    <button
                      hidden={visitor}
                      type="button"
                      disabled={scan}
                      onClick={() =>
                        update({
                          balance: cents(+a.capital + net),
                          equity: cents(+a.capital + net),
                          days: new Set(linked.map((t: Trade) => t.date)).size,
                          checked: date(),
                          flat: false,
                        })
                      }
                    >
                      Use linked trades
                    </button>
                    <small>
                      Replaces balance with starting size plus net trades.
                      Adjust for payouts, fees and missing trades.
                    </small>
                  </div>
                )}
                <div className="grid">
                  {field("checked", "Snapshot date", "date", true)}
                  {field("snapshotThrough","Balance includes closes through (optional)","date")}
                  <label>
                    Stage P&L ($)
                    <input
                      type="number"
                      step="any"
                      key={String(a.id || "new") + a.capital}
                      defaultValue={cents(a.balance - a.capital)}
                      onChange={(e) => {
                        const balance = cents(
                          +a.capital + Number(e.target.value),
                        );
                        update({ balance, equity: balance });
                      }}
                      ref={(el) => {
                        if (el && document.activeElement !== el)
                          el.value = String(cents(a.balance - a.capital));
                      }}
                    />
                  </label>
                  {field("balance", "Balance ($)", "number", true)}
                  {field("equity", "Equity ($)", "number", true)}
                  {a.mode !== "Static" &&
                    field("floor", "Current loss floor ($)")}
                  {+a.daily > 0 && field("dayFloor", "Daily loss floor ($)")}
                  {field("days", "Trading days")}
                  {a.qualifyPct && a.stage === "Funded" && +a.min > 0 &&
                    field("cycleFrom", "Current payout cycle start", "date")}
                  {a.qualifyPct && a.dayType === "Profitable" && +a.min > 0 ? <>
                    {field("good", "Qualifying days override")}
                    <small>Leave blank to count journal days with at least {money(a.capital * a.qualifyPct / 100)} net ({a.qualifyPct}%). Use the firm’s closing dates.{a.stage === "Funded" && " Set the cycle start after each payout."}</small>
                  </> : field("good", "Qualifying profit days")}
                  {+a.consistency > 0 && (
                    <>
                      {field("best", a.ftmoBasis ? "Best day override ($)" : "Best day ($)")}
                      {a.ftmoBasis ? <>
                        {check(a).legacy ? field("base", "Positive days total override ($)") : field("closedTotal", "Total closed profit override ($)")}
                        <small>Best day from journal · {money(a.journalBest || 0)}. {check(a).legacy
                          ? "Only profitable days count toward the base. Leave overrides blank for journal totals."
                          : "Defaults to stage balance minus starting capital. Enter total closed profit if withdrawals affect the balance."}</small>
                      </> :
                      a.targetBasis && a.stage !== "Funded" ? <p>Consistency uses the phase profit target.</p> : field("base", "Eligible profit ($)")}
                    </>
                  )}
                </div>
                <small>
                  Set the optional cutoff only for a reconciled end-of-day balance. Earlier closes will not change that balance. Use the minimum equity levels shown by the firm, not the
                  amount you can lose. For consistency use the profit base
                  specified by your plan.
                </small>
                {tick(
                  "hold",
                  "Keep this phase on hold while I review it",
                )}
                <Report a={a} />
                {a.history.map((h: Trade, i: number) => (
                  <p key={i}>
                    {h.stage} completed · {h.date} · {money(h.balance)}
                  </p>
                ))}
                <p>
                  {a.stage === "Funded"
                    ? "Funded accounts have no evaluation target."
                    : "Confirm a pass only after the firm approves it. This resets balance and equity to the stage size."}
                </p>
                {a.stage !== "Funded" && check(a).flag === "Targets met" && (
                  <div className="notice">
                    Ready for {advance(a).stage} · resets to {money(a.capital)}{" "}
                    on confirmation
                  </div>
                )}
              </>
            ) : (
              <>
                <h3>{accountName(acct(a.account))}</h3>
                {a.kind === "proof" ? (
                  <>
                    <p>{a.stage}</p>
                    <Scan kind="proof" apply={apply} working={S} />
                    {field("date", "Date", "date", true)}
                    {field("note", "Description", "area")}
                  </>
                ) : (
                  <>
                    {!a.id && (
                      <label>
                        Account
                        <select
                          value={a.account}
                          onChange={(e) =>
                            update({
                              account: e.target.value,
                              stage: acct(e.target.value).stage,
                              manual: false,
                            })
                          }
                        >
                          {accounts.map((x: Trade) => (
                            <option key={x.id} value={x.id}>
                              {accountName(x)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <Scan kind={a.kind} apply={apply} working={S} />
                    <div className="notes">
                      {field(
                        "date",
                        a.kind === "payout" ? "Received on" : "Issue date",
                        "date",
                        true,
                      )}
                      {a.kind === "payout" &&
                        field("amount", "Net received ($)", "number", true)}
                    </div>
                    {a.kind === "payout" && acct(a.account).cap > 0 && (
                      <p
                        className={
                          +a.amount > +acct(a.account).cap ? "red" : ""
                        }
                      >
                        Net cap per payment {money(acct(a.account).cap)}{" "}
                        {+a.amount > +acct(a.account).cap
                          ? " · Above cap, check your statement"
                          : ""}
                      </p>
                    )}
                    {field("note", "Notes / reference", "area")}
                    {a.qr && /^https:\/\//i.test(a.qr) && (
                      <p className="notice">
                        Unverified QR destination ·{" "}
                        <a target="_blank" rel="noreferrer" href={a.qr}>
                          {a.qr}
                        </a>
                      </p>
                    )}
                    {tick(
                      "manual",
                      "Manually verified with the issuer or payment statement",
                    )}
                    <p>
                      QR codes can be forged. Harifx does not authenticate a
                      payment or sign into a firm. Recording a payment leaves
                      the account balance unchanged.
                    </p>
                  </>
                )}{" "}
              </>
            )}
            {a.image && (
              <p>
                <a href={"/api?image=" + a.image} target="_blank">
                  View attachment
                </a>{" "}
                <button
                  hidden={visitor}
                  type="button"
                  onClick={() => put("image", "")}
                >
                  Remove attachment
                </button>
              </p>
            )}
            {error && <strong role="alert">{error}</strong>}
            <footer>
              {a.id && (
                <button
                  hidden={visitor}
                  type="button"
                  disabled={busy || scan}
                  className="red"
                  onClick={() => {E("");D(!del)}}
                >
                  {del ? "Keep" : "Delete"}
                </button>
              )}
              <button
                hidden={visitor}
                type="button"
                disabled={busy || scan}
                onClick={() => open(null)}
              >
                Cancel
              </button>
              <button
                hidden={visitor}
                disabled={busy || scan}
                formNoValidate={del}
                className={del ? "danger" : "primary"}
              >
                {del
                  ? "Confirm deletion"
                  : busy
                    ? "Saving…"
                    : error.startsWith("Possible duplicate.")
                      ? "Save anyway"
                      : "Save " + a.kind}
              </button>
            </footer>
          </form>
        </Modal>
      )}
    </>
  );
}
function Phase({ part: x, current, positions }: any) {
  const r = check(x),
    profit = x.balance - x.capital,
    target = x.target ?? r.target;
  const done = positions.filter((t: Trade) => t.result !== "Open");
  return (
    <div className="phaseStats">
      <div className="between">
        <strong className={x.status === "Failed" ? "red" : "green"}>
          {current ? r.flag : x.status}
        </strong>
        <small>{x.checked || x.date}</small>
      </div>
      <div className="facts">
        {[
          ["Starting balance", money(x.capital)],
          [current ? "Balance" : "Closing balance", money(x.balance)],
          ["Stage P&L", money(profit)],
          ["Profit target", target ? money(target) : "None"],
          ["Max loss", money((x.capital * x.loss) / 100)],
          ["Loss floor", money(r.max)],
          ["Days traded", x.days || 0],
          ["Closed trades", done.length],
          ["Wins", done.filter((t: Trade) => t.result === "Win").length],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {target > 0 && (
        <div className="track">
          <div
            style={{
              width: Math.max(0, Math.min(100, (100 * profit) / target)) + "%",
            }}
          />
        </div>
      )}
    </div>
  );
}
function Earnings({ paid, visible, earned, spent, roi }: any) {
  const [metric, M] = useState("Cumulative payouts");
  const byDate: Record<string, number> = {};
  for (const p of paid)
    byDate[p.date] = (byDate[p.date] || 0) + Number(p.amount);
  let sum = 0;
  const data = Object.keys(byDate)
    .sort()
    .map((day) => ({
      day,
      amount:
        metric === "Cumulative payouts" ? (sum += byDate[day]) : byDate[day],
    }));
  return (
    <div className="split">
      <section className="curve">
        <div className="between">
          <h2>Earnings</h2>
          <select
            style={{ width: "auto" }}
            value={metric}
            onChange={(e) => M(e.target.value)}
          >
            <option>Cumulative payouts</option>
            <option>Daily payouts</option>
          </select>
        </div>
        <div className="number green">{money(earned)}</div>
        <small>
          {paid.length} recorded payouts · excludes unpaid trading gains
        </small>
        <div className="plot">
          {data.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 20, right: 15 }}>
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis dataKey="day" minTickGap={22} />
                <YAxis width={72} tickFormatter={(v) => "$" + v} />
                <Tooltip formatter={(v) => [money(v), metric]} />
                <Area
                  dataKey="amount"
                  stroke="#008970"
                  strokeWidth={3}
                  fill="#dcf6ef"
                  dot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            "Record a payout to start your earnings history."
          )}
        </div>
      </section>
      <section>
        <h2>Take-home earnings</h2>
        <div className={"number " + (earned < spent ? "red" : "green")}>
          {money(earned - spent)}
        </div>
        <p>
          After {money(spent)} in costs · {roi(earned, spent)} ROI
        </p>
        <h3>Payouts by account</h3>
        {visible.map((x: Trade) => {
          const val = paid
            .filter((p: Trade) => p.account === x.id)
            .reduce((s: number, p: Trade) => s + Number(p.amount), 0);
          return (
            <div className="item" key={x.id}>
              <div className="between">
                <span>{accountName(x)}</span>
                <b>{money(val)}</b>
              </div>
              <div className="track">
                <div
                  style={{ width: (earned ? (100 * val) / earned : 0) + "%" }}
                />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
function Records({ rows, gallery, open, visitor, acct, Modal }: any) {
  const [status, setStatus] = useState("All"),
    [month, setMonth] = useState(""),
    [zoom, Z] = useState<Trade | null>(null);
  const filtered: Trade[] = rows
    .filter(
      (r: Trade) =>
        (!month || r.date?.startsWith(month)) &&
        (status === "All" || !!r.manual === (status === "Verified")),
    )
    .sort((a: Trade, b: Trade) => b.date.localeCompare(a.date));
  const months = [
    ...new Set<string>(rows.map((x: Trade) => x.date.slice(0, 7))),
  ]
    .sort()
    .reverse();
  const stamp = (r: Trade) => (
    <span className={"badge9 " + (r.manual ? "yes9" : "")}>
      {r.manual ? (
        <>
          <ShieldCheck /> Manually verified
        </>
      ) : (
        "Unverified"
      )}
    </span>
  );
  const photo = (r: Trade) => (
    <button
      className="photo9"
      aria-label={"Enlarge proof for " + accountName(acct(r.account))}
      onClick={() => Z(r)}
    >
      <img loading="lazy" alt="Proof" src={"/api?image=" + r.image} />
    </button>
  );
  return (
    <div className="ledger records9">
      {!gallery && !visitor && (
        <details className="todo9">
          <summary>
            Review checklist ·{" "}
            {rows.filter((r: Trade) => !r.image || !r.manual).length} pending
          </summary>
          {rows.every((r: Trade) => r.image && r.manual) && (
            <p>No outstanding checks.</p>
          )}
          {rows
            .filter((r: Trade) => !r.image || !r.manual)
            .map((r: Trade) => (
              <button key={r.id} onClick={() => open(r)}>
                <span>
                  {accountName(acct(r.account))} · {r.date} · {money(r.amount)}
                </span>
                <span>
                  {[!r.image && "Missing proof", !r.manual && "Unverified"]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </button>
            ))}
        </details>
      )}
      <div className="tools9">
        <select
          aria-label="Filter by month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        >
          <option value="">All months</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {new Date(m + "-01T12:00").toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by verification"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="All">All statuses</option>
          <option>Verified</option>
          <option>Unverified</option>
        </select>
        <span>
          {filtered.length} {gallery ? "documents" : "payments"}
          {!gallery &&
            " · " +
              money(filtered.reduce((s, r) => s + Number(r.amount), 0)) +
              " received"}
        </span>
      </div>
      {!filtered.length && (
        <p>
          {month || status !== "All"
            ? "No matches. Try a different month or status."
            : gallery
              ? "Add a certificate or attach proof to a payout."
              : "Record a payout after you receive it."}
        </p>
      )}
      <div className={gallery ? "cards9" : "payments9"}>
        {filtered.map((r) => (
          <article key={r.id}>
            {r.image ? (
              photo(r)
            ) : (
              <span className="blank9">
                <Wallet />
              </span>
            )}
            <div className="meta9">
              <strong>{accountName(acct(r.account))}</strong>
              <small>
                {new Date(r.date + "T12:00").toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                {gallery &&
                  (r.kind === "payout" ? " · Payout proof" : " · Certificate")}
              </small>
            </div>
            {!gallery && <strong className="value9">{money(r.amount)}</strong>}
            {stamp(r)}
            {!visitor && (
              <button className="edit9" onClick={() => open(r)}>
                {gallery
                  ? r.kind === "payout"
                    ? "Payment"
                    : "Review"
                  : "Edit"}
              </button>
            )}
          </article>
        ))}
      </div>
      {zoom && (
        <Modal title={accountName(acct(zoom.account))} close={() => Z(null)}>
          <img
            className="large9"
            alt="Full proof"
            src={"/api?image=" + zoom.image}
          />
          <div className="tools9">
            {stamp(zoom)}
            <a
              href={"/api?image=" + zoom.image}
              target="_blank"
              rel="noreferrer"
            >
              Original image ↗
            </a>
          </div>
        </Modal>
      )}
    </div>
  );
}
function FirmMonth({ paid, visible }: any) {
  const months = [
    ...new Set<string>(paid.map((r: Trade) => r.date.slice(0, 7))),
  ]
    .sort()
    .reverse();
  const [selected, set] = useState("");
  const month = months.includes(selected) ? selected : months[0];
  if (!month) return null;
  const totals = new Map<string, number>();
  for (const r of paid)
    if (r.date.startsWith(month)) {
      const firm = name(visible.find((v: Trade) => v.id === r.account));
      totals.set(firm, (totals.get(firm) || 0) + Number(r.amount));
    }
  return (
    <section className="ledger firm9">
      <div className="between">
        <h3>Monthly payouts by firm</h3>
        <select
          aria-label="Earnings month"
          value={month}
          onChange={(e) => set(e.target.value)}
        >
          {months.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      {[...totals]
        .sort((a, b) => b[1] - a[1])
        .map(([firm, n]) => (
          <div key={firm} className="between">
            <span>{firm}</span>
            <b>{money(n)}</b>
          </div>
        ))}
      <div className="between">
        <strong>Total received</strong>
        <strong className="green">
          {money([...totals.values()].reduce((a, b) => a + b, 0))}
        </strong>
      </div>
    </section>
  );
}
