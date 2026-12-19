"use client";
import {flushSync} from "react-dom";
import {EdgeView,StopWarning} from "./EdgeView";
import {VaultView,vault} from "./VaultView";
import {Showcase} from "./ShowcaseView";
import {TradeAnalysis} from "./TradeAnalysis";
import {extras,validateExtras} from "./analysis";
import { useEffect, useState, useRef, useMemo } from "react";
import {Bin,Streak,Report10} from "./Safeguards";
import {records} from "./records";
import {accountLists} from "./accountBin";
import {SortHeading} from "./SortHeading";
import {sorted,tradeValue} from "./grouping";
import {ProfitSummary} from "./ProfitSummary";
import { Gate, Profile } from "./Access";
import LotCalculator from "./Calculator";
import { Install, Simulator, Weekly, Goals, Replay } from "./Practice";
import { Compare, Monthly } from "./Performance";
import { Method, Library, Insights } from "./ReviewTools";
import Transfer from "./Transfer";
import { Calculator, EyeOff, Eye } from "lucide-react";
import Props, { accountName } from "./Props";
import { Scan } from "./Scan";
import { settle, sizing, symbols, defaults } from "./logic";
import {
  Printer,
  Landmark,
  LayoutDashboard,
  BookOpen,
  ChartNoAxesCombined,
  Plus,
  CalendarDays,
  SlidersHorizontal,
  Target,
  Scale,
  Layers,
  TrendingUp,
  ChevronDown,
  X,
  Download,
  ChartCandlestick,
  Trash2,
  Paperclip,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Database,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Trade, stats, examples, groups, opts, date, order } from "./model";
const fmt = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
const R = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2) + "R";
function Select({ value, list, change, label }: any) {
  return (
    <div className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {list.map((v: string) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </div>
  );
}
function Modal({ children, close, title }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="between sticky">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Editor({ strategies, initial, close, save, readonly, accounts }: any) {
  const [t, set] = useState<Trade>({
      ...initial,
      manualNet:
        initial.manualNet ??
        (initial.net != null && initial.net !== "" && initial.gross == null),
    }),
    [busy, B] = useState(false),
    [err, E] = useState(""),
    [del, D] = useState(false);
  const [scanning, W] = useState(false);
  const calc = sizing(t);
  const put = (k: string, v: string) =>
    set({
      ...t,
      [k]: v,
      ...(k === "pip" ? { pv: "" } : {}),
      ...(["symbol","pv","pip"].includes(k)?{usdBaseUnits:undefined}:{}),
      ...(["commission", "swap", "exit", "net", "lots", "fee", "pv"].includes(k)
        ? { actual: "" }
        : {}),
      ...(["entry", "sl", "originalSL", "tp", "result", "direction"].includes(k)
        ? { actual: "" }
        : {}),
    });
  const risk = (+t.entry - +t.sl) * (t.direction === "Long" ? 1 : -1),
    reward = (+t.tp - +t.entry) * (t.direction === "Long" ? 1 : -1),
    valid = risk > 0 && reward > 0 && Math.min(t.entry, t.tp, t.sl) > 0;
  const rr = valid ? reward / risk : 0;
  const stopValid = risk > 0 && +t.entry > 0 && +t.sl > 0;
  const { net, gross, commission, result, realized: exitR } = settle(t);
  const linked = t.account && t.account !== "personal" && !readonly;
  const def = result === "Win" ? 1 : result === "Loss" ? -1 : 0;
  function field(k: string, l: string, type = "text", req = false) {
    return (
      <label key={k}>
        {l}
        {opts[k] ? (
          <Select
            label={l}
            list={
              t[k] && !opts[k].includes(t[k]) ? [t[k], ...opts[k]] : opts[k]
            }
            value={t[k]}
            change={(v: string) => put(k, v)}
          />
        ) : type === "area" ? (
          <textarea
            rows={2}
            maxLength={4000}
            value={t[k] || ""}
            onChange={(e) => put(k, e.target.value)}
          />
        ) : (
          <input
            type={type}
            required={req}
            step={type === "number" ? "any" : undefined}
            placeholder={
              k === "actual"
                ? exitR?exitR.toFixed(2):"Auto when available"
                : k === "link"
                  ? "https://…"
                  : type === "number"
                    ? "0.00"
                    : ""
            }
            value={t[k] ?? ""}
            onChange={(e) => put(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  return (
    <Modal
      title={readonly ? "Trade details" : t.id ? "Edit trade" : "Log trade"}
      close={() => !busy && !scanning && close()}
    >
      <form
        onChange={()=>E("")}
        onSubmit={async (e) => {
          e.preventDefault();
          if (readonly) return;
          if(!del && result==="Open" && (t.closeDate||t.closeTime))return E("Close the trade or remove the close timestamp.");
          if(!del && validateExtras(t))return E(validateExtras(t));
          const r = !(stopValid || +t.originalSL>0)
            ? null
            : def && t.actual !== "" && t.actual != null
              ? Number(t.actual)
              : def
                ? exitR||null
                : 0;
          if (
            !del &&
            [t.pip, t.pv, t.step, t.fee, t.capital, t.cash, t.riskPct].some(
              (v) => v != null && +v < 0,
            )
          )
            return E("Risk and contract values cannot be negative.");
          if(!del&&t.manualNet&&result!=="Open"&&(net===""||net==null))return E("Enter the broker net amount or turn off the override.")
          if (!del && !t.symbol.trim()) return E("Enter a symbol.");
          if (
            !del &&
            t.account &&
            result !== "Open" &&
            (net == null || net === "")
          )
            return E(
              "Enter an exit, lots and USD pip value under Contract settings, or use the broker statement override.",
            );
          if (
            !del &&
            ((r != null && !Number.isFinite(r)) || !Number.isFinite(rr))
          )
            return E("Check your prices.");
          if (!del && t.lots && !(t.lots > 0))
            return E("Check your actual lot size.");
          if (
            !del &&
            net !== "" &&
            net != null &&
            result !== "Open" &&
            r != null &&
            Math.sign(+net) !== Math.sign(r)
          )
            return E("Net P&L must match your recorded result.");

          if (
            !del &&
            (!(t.entry > 0) ||
              (t.sl && !stopValid) ||
              (t.tp && !(reward > 0 && t.tp > 0)))
          )
            return E(
              "For longs, stop < entry < target. For shorts, target < entry < stop. All prices must be positive.",
            );
          if (!del && def && r != null && r * def <= 0)
            return E("Use positive R for a win or negative R for a loss.");
          if (!del && t.link && !/^https?:\/\//i.test(t.link))
            return E("Use an http or https chart URL.");
          const fd = new FormData(e.currentTarget);
          if (!del && Number((fd.get("file") as File)?.size) > 8388608)
            return E("Choose a screenshot under 8 MB.");
          if (
            !del &&
            linked &&
            !t.link &&
            !t.image && !t.exitShot?.image && !(fd.get("exitFile") as File)?.size &&
            !(fd.get("file") as File)?.size
          )
            return E("Attach a screenshot or chart link for prop trade proof.");
          if (!del && t.exit && !(t.exit > 0)) return E("Check exit price.");
          if (
            !del &&
            stopValid &&
            result === "Win" &&
            !t.exit &&
            !t.tp &&
            !net &&
            !t.actual
          )
            return E("Enter an exit or realized R when there is no target.");
          fd.set(
            "trade",
            JSON.stringify({
              ...t,
              net,
              manualNet: !!t.manualNet,
              gross,
              commission,
              result,
              symbol: t.symbol.trim().toUpperCase(),
              r,
              rr,
              entry: +t.entry,
              sl: t.sl ? +t.sl : null,
              tp: t.tp ? +t.tp : null,
            }),
          );
          if(err.startsWith("Possible duplicate."))fd.set("confirmedDuplicate","yes")
          if (del) fd.set("delete", "1");
          B(true);
          try {
            await save(fd, del);
          } catch (ex: any) {
            E(
              ex.message ||
                "Could not save. Check your connection and try again.",
            );
            B(false);
          }
        }}
      >
        <fieldset disabled={busy || readonly}>
          {!readonly && (
            <Scan
              kind="trade"
              working={W}
              apply={(values: Trade) =>
                set((old: Trade) => ({
                  ...old,
                  ...values,
                  ...(values.symbol ? { customSymbol: false } : {}),
                  ...(values.entry
                    ? {
                        actual: "",
                        manualNet:
                          values.net != null &&
                          values.net !== "" &&
                          !values.exit,
                      }
                    : {}),
                }))
              }
            />
          )}
          <h3>Trade details</h3>
          <div className="grid">
            <label>
              Instrument
              <Select
                label="Instrument"
                list={[...symbols, "Custom"]}
                value={
                  t.customSymbol || !symbols.includes(t.symbol)
                    ? "Custom"
                    : t.symbol
                }
                change={(v: string) =>
                  set({
                    ...t,
                    ...defaults(v === "Custom" ? "" : v),
                    customSymbol: v === "Custom",usdBaseUnits:undefined,
                    actual: "",
                  })
                }
              />
            </label>
            {(t.customSymbol || !symbols.includes(t.symbol)) &&
              field("symbol", "Custom instrument", "text", true)}
            <label>
              Journal
              <select
                value={t.account || ""}
                onChange={(e) =>
                  set({
                    ...t,
                    account: e.target.value,
                    inSnapshot:false,
                    stage:
                      accounts.find((x: Trade) => x.id === e.target.value)
                        ?.stage || "",
                  })
                }
              >
                <option value="">Backtesting</option>
                <option value="personal">Personal / live</option>
                {t.account === "linked" && (
                  <option value="linked">Prop journal</option>
                )}
                {accounts.map((x: Trade) => (
                  <option key={x.id} value={x.id}>
                    {accountName(x)}
                  </option>
                ))}
              </select>
            </label>
            {field("style", "Trade type")}
            {field("orderType", "Order type")}
            {field("date", "Date", "date", true)}
            {field("time", "Time", "time")}
            {field("session", "Session")}
            {field("tf", "Timeframe")}
            {field("direction", "Direction")}
            {field("bias", "Market bias")}
          </div>
          <h3>Prices & outcome</h3>
          <div className="grid">
            {field("entry", "Entry", "number", true)}
            {field("sl", "Stop loss · optional", "number")}
            {field("tp", "Take profit · optional", "number")}
            {field("exit", "Exit price", "number")}
            {field("lots", "Actual lots / contracts", "number")}
            {field("commission", "Commission · total ($)", "number")}
            {field("swap", "Swap · signed ($)", "number")}
            {field("ticket", "Ticket ID")}
            {t.exit || (t.manualNet && t.net !== "" && t.net != null) ? (
              <label>
                Result<output>{result}</output>
              </label>
            ) : (
              field("result", "Result")
            )}
            <label>
              Gross P&L ($)
              <output>{gross == null ? "—" : gross.toFixed(2)}</output>
            </label>
            {t.manualNet ? (
              field("net", "Manual net P&L ($)", "number", true)
            ) : (
              <label>
                Net P&L ($)
                <output className={net < 0 ? "red" : "green"}>
                  {net === "" ? "—" : Number(net).toFixed(2)}
                </output>
              </label>
            )}
            <label>
              Planned R:R<output>{valid ? "1 : " + rr.toFixed(2) : "—"}</output>
            </label>
            {(stopValid || +t.originalSL>0) && def !== 0 ? (
              field("actual", "Realized R", "number")
            ) : (
              <label>
                Realized R
                <output>
                  {!stopValid || result === "Open" ? "—" : "0.00"}
                </output>
              </label>
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={!!t.manualNet}
              onChange={(e) =>
                set({ ...t, manualNet: e.target.checked, net, actual: "" })
              }
            />
            Override net with broker statement
          </label>
          <small>
            Net uses exit price, size and pip value, subtracts total commission
            and adds signed swap. Without an exit, Win uses TP and Loss uses SL.
            Blank commission uses fees per lot.
          </small>
          {linked && (
            <p className="notice">
              <label className="check"><input type="checkbox" checked={!!t.inSnapshot} onChange={e=>set({...t,inSnapshot:e.target.checked})}/>Already included in broker balance</label>
              {t.stage} · Attach a screenshot or chart link as proof. Saving a
              closed trade updates your balance. Avoid recording P&L already
              included in a snapshot.
            </p>
          )}
          <details className="sizer" open={!calc.value}>
            <summary>
              Contract settings ·{" "}
              {calc.value
                ? usd(calc.value) + " per pip / lot"
                : "Enter USD pip value"}
            </summary>
            <div className="grid">
              {field("pip", "Pip / tick size", "number")}
              {field("pv", "USD per pip per lot", "number")}
              {field("fee", "Fees per lot ($)", "number")}
            </div>
          </details>
          {linked&&<StopWarning account={accounts.find((a:Trade)=>a.id===t.account)} t={t}/>}
          <TradeAnalysis t={{...t,result}} field={field} put={put}/>
          <Method t={t} set={set} strategies={strategies} />
          <h3>Setup & confirmation</h3>
          <div className="grid">
            {field("setup", "Setup")}
            <label>
              SMT comparison
              <Select
                label="SMT comparison"
                list={["None", ...symbols, "Custom"]}
                value={
                  t.customPair || !["None", ...symbols].includes(t.pair)
                    ? "Custom"
                    : t.pair
                }
                change={(v: string) =>
                  set({
                    ...t,
                    pair: v === "Custom" ? "" : v,
                    customPair: v === "Custom",
                    smt: v === "None" ? "None" : t.smt,
                  })
                }
              />
            </label>
            {(t.customPair || !["None", ...symbols].includes(t.pair)) && (
              <label>
                Custom comparison
                <input
                  required
                  value={t.pair}
                  onChange={(e) => put("pair", e.target.value.toUpperCase())}
                />
              </label>
            )}
            {["smt", "extra", "reason", "mistake"].map((k) =>
              field(k, groups[k]),
            )}
          </div>
          <div className="notes">
            {field("why", "Entry rationale", "area")}
            {field("stop", "Stop loss rationale", "area")}
            {field("target", "Take profit rationale", "area")}
            {field("lesson", "What did I learn?", "area")}
          </div>
          {field("link", "Chart link", "url")}
          <details className="sizer"><summary>Replay screenshots · before &amp; after</summary>
            <p>The main screenshot is shown before the result. Add a closing chart here to compare them after reveal.</p>
            {!readonly&&<label>After trade · up to 8 MB<input type="file" name="exitFile" accept="image/png,image/jpeg,image/webp"/></label>}
            {t.exitShot?.image&&<div className="actions5"><a target="_blank" href={"/api?image="+t.exitShot.image}>View closing chart</a>
              {!readonly&&<button type="button" onClick={()=>set({...t,exitShot:null})}>Remove closing chart</button>}</div>}
          </details>
        </fieldset>
        {t.link && /^https?:\/\//i.test(t.link) && (
          <a href={t.link} target="_blank" rel="noreferrer">
            Open chart
          </a>
        )}
        {t.image && (
          <p>
            <a target="_blank" href={"/api?image=" + t.image}>
              View screenshot
            </a>{" "}
            <button
              hidden={readonly}
              type="button"
              onClick={() => put("image", "")}
            >
              Remove
            </button>
          </p>
        )}
        {err && <p role="alert">{err}</p>}
        {!readonly && (
          <footer>
            {t.id && (
              <button
                className="red"
                type="button"
                disabled={busy || scanning}
                onClick={() => D(!del)}
              >
                <Trash2 />
                {del ? "Keep trade" : "Delete"}
              </button>
            )}
            <button type="button" disabled={busy || scanning} onClick={close}>
              Cancel
            </button>
            <button
              formNoValidate={del}
              disabled={busy || scanning}
              className={del ? "danger" : "primary"}
            >
              {busy ? "Saving…" : del ? "Move to recycle bin" : err.startsWith("Possible duplicate.")?"Save separate trade":"Save trade"}
            </button>
          </footer>
        )}
      </form>
    </Modal>
  );
}
function Spark({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data),
    range = Math.max(...data) - min || 1;
  const pts = data
    .map(
      (v, i) =>
        (i * 98) / (data.length - 1 || 1) +
        "," +
        (35 - (30 * (v - min)) / range),
    )
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 100 44">
      <defs>
        <linearGradient id={"s" + color.slice(1)} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        fill={"url(#s" + color.slice(1) + ")"}
        points={"0,44 " + pts + " 98,44"}
      />
      <polyline
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth="2"
        points={pts}
      />
    </svg>
  );
}
function breakdown(data: Trade[], key: string) {
  const buckets=new Map<string,Trade[]>();
  for(const t of data){
    const k=t[key];if(!k)continue;
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k)!.push(t);
  }
  return Array.from(buckets,([name,items])=>({name,...stats(items)}))
    .sort((a, b) => b.rate - a.rate || b.n - a.n);
}
const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export default function App() {
  const [token,setToken]=useState<string|null>(null)
  useEffect(()=>{
    setToken(new URLSearchParams(location.search).get("portfolio")||"")
    if("serviceWorker" in navigator && window.top===window.self)navigator.serviceWorker.register("/harifx-sw.js").catch(()=>{})
  },[])
  if(token===null)return <main className="wrap"><p>Opening Harifx…</p></main>
  if(token)return <Showcase token={token}/>
  return (
    <Gate>
      {(user: Trade, setUser: any) => (
        <Workspace
          key={user.name + ":" + user.role+":"+user.access.join()}
          user={user}
          setUser={setUser}
        />
      )}
    </Gate>
  );
}
function Workspace({ user, setUser }: any) {
  const [tableSort,sortTable]=useState({key:"Date",desc:true});
  const visitor = user.role === "visitor";
  const journal = !visitor || user.access.includes("journal"),
    firms = !visitor || user.access.includes("prop");
  const [tool, U] = useState(""),
    [privacy, Z] = useState(false);

  const [allRecords, setReal] = useState<Trade[]>([]),
    [demo, setDemo] = useState(false),
    [sample, S] = useState<Trade[]>([]),
    [status, L] = useState("Loading…"),
    [page, P] = useState(journal ? "Dashboard" : "Prop firms"),
    [period, T] = useState("All time"),
    [filters, F] = useState<Trade>({}),
    [panel, M] = useState(""),
    [group, G] = useState("Session"),
    [edit, A] = useState<Trade | null>(null),
    [mode, H] = useState("Cumulative R");
  const {active:real,removed}=useMemo(()=>accountLists(allRecords),[allRecords]);
  const [warning,warn]=useState(false)
  useEffect(()=>{
    if(visitor||status||!allRecords.length)return
    let active=true
    const timer=setTimeout(()=>{vault(user.name,"sync").then(()=>{if(active)warn(false)}).catch(()=>{if(active)warn(true)})},750)
    return ()=>{active=false;clearTimeout(timer)}
  },[user.name,allRecords,status,visitor])
  const accounts = real.filter((v) => v.kind === "account"),
    payouts = real.filter((v) => v.kind === "payout"),
    certificates = real.filter((v) => v.kind === "certificate"),
    trades = useMemo(()=>real.filter((v) => !v.kind || v.kind === "trade"),[real]);
  const strategies = [
    ...new Map(
      [
        ...real.filter((x) => x.kind === "strategy"),
        ...trades
          .filter((t) => t.strategy)
          .map((x) => ({
            name: x.strategy,
            setup: x.setup,
            plan: x.plan,
            reason: x.reason,
            rulesList: x.rulesList,
          })),
      ]
        .reverse()
        .map((x) => [x.name, x]),
    ).values(),
  ];
  const lots = page === "Lot calculator";
  const prop = page === "Prop firms";
  async function persist(fd: FormData, del: boolean) {
    const resp = await fetch("/api", {
      method: "POST",
      headers: { "x-journal": "1", "x-hfx-user": user.name },
      body: fd,
    });
    if (!resp.ok)
      throw Error(
        resp.status === 400 || resp.status===409 ? await resp.text() : "Could not save. Retry.",
      );
    const { id, updated } = (await resp.json()) as {
      id: string;
      updated: Trade[];
    };
    if(fd.has("accountAction"))reset();
    setReal((prev) => [
      ...prev.filter((x) => x.id !== id && !updated.some((t) => t.id === x.id)),
      ...updated,
    ]);
  }
  function load() {
    L("Loading…");
    async function read():Promise<Trade[]>{
      if(visitor){
        const r=await fetch("/api",{cache:"no-store"});
        if(!r.ok)throw Error();
        return await r.json() as Trade[];
      }
      let cursor="";
      const results:Trade[]=[];
      do{
        const r=await fetch("/api?cursor="+encodeURIComponent(cursor),{cache:"no-store"});
        if(!r.ok)throw Error();
        const p=await r.json() as {name:string,items:Trade[],next:string|null};
        if(p.name!==user.name || !Array.isArray(p.items)|| (p.next && p.next<=cursor))throw Error();
        results.push(...p.items);
        cursor=p.next||"";
      }while(cursor);
      return results;
    }
    read()
      .then((rows) => {
        S(examples());
        setReal(
          rows.map((t: Trade) =>
            t.kind
              ? t
              : {
                  ...defaults("XAUUSD"),
                  style: "Unspecified",
                  orderType: "Unspecified",
                  ...t,
                },
          ),
        );
        setDemo(false);
        L("");
      })
      .catch(() => L("Could not load journal"));
  }
  useEffect(load, []);
  function reset() {
    F({});
    T("All time");
  }
  function toggle() {
    setDemo(!demo);

    reset();
  }
  const start = new Date();
  start.setDate(start.getDate() - (parseInt(period.slice(5)) || 1) + 1);
  const pool = demo ? sample : trades;
  const accountLabel = (id: string) => {
    const x = accounts.find((a) => a.id === id);
    return x
      ? accountName(x)
      : id === "linked"
        ? "Prop journal"
        : id === "personal"
          ? "Personal"
          : "Backtesting";
  };
  const rows = useMemo(()=> pool
    .filter(
      (t) =>
        (period === "All time" ||
          period === "Custom range" ||
          ((t.closeDate||t.date) >= date(start) && (t.closeDate||t.date) <= date())) &&
        Object.entries(filters).every(
          ([k, v]) =>
            !v ||
            v === "All" ||
            (k === "account" && v === "backtest"
              ? !t.account
              : k === "from"
                ? (t.closeDate||t.date) >= v
                : k === "to"
                  ? (t.closeDate||t.date) <= v
                  : t[k] === v),
        ),
    )
    .sort(order),[pool,period,filters,date(start),date()]);
  const a = stats(rows),
    done = rows.filter((t) => t.result !== "Open").map(t=>t.closeDate?{...t,entryDate:t.date,date:t.closeDate}:t),
    active = Object.values(filters).filter((v) => v && v !== "All").length;
  const key = Object.keys(groups).find((k) => groups[k] === group)!;
  let total = 0;
  const earnings = mode === "Earnings ($)";
  const graph = done
    .filter((t) => (earnings ? t.net != null && t.net !== "" : t.r != null))
    .map((t, i) => ({
      day: fmt(t.date),
      trade: i + 1,
      value: earnings
        ? (total += Number(t.net))
        : mode === "Cumulative R"
          ? (total += t.r)
          : t.r,
    }));
  const series = rows
    .slice(-24)
    .map((_, i) =>
      stats(
        rows.slice(
          Math.max(0, rows.length - 24) + i < 10
            ? 0
            : Math.max(0, rows.length - 24) + i - 10,
          Math.max(0, rows.length - 24) + i + 1,
        ),
      ),
    );
  const dash = page === "Dashboard";
  const [visibleRows,showRows]=useState(100);
  const [printing,setPrinting]=useState(false);
  useEffect(()=>{
    const before=()=>flushSync(()=>setPrinting(true)),after=()=>setPrinting(false);
    window.addEventListener("beforeprint",before);window.addEventListener("afterprint",after);
    return ()=>{window.removeEventListener("beforeprint",before);window.removeEventListener("afterprint",after)};
  },[]);
  useEffect(()=>showRows(100),[filters,period,page,demo]);
  function exportRows() {
    const keys = [
      ...extras,
      "strategy",
      "before",
      "after",
      "violation",
      "ticket",
      "gross",
      "commission",
      "swap",
      "symbol",
      "account",
      "stage",
      "style",
      "orderType",
      "lots",
      "exit",
      "net",
      "pip",
      "pv",
      "step",
      "fee",
      "cash",
      "capital",
      "riskPct",
      "date",
      "time",
      "tf",
      "direction",
      "session",
      "entry",
      "sl",
      "tp",
      "rr",
      "result",
      "r",
      "setup",
      "pair",
      "smt",
      "bias",
      "extra",
      "reason",
      "mistake",
      "why",
      "stop",
      "target",
      "lesson",
      "link",
      "image",
    ];
    const csv = [
      keys,
      ...rows.map((t) =>
        keys.map((k) =>
          k === "account"
            ? accountLabel(t.account)
            : k === "image" && t.image
              ? location.origin + "/api?image=" + t.image
              : (t[k] ?? ""),
        ),
      ),
    ]
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(
                typeof v === "string" && /^[=+@-]/.test(v) ? "'" + v : v,
              ).replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const el = document.createElement("a");
    el.download = (demo ? "examples" : "Harifx") + ".csv";
    el.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 1000);
  }
  const chooser = (
    <Select
      label="Breakdown"
      list={Object.values(groups)}
      value={group}
      change={G}
    />
  );
  const breakdownPanel = (
    <section>
      <div className="between">
        <h2>Win rate by</h2>
        {chooser}
      </div>
      <div className="bars">
        {breakdown(rows, key).map((b) => (
          <div key={b.name}>
            <div className="between">
              <strong>
                {b.name} <small>· {b.count} closed</small>
              </strong>
              <b>{b.count ? b.rate.toFixed(1) + "%" : "—"}</b>
            </div>
            <div className="track">
              <div style={{ width: b.rate + "%" }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
  if(visitor&&user.access.includes("portfolio"))return <main className="wrap portfolio10"><div className="between"><b>Read-only portfolio</b><Profile user={user} setUser={setUser} Modal={Modal}/></div>{status?<p>{status}</p>:real[0]?.kind==="summary"?<Report10 summary={real[0]} name={user.name} scope="All journals · All time" guest/>:<p>Sign in again to see this portfolio.</p>}</main>
  return (
    <>
      <header>
        <div className="wrap top">
          <div className="brand">
            <img src="/harifx.svg?v=6" alt="" width="40" height="40" />
            Harifx
          </div>
          <nav>
            {[
              LayoutDashboard,
              BookOpen,
              ChartNoAxesCombined,
              Landmark,
              Calculator,
            ].map((Icon, i) => {
              const n = [
                "Dashboard",
                "Journal",
                "Review",
                "Prop firms",
                "Lot calculator",
              ][i];
              if (
                (i < 3 && !journal) ||
                (i === 3 && !firms) ||
                (visitor && i === 4)
              )
                return null;
              return (
                <button
                  key={n}
                  className={page === n ? "selected" : ""}
                  onClick={() => P(n)}
                >
                  <Icon />
                  {n}
                </button>
              );
            })}
          </nav>
          {!prop && !lots && !visitor && (
            <button className="switch" disabled={!!status} onClick={toggle}>
              Sample data <span className={demo ? "on" : ""} />
            </button>
          )}
          <button
            title={privacy ? "Show amounts" : "Hide sensitive amounts"}
            aria-label="Hide sensitive amounts"
            aria-pressed={privacy}
            className="avatar mask5"
            onClick={() => Z(!privacy)}
          >
            {privacy ? <Eye /> : <EyeOff />}
          </button>
          <button
            className="avatar"
            title="Print or save report as PDF"
            aria-label="Print report"
            onClick={() => window.print()}
          >
            <Printer />
          </button>
          <Install Modal={Modal} />
          <Profile user={user} setUser={setUser} Modal={Modal}>
            {!visitor&&!privacy&&!status&&<VaultView name={user.name} warning={warning}><Transfer backups real={allRecords} name={user.name} reload={()=>{load();reset()}}/></VaultView>}
          </Profile>
        </div>
      </header>
      <main className={"wrap " + (privacy ? "private5" : "")}>
        <div className="printonly">
          Harifx · Performance report · {privacy ? "Private" : user.name} ·{" "}
          {date()}
        </div>
        {visitor && (
          <div className="notice">Viewing {user.name} · Read only</div>
        )}
        <div className="printonly">
          {page} ·{" "}
          {prop
            ? "Account portfolio"
            : demo
              ? "Sample data"
              : (filters.symbol || "All markets") +
                " · " +
                (filters.account
                  ? accountLabel(filters.account)
                  : "All journals")}{" "}
          · {period}
        </div>
        {lots && !privacy && (
          <div className="actions5">
            <button onClick={() => U("Risk simulator")}>Risk simulator</button>
          </div>
        )}
        {privacy && (lots || prop) ? <p className="empty">Amounts hidden</p> : lots ? (
          <LotCalculator
            visitor={visitor}
            log={(t: Trade) => {
              setDemo(false);
              A({
                ...Object.fromEntries(
                  Object.entries(opts).map(([k, v]) => [k, v[0]]),
                ),
                date: date(),
                time: "",
                result: "Open",
                pair: "None",
                smt: "None",
                ...t,
              });
            }}
          />
        ) : prop ? (
          status ? (
            <p>
              {status}
              <button onClick={load}>Retry</button>
            </p>
          ) : (
            <Props
              removed={removed}
              visitor={visitor}
              certificates={certificates}
              proofs={real.filter((x) => x.kind === "proof")}
              log={(x: Trade) => {
                setDemo(false);
                A({
                  ...Object.fromEntries(
                    Object.entries(opts).map(([k, v]) => [k, v[0]]),
                  ),
                  ...defaults("XAUUSD"),
                  date: date(),
                  time: "",
                  result: "Open",
                  pair: "None",
                  smt: "None",
                  account: x.id,
                  stage: x.stage,
                });
              }}
              accounts={accounts}
              payouts={payouts}
              trades={trades}
              save={persist}
              Modal={Modal}
            />
          )
        ) : (
          <>
            <div className="heading between">
              <div className="row">
                <h1>{page}</h1>
                <div className="market">
                  <Select
                    label="Market"
                    list={[
                      "All markets",
                      ...new Set(pool.map((t) => t.symbol)),
                    ]}
                    value={filters.symbol || "All markets"}
                    change={(v: string) =>
                      F({ ...filters, symbol: v === "All markets" ? "" : v })
                    }
                  />
                </div>
                {!demo && (
                  <select
                    aria-label="Journal account"
                    className="quick"
                    value={filters.account || ""}
                    onChange={(e) => F({ ...filters, account: e.target.value })}
                  >
                    <option value="">All journals</option>
                    {visitor && !firms && (
                      <option value="linked">Prop journal</option>
                    )}
                    <option value="backtest">Backtesting</option>
                    <option value="personal">Personal</option>
                    {accounts.map((a) => (
                      <option value={a.id} key={a.id}>
                        {accountName(a)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="row tools">
                <div className="date">
                  <CalendarDays />
                  <Select
                    label="Date range"
                    list={[
                      "All time",
                      "Last 7 days",
                      "Last 30 days",
                      "Last 90 days",
                      "Custom range",
                    ]}
                    value={period}
                    change={(v: string) => {
                      T(v);
                      F({ ...filters, from: "", to: "" });
                      if (v === "Custom range") M("Filters");
                    }}
                  />
                </div>
                <button onClick={() => M("Filters")}>
                  <SlidersHorizontal />
                  Filters {active || ""}
                </button>
                <button
                  hidden={visitor||privacy}
                  className="primary"
                  disabled={!!status}
                  onClick={() =>
                    A({
                      ...Object.fromEntries(
                        Object.entries(opts).map(([k, v]) => [k, v[0]]),
                      ),
                      ...defaults(filters.symbol || "XAUUSD"),
                      date: date(),
                      time: "",
                      result: "Open",
                      pair: "None",
                      smt: "None",
                      account:
                        filters.account === "backtest"
                          ? ""
                          : filters.account || "",
                      stage:
                        accounts.find((a) => a.id === filters.account)?.stage ||
                        "",
                    })
                  }
                >
                  <Plus />
                  Log trade
                </button>
              </div>
            </div>
            {!visitor && dash && !status && !privacy && (
              <div className="actions5 report7">
                <button onClick={()=>U("Profit summary")}>Profit summary</button>
                <button onClick={()=>U("Performance report")}>Performance report</button>
                <button onClick={() => U("Risk simulator")}>
                  Risk simulator
                </button>
                {!demo && (
                  <button onClick={() => U("Monthly goals")}>
                    Monthly goals
                  </button>
                )}
                <Monthly
                  Modal={Modal}
                  done={done}
                  filtered={!!active || period !== "All time"}
                  demo={demo}
                  privacy={privacy}
                />
              </div>
            )}
            {!privacy&&!visitor && page === "Journal" && (
              <div className="actions5">
                <button onClick={() => U("Strategy playbook")}>
                  Strategy playbook
                </button>
                {!privacy && (
                  <button
                    disabled={!done.length}
                    onClick={() => U("Trade replay")}
                  >
                    Trade replay
                  </button>
                )}
                <button onClick={() => U("Import & export")}>
                  Import & export
                </button>
                {!demo&&!privacy&&<button onClick={()=>U("Recycle bin")}>Recycle bin</button>}
                <button onClick={() => window.print()}>Save PDF</button>
              </div>
            )}
            {dash&&!privacy&&!status&&<Streak data={done}/>}
            {dash &&
              !privacy &&
              !visitor &&
              !demo &&
              real.some((x) => x.kind === "goal") && (
                <Goals
                  accounts={accounts}
                  label={accountLabel}
                  real={real}
                  save={persist}
                  trades={trades}
                />
              )}
            {status ? (
              <p>
                {status}{" "}
                {status !== "Loading…" && <button onClick={load}>Retry</button>}
              </p>
            ) : !rows.length ? (
              <section className="empty">
                <BookOpen />
                <h2>
                  {active || period !== "All time"
                    ? "No matching trades"
                    : "Your journal is empty"}
                </h2>
                {active || period !== "All time" ? (
                  <button onClick={reset}>Clear filters</button>
                ) : (
                  <p>Log your first trade to start tracking performance.</p>
                )}
              </section>
            ) : (
              <>
                {dash && (
                  <>
                    <div className="metrics">
                      {[
                        {
                          title: "Total trades",
                          value: a.n,
                          sub: (
                            <>
                              <em>{a.w} wins</em> ·{" "}
                              <em className="red">{a.l} losses</em>
                            </>
                          ),
                          Icon: Layers,
                          color: "#3278ec",
                          points: rows
                            .slice(-24)
                            .map(
                              (t) =>
                                rows.filter((x) => x.date === t.date).length,
                            ),
                        },
                        {
                          title: "Win rate",
                          value: a.count ? a.rate.toFixed(1) + "%" : "—",
                          sub:
                            a.count - a.w - a.l
                              ? a.count - a.w - a.l + " breakeven"
                              : a.count + " closed trades",
                          Icon: Target,
                          color: "#009e80",
                          points: series.map((t) => t.rate),
                        },
                        {
                          title: "Avg. risk-reward",
                          value: a.rr ? "1:" + a.rr.toFixed(2) : "—",
                          sub: "Planned R:R",
                          Icon: Scale,
                          color: "#8659e8",
                          points: series.map((t) => t.rr),
                        },
                        {
                          title: "Profit factor",
                          value:
                            a.pf === Infinity
                              ? "∞"
                              : a.hasLoss
                                ? a.pf.toFixed(2)
                                : "—",
                          sub: a.useUSD
                            ? "Net wins / losses · USD"
                            : "Wins / losses · known R",
                          Icon: TrendingUp,
                          color: "#ed9619",
                          points: series.map((t) => Math.min(12, t.pf)),
                        },
                      ].map(({ title, value, sub, Icon, color, points }) => (
                        <section key={title}>
                          <div className="row">
                            <span
                              className="ico"
                              style={{ color, background: color + "16" }}
                            >
                              <Icon />
                            </span>
                            {title}
                          </div>
                          <div className="number">{value}</div>
                          <small>{sub}</small>
                          {points.length > 1 && (
                            <Spark data={points} color={color} />
                          )}
                        </section>
                      ))}
                    </div>
                    <div className="split">
                      <section className="curve">
                        <div className="between">
                          <h2>Equity curve</h2>
                          <Select
                            label="Chart metric"
                            value={mode}
                            change={H}
                            list={["Cumulative R", "Trade R", "Earnings ($)"]}
                          />
                        </div>
                        <div className="row net">
                          <b
                            className={
                              (earnings ? total : a.sum) < 0 ? "red" : "green"
                            }
                          >
                            {!graph.length
                              ? "—"
                              : earnings
                                ? usd(total)
                                : R(a.sum)}
                          </b>
                          <small>
                            {earnings ? "Net trade P&L" : "Net return"} ·{" "}
                            {graph.length} of {done.length} closed trades
                          </small>
                        </div>
                        <div className="plot">
                          {!graph.length ? (
                            earnings ? (
                              "Add a closed trade with net P&L."
                            ) : (
                              "Add a stop loss to measure R, or choose Earnings ($)."
                            )
                          ) : (
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={graph}
                                margin={{
                                  top: 8,
                                  right: 22,
                                  left: 0,
                                  bottom: 0,
                                }}
                              >
                                <defs>
                                  <linearGradient id="fill" x2="0" y2="1">
                                    <stop
                                      stopColor="#13b797"
                                      stopOpacity={0.24}
                                    />
                                    <stop
                                      offset="1"
                                      stopColor="#13b797"
                                      stopOpacity={0.015}
                                    />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid
                                  vertical={false}
                                  stroke="#e3e9ef"
                                  strokeDasharray="4 4"
                                />
                                <XAxis
                                  tickLine={false}
                                  axisLine={false}
                                  dataKey="trade"
                                  tickFormatter={(i) => graph[i - 1]?.day}
                                  minTickGap={38}
                                  dy={9}
                                />
                                <YAxis
                                  width={earnings ? 78 : 48}
                                  tickLine={false}
                                  axisLine={false}
                                  tickFormatter={(v) =>
                                    earnings ? "$" + v : v + "R"
                                  }
                                />
                                <Tooltip
                                  labelFormatter={(i) =>
                                    graph[Number(i) - 1]?.day + " · #" + i
                                  }
                                  formatter={(v) => [
                                    earnings ? usd(Number(v)) : R(Number(v)),
                                    mode,
                                  ]}
                                />
                                <Area
                                  type="linear"
                                  dataKey="value"
                                  stroke="#00a486"
                                  strokeWidth={2.6}
                                  fill="url(#fill)"
                                  dot={(p: any) => (
                                    <circle
                                      key={p.index}
                                      cx={p.cx}
                                      cy={p.cy}
                                      r={p.index === graph.length - 1 ? 5 : 0}
                                      stroke="white"
                                      strokeWidth="2"
                                      fill="#00a486"
                                    />
                                  )}
                                  isAnimationActive={false}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          )}
                        </div>
                      </section>
                      {breakdownPanel}
                    </div>
                  </>
                )}
                {page === "Review" ? (
                  <>
                    {!privacy&&<ProfitSummary rows={done} demo={demo} filtered={!!active||period!=="All time"}/>}
                    {!privacy&&<EdgeView rows={done}/> }
                    <Compare done={done} privacy={privacy} />
                    <Weekly done={done} privacy={privacy} />
                    {!privacy&&<Insights done={done} open={(t:Trade)=>A(pool.find(x=>x.id===t.id)||null)} />}
                    <div className="split review">
                      {["Best-performing conditions", "Repeated mistakes"].map(
                        (title, i) => {
                          const items = i
                            ? breakdown(done, "mistake")
                                .filter((b) => b.name !== "None" && b.n >= 2)
                                .sort((x, y) => y.n - x.n)
                            : Object.keys(groups)
                                .filter((k) => k !== "mistake")
                                .flatMap((k) =>
                                  breakdown(done, k)
                                    .filter((b) => b.rated >= 3)
                                    .map((b) => ({
                                      ...b,
                                      name: groups[k] + " · " + b.name,
                                    })),
                                )
                                .sort(
                                  (x, y) =>
                                    y.sum / (y.rated || 1) -
                                    x.sum / (x.rated || 1),
                                )
                                .slice(0, 6);
                          return (
                            <section key={title}>
                              <h2>{title}</h2>
                              <p>
                                {i
                                  ? "Tagged at least twice · net R"
                                  : "Ranked by average R · 3+ closed trades"}
                              </p>
                              {!items.length && "No qualifying trades yet."}
                              {items.map((b) => (
                                <div className="between item" key={b.name}>
                                  <div>
                                    {b.name}
                                    <br />
                                    <small>
                                      {b.n} trades · {b.rate.toFixed(1)}% wins
                                    </small>
                                  </div>
                                  <b className={b.sum < 0 ? "red" : "green"}>
                                    {b.rated
                                      ? R(b.sum / (i ? 1 : b.rated))
                                      : "—"}
                                  </b>
                                </div>
                              ))}
                            </section>
                          );
                        },
                      )}
                    </div>
                    <section>
                      <div className="between">
                        <h2>Performance breakdown</h2>
                        {chooser}
                      </div>
                      <div className="scroll">
                        <table>
                          <thead>
                            <tr>
                              {[
                                group,
                                "Closed",
                                "Wins",
                                "Losses",
                                "Win rate",
                                "Avg. R:R",
                                "Profit factor",
                                "Net R",
                              ].map((v) => (
                                <th key={v}>{v}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {breakdown(rows, key).map((b) => (
                              <tr key={b.name}>
                                <td>{b.name}</td>
                                <td>{b.count}</td>
                                <td>{b.w}</td>
                                <td>{b.l}</td>
                                <td>
                                  {b.count ? b.rate.toFixed(1) + "%" : "—"}
                                </td>
                                <td>{b.rr ? "1:" + b.rr.toFixed(2) : "—"}</td>
                                <td>
                                  {b.pf === Infinity
                                    ? "∞"
                                    : b.hasLoss
                                      ? b.pf.toFixed(2)
                                      : "—"}
                                </td>
                                <td>{b.rated ? R(b.sum) : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p>
                        Win rate includes breakevens in closed trades. Planned
                        R:R includes open trades. R excludes trades without
                        stops. Profit factor uses net USD when all closed trades
                        have P&L, otherwise available R. Small samples can be
                        misleading.
                      </p>
                    </section>
                  </>
                ) : (
                  <section className="ledger" inert={privacy}>
                    <div className="between">
                      <h2>
                        {dash ? "Recent trades" : "All trades"}
                        {!dash && " (" + a.n + ")"}
                      </h2>
                      {dash ? (
                        <button className="plain" onClick={() => P("Journal")}>
                          View all trades
                        </button>
                      ) : (
                        <button hidden={visitor||privacy} onClick={exportRows}>
                          <Download />
                          Export CSV
                        </button>
                      )}
                    </div>
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Date",
                              "Symbol",
                              "Direction",
                              "TF",
                              "Session",
                              "Strategy",
                              "SMT pair",
                              "Setup",
                              ...(dash
                                ? []
                                : [
                                    "Journal",
                                    "Type",
                                    "Lots",
                                    "Entry",
                                    "SL",
                                    "TP",
                                    "Net $",
                                  ]),
                              "R:R",
                              "Result",
                              "Return",
                              "",
                            ].map((k) => (
                              k?<SortHeading key={k} name={k} sort={tableSort} set={sortTable} numeric={["Net $","Return","R:R","Lots","Entry","SL","TP"].includes(k)}/>:<th key="more"/>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sorted(dash?rows.slice(-5):rows,tableSort,(t,k)=>tradeValue(t,k,accountLabel))
                            .slice(0, dash ? 5 : printing ? undefined : visibleRows)
                            .map((t) => (
                              <tr
                                key={t.id}
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") A(t);
                                }}
                                onClick={() => A(t)}
                              >
                                <td>
                                  {fmt(t.date)}, {t.date.slice(0, 4)}{" "}{t.time&&<small className="timestamp13">{t.time}</small>}
                                  {t.image || t.exitShot?.image || t.link ? <Paperclip /> : null}
                                </td>
                                <td>
                                  <strong>{t.symbol}</strong>
                                </td>
                                <td>
                                  <span
                                    className={
                                      t.direction === "Long" ? "green" : "red"
                                    }
                                  >
                                    {t.direction === "Long" ? (
                                      <ArrowUpRight />
                                    ) : (
                                      <ArrowDownRight />
                                    )}{" "}
                                    {t.direction}
                                  </span>
                                </td>
                                <td>{t.tf}</td>
                                <td>{t.session}</td>
                                <td>{t.strategy || "—"}</td>
                                <td>{t.pair}</td>
                                <td>{t.setup}</td>
                                {!dash && (
                                  <>
                                    <td>
                                      {accountLabel(t.account)} {t.stage}
                                    </td>
                                    <td>{t.style}</td>
                                    <td>{t.lots || "—"}</td>
                                    {[t.entry, t.sl, t.tp].map((n) => (
                                      <td key={n}>
                                        {n == null
                                          ? "—"
                                          : n.toLocaleString("en-US", {
                                              minimumFractionDigits: 2,
                                              maximumFractionDigits: 8,
                                            })}
                                      </td>
                                    ))}
                                    <td>
                                      {t.result === "Open"
                                        ? "—"
                                        : t.net == null || t.net === ""
                                          ? "—"
                                          : Number(t.net).toFixed(2)}
                                    </td>
                                  </>
                                )}
                                <td>{t.rr ? "1:" + t.rr.toFixed(2) : "—"}</td>
                                <td>
                                  <span className={"badge " + t.result}>
                                    {t.result}
                                  </span>
                                </td>
                                <td
                                  className={
                                    t.r > 0 ? "green" : t.r < 0 ? "red" : ""
                                  }
                                >
                                  {t.result === "Open" || t.r == null
                                    ? "—"
                                    : R(t.r)}
                                </td>
                                <td>
                                  <ChevronRight />
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  {!dash&&rows.length>visibleRows&&<button onClick={()=>showRows(n=>n+100)}>Show more trades ({rows.length-visibleRows})</button>}
                  </section>
                )}
              </>
            )}
            {demo && (
              <p className="hint">
                <Info /> Sample trades are read-only. Logging a trade switches
                to your own journal.
              </p>
            )}
          </>
        )}
      </main>
      {tool && !visitor && (
        <Modal title={tool} close={() => U("")}>
          {tool==="Profit summary"?<ProfitSummary compact rows={done} demo={demo} filtered={!!active||period!=="All time"}/>:tool==="Performance report"?<Report10 name={user.name} summary={records(done)} scope={(demo?"Sample data":"Journal")+(active||period!=="All time"?" · Filtered":" · All journals")+(done.length?" · "+done[0].date+" to "+done[done.length-1].date:"")}/>:tool==="Recycle bin"?<Bin name={user.name} save={persist} label={accountLabel}/>:tool === "Risk simulator" ? (
            <Simulator
              accounts={demo ? [] : accounts}
              label={accountLabel}
              done={done}
            />
          ) : tool === "Monthly goals" ? (
            <Goals
              accounts={accounts}
              label={accountLabel}
              real={real}
              save={persist}
              trades={trades}
            />
          ) : tool === "Trade replay" ? (
            <Replay done={done} />
          ) : tool === "Strategy playbook" ? (
            <Library
              strategies={strategies}
              save={persist}
              close={() => U("")}
            />
          ) : (
            <Transfer
              accounts={accounts}
              rows={rows}
              real={real}
              name={user.name}
              csv={exportRows}
              reload={() => {
                load();
                reset();
              }}
              save={persist}
            />
          )}
        </Modal>
      )}
      {panel && (
        <Modal title="Filters" close={() => M("")}>
          <div className="grid filters">
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from" ? "From" : "To"}
                <input
                  type="date"
                  value={filters[k] || ""}
                  onChange={(e) => {
                    T("Custom range");
                    F({ ...filters, [k]: e.target.value });
                  }}
                />
              </label>
            ))}
            {!demo && (
              <label>
                Journal
                <select
                  value={filters.account || ""}
                  onChange={(e) => F({ ...filters, account: e.target.value })}
                >
                  <option value="">All</option>
                  {visitor && !firms && (
                    <option value="linked">Prop journal</option>
                  )}
                  <option value="backtest">Backtesting</option>
                  <option value="personal">Personal</option>
                  {accounts.map((a) => (
                    <option value={a.id} key={a.id}>
                      {accountName(a)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {["news","strategy", "before", "after", ...Object.keys(opts)].map((k) => (
              <label key={k}>
                {groups[k] || "Result"}
                <Select
                  label={groups[k] || "Result"}
                  list={[
                    "All",
                    ...new Set([
                      ...(opts[k] || []),
                      ...pool.map((t) => t[k]).filter(Boolean),
                    ]),
                  ]}
                  value={filters[k] || "All"}
                  change={(v: string) => F({ ...filters, [k]: v })}
                />
              </label>
            ))}
          </div>
          <footer>
            <button onClick={reset}>Reset</button>
            <button className="primary" onClick={() => M("")}>
              Show {a.n} trades
            </button>
          </footer>
        </Modal>
      )}
      {edit && (
        <Editor
          strategies={strategies}
          accounts={accounts}
          initial={edit}
          readonly={
            visitor ||
            (!!edit.id &&
              (demo ||
                accounts.some(
                  (a) => a.id === edit.account && a.stage !== edit.stage,
                )))
          }
          close={() => A(null)}
          save={async (fd: FormData, del: boolean) => {
            await persist(fd, del);
            setDemo(false);

            A(null);
            if (!edit.id && !prop) {
              reset();
              P("Dashboard");
            }
          }}
        />
      )}
    </>
  );
}
