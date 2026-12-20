import {present} from "./analysis";
import type { Trade } from "./model";
export const symbols =
  "XAUUSD EURUSD GBPUSD USDJPY USDCHF USDCAD AUDUSD NZDUSD EURJPY EURGBP EURCHF EURAUD EURCAD EURNZD GBPJPY GBPCHF GBPAUD GBPCAD GBPNZD AUDCAD AUDCHF AUDJPY AUDNZD CADCHF CADJPY CHFJPY NZDCAD NZDCHF NZDJPY USDZAR USDSGD USDMXN USDTRY USDHKD USDCNH XAGUSD XPTUSD XPDUSD BTCUSD ETHUSD NAS100 US30 SPX500 DE40 UK100 JP225 AUS200 USOIL XTIUSD XBRUSD DXY ES MES NQ MNQ GC MGC".split(
    " ",
  );
export function defaults(s: string) {
  const fx =
    /^(EUR|GBP|USD|CHF|AUD|NZD|CAD|JPY|SGD|ZAR|MXN|TRY|HKD|CNH){2}$/.test(s);
  const pip = fx
    ? s.endsWith("JPY")
      ? 0.01
      : 0.0001
    : s === "XAGUSD"
      ? 0.001
      : s.startsWith("X")
        ? 0.01
        : 1;
  return {
    symbol: s,
    pip,
    pv: s === "XAUUSD" ? 1 : fx && s.endsWith("USD") ? 10 : "",
    step: ["ES", "MES", "NQ", "MNQ", "GC", "MGC"].includes(s) ? 1 : 0.01,
  };
}
export function sizing(t: Trade, distanceOverride?:number) {
  const distance = distanceOverride ?? (t.entry > 0 && t.sl > 0 ? Math.abs(t.entry - t.sl) : 0),
    pips = t.pip > 0 ? distance / t.pip : 0;
  const value =
    t.usdBaseUnits>0 && /^USD[A-Z]{3}$/.test(t.symbol) && t.sl>0 ? t.usdBaseUnits*t.pip/t.sl : Number(t.pv) ||
    (/^USD[A-Z]{3}$/.test(t.symbol) && t.entry > 0
      ? (100000 * t.pip) / (t.sl>0?+t.sl:+t.entry)
      : 0);
  const cost = pips * value + (+t.fee || 0),
    budget = t.riskMode === "Percent" ? (t.capital * t.riskPct) / 100 : +t.cash;
  const size =
    (+t.fee || 0) >= 0 &&
    t.pip > 0 &&
    pips &&
    value > 0 &&
    cost > 0 &&
    budget > 0 &&
    t.step > 0
      ? +(Math.floor(budget / cost / t.step + 1e-9) * t.step).toFixed(8)
      : null;
  return { pips, value, size, cost, budget };
}
export function parseImage(text: string, kind: string) {
  const z: Trade = {},
    src = text.toUpperCase().replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1");
  const num = (k: string, pat: string) => {
    const m = src.match(
      new RegExp(
        "(?:^|[^A-Z])(?:" +
          pat +
          ")(?:[ \\t]*(?:PRICE|LEVEL|USD|SIZE))?[ \\t:$=|#-]*?(-?\\d+(?:\\.\\d+)?)",
        "m",
      ),
    );
    if (m) z[k] = +m[1];
  };
  const d = src.match(/\b(20\d\d)[.\/-](\d\d)[.\/-](\d\d)\b/);
  if (d) z.date = d.slice(1).join("-");
  if (kind === "account") {
    if (historyScreen(src)) return {};
    num("balance", "(?:CURRENT )?BALANCE");
    num("equity", "(?:CURRENT )?EQUITY");
    num("capital", "ACCOUNT SIZE|INITIAL BALANCE|STARTING BALANCE");
    num("days", "TRADING DAYS");
    num("best", "BEST DAY");
    num("floor", "OVERALL LOSS LEVEL|MAX LOSS LEVEL|DRAWDOWN FLOOR");
    num("dayFloor", "DAILY LOSS LEVEL|DAILY LOSS FLOOR");
    num("good", "PROFITABLE DAYS");
    if (!(z.balance > 0) || (!z.equity && !/CURRENT BALANCE/.test(src)))
      delete z.balance;
  } else if (kind === "payout") {
    num("amount", "AMOUNT|PAYOUT|REWARD|PAID");
    if (!z.amount) {
      const m = src.match(/\$\s*([\d.]+)/);
      if (m && +m[1]) z.amount = +m[1];
    }
  } else {
    const pair = src
      .replace(/([A-Z]{3})[ /]([A-Z]{3})\b/g, "$1$2")
      .match(new RegExp("\\b(" + symbols.join("|") + ")[.a-zA-Z]*\\b"));
    if (pair) Object.assign(z, defaults(pair[1]));
    const side = src.match(/\b(BUY|SELL|LONG|SHORT)\b/);
    if (side) z.direction = /BUY|LONG/.test(side[1]) ? "Long" : "Short";
    const time = src.match(/\b([01]\d|2[0-3]):[0-5]\d\b/);
    if (time) z.time = time[0];
    num("commission", "COMMISSION");
    if (z.commission != null) z.commission = Math.abs(z.commission);
    num("swap", "SWAP");
    num("entry", "ENTRY|OPEN PRICE|ENTRY PRICE");
    num("sl", "STOP LOSS|STOPLOSS|S/?L");
    num("tp", "TAKE PROFIT|TAKEPROFIT|T/?P");
    num("lots", "LOTS?|VOLUME");
    num("net", "NET P&L|P&L|PNL|NET PROFIT");
    num("exit", "EXIT|CLOSE PRICE");
    const lot = src.match(/(?:BUY|SELL)\s+(\d+\.\d+)\b/);
    if (lot && !z.lots) z.lots = +lot[1];
    const prices = src.match(/(\d+\.\d+)\s*(?:→|->|➜)\s*(\d+\.\d+)/);
    if (prices) {
      z.entry = +prices[1];
      z.exit = +prices[2];
    }
    if (z.entry && z.sl && !z.direction)
      z.direction = z.entry > z.sl ? "Long" : "Short";
    const tf = src.match(/\b(M1|M3|M5|M15|M30|H1|H2|H4|D1|W1)\b/);
    if (tf)
      z.tf =
        tf[1].slice(1) +
        ("MH".includes(tf[1][0]) ? tf[1][0].toLowerCase() : tf[1][0]);
    if (z.entry && z.sl && z.exit && z.direction && z.entry !== z.sl)
      z.result =
        z.entry === z.exit
          ? "Breakeven"
          : z.exit > z.entry === (z.direction === "Long")
            ? "Win"
            : "Loss";
    if (z.net != null || z.actual != null) {
      let n = z.net ?? z.actual;
      z.result = n > 0 ? "Win" : n < 0 ? "Loss" : "Breakeven";
    }
  }
  return z;
}
// Group by the recorded firm closing date, including commissions and swaps in net.
export function dailyMetrics(a: Trade, entries: Trade[]) {
  if (!a.qualifyPct && !a.ftmoBasis) return {};
  const totals = new Map<string, number>();
  for (const t of entries) {
    const day = t.closeDate || t.date;
    if (t.result === "Open" || !day || !present(t.net) ||
        (a.stage === "Funded" && a.cycleFrom && day < a.cycleFrom)) continue;
    totals.set(day, (totals.get(day) || 0) + Math.round(+t.net * 100));
  }
  let countedDays = 0, positiveTotal = 0, journalBest = 0;
  for (const net of totals.values()) {
    if (a.qualifyPct && net >= +a.capital * a.qualifyPct) countedDays++;
    positiveTotal += Math.max(0, net);
    journalBest = Math.max(journalBest, net);
  }
  return { countedDays, positiveTotal: positiveTotal / 100, journalBest: journalBest / 100 };
}

export function goatGuard(a: Trade) {
  if (!a.goatRules || (!a.hardFloating && a.stage !== "Funded")) return null;
  const modern = a.date >= "2026-12-02";
  const pct = a.hardFloating || modern ? 1 : 2;
  const hits = Number(a.guardHits || 0);
  const breachAt = a.hardFloating ? 1 : modern ? 4 : 2;
  const breached = hits >= breachAt;
  const split = breached ? null : hits ? (modern ? [60,40,20][hits-1] : 50) : null;
  return { pct, limit: +a.capital * pct / 100, hits, breachAt, breached, split };
}

export function check(a: Trade) {
  const guard = goatGuard(a);
  const start = +a.capital,
    b = Number(a.balance),
    eq = a.equity !== "" && a.equity != null ? +a.equity : b;
  const funded = a.stage === "Funded",
    idx = +a.stage.slice(-1) - 1;
  const target = funded ? 0 : (start * Number(a.targets[idx])) / 100,
    profit = b - start;
  const max =
    a.mode === "Static"
      ? start * (1 - a.loss / 100)
      : present(a.floor)
        ? +a.floor
        : null;
  const daily = +a.daily
    ? present(a.dayFloor)
      ? +a.dayFloor
      : null
    : null;
  const incomplete = !present(a.balance) || !present(a.equity) || !(start>0) || !present(a.loss);
  const remaining = max == null || incomplete || !present(max) ? null : Math.min(eq, b) - max,
    dayLeft = daily == null || incomplete || !present(daily) ? null : eq - daily;
  const legacy = a.ftmoBasis && a.date < "2026-10-12" && !(a.mergeDate >= "2026-10-12");
  const basis = a.ftmoBasis ? (legacy ? (present(a.base) ? +a.base : a.positiveTotal) : present(a.closedTotal) ? +a.closedTotal : profit)
    : a.targetBasis && !funded ? target : a.base;
  const best = a.ftmoBasis && !present(a.best) ? a.journalBest : a.best;
  const ratio =
    a.consistency && best > 0 && basis > 0 ? (best / basis) * 100 : null;
  const meets =
    !+a.consistency || (ratio != null && ratio <= +a.consistency + 1e-8);
  const days = (a.dayType === "Trading" ? +a.days : a.qualifyPct && !present(a.good) ? a.countedDays : +a.good) || 0;
  const missing = incomplete || remaining == null || (+a.daily>0 && dayLeft==null);
  const flag = guard?.breached ? "Floating loss limit reached" :
    a.status && a.status !== "Active"
      ? "Tracked · " + a.status
      : remaining !== null && remaining <= 0.00001
        ? "Loss limit reached"
        : dayLeft !== null && dayLeft <= 0.00001
          ? a.soft
            ? "Daily pause"
            : "Daily limit reached"
          : missing
            ? "Update required"
            : funded
              ? "Funded"
              : target > 0 && profit >= target - 1e-6
                ? days < +a.min
                  ? "More days required"
                  : !meets
                    ? "Check consistency"
                    : a.hold
                      ? "On hold"
                      : a.hasOpen
                        ? "Open positions"
                        : "Targets met"
                : "In progress";
  return {
    flag, guard, legacy, basis, best,
    max,
    profit,
    remaining,
    dayLeft,
    target,
    ratio,
    meets,
    days,
    funded,
    missing,
  };
}
export const cents = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;
export function settle(t: Trade) {
  const dir = t.direction === "Long" ? 1 : -1;
  const basis = t.originalSL ? {...t,sl:t.originalSL} : t;
  const { value, cost } = sizing(basis);
  const price =
    Number(t.exit) ||
    (t.result === "Win"
      ? +t.tp
      : t.result === "Loss"
        ? +t.sl
        : t.result === "Breakeven"
          ? +t.entry
          : 0);
  const calc = t.lots > 0 && price > 0 && t.entry > 0 && value > 0 && t.pip > 0;
  const units=t.usdBaseUnits>0?+t.usdBaseUnits:!+t.pv?100000:0
  const exitValue=units && /^USD[A-Z]{3}$/.test(t.symbol) && price>0 ? units*t.pip/price:value;
  const gross = calc
    ? cents(((price - t.entry) * dir * exitValue * t.lots) / t.pip)
    : null;
  const commission =
    t.commission !== "" && t.commission != null
      ? Math.abs(+t.commission)
      : cents((+t.fee || 0) * (+t.lots || 0));
  const net = t.manualNet
    ? t.net
    : gross == null
      ? ""
      : cents(gross - commission + (+t.swap || 0));
  const closed = net !== "" && net != null;
  const result = closed
    ? +net > 0
      ? "Win"
      : +net < 0
        ? "Loss"
        : "Breakeven"
    : t.exit && t.entry
      ? (t.exit - t.entry) * dir > 0
        ? "Win"
        : +t.exit === +t.entry
          ? "Breakeven"
          : "Loss"
      : t.result;
  const risk = t.entry > 0 && basis.sl > 0 ? Math.abs(t.entry - basis.sl) : 0;
  const riskUSD = value>0 && t.pip>0 && t.lots>0 ? risk/t.pip*value*t.lots+commission : 0
  const realized =
    risk && closed && riskUSD>0
      ? +net / riskUSD
      : risk && price
        ? ((price - t.entry) * dir) / risk
        : 0;
  return { gross, net, commission, result, realized };
}
export function historyScreen(src: string) {
  return /POSITIONS[ \t]+ORDERS|ALL SYMBOLS|\bHISTORY\b|DEPOSIT[\s.:]+[-\d]|(?:BUY|SELL)\s*\d+\.\d+|COMMISSION[\s.:]+[-\d][\s\S]*BALANCE/i.test(
    src,
  );
}
export function tickets(raw: string) {
  const src = raw
    .toUpperCase()
    .replace(/[−–“]/g, "-")
    .replace(/(\d)[ ,](?=\d{3}\.\d)/g, "$1");
  const matches = [
    ...src.matchAll(
      /^\s*([A-Z0-9]{2,12})(?:[.][A-Z0-9]+)?[,;:\s]+(BUY|SELL)\s*(\d+\.\d+)/gm,
    ),
  ];
  return matches.map((m, i) => {
    const body = src.slice(m.index!, matches[i + 1]?.index).trim();
    const lines = body.split("\n"),
      prices = lines[1]?.match(/\d+\.\d+/g) || [];
    const open = body.match(
      /OPEN\s*:?\s*(20\d\d)[ .\/-](\d\d)[ .\/-](\d\d)\s+(\d\d:\d\d)/,
    );
    const d =
      open || body.match(/(20\d\d)[ .\/-](\d\d)[ .\/-](\d\d)\s+(\d\d:\d\d)/);
    const part = (r: RegExp) => body.match(r)?.[1] || "";
    const t: Trade = {
      ...defaults(m[1]),
      direction: m[2] === "BUY" ? "Long" : "Short",
      lots: +m[3],
      entry: prices[0] || "",
      exit: prices[1] || "",
      sl: part(/S\s*[/I1|]?\s*L\s*:?\s*(\d+\.\d+)/),
      tp: part(/T\s*[/I1|]?\s*P\s*:?\s*(\d+\.\d+)/),
      commission: part(/COMMISSION\s*:?\s*[-+]?(\d+\.\d+)/),
      swap: part(/SWAP\s*:?\s*([-+]?\d+\.\d+)/),
      ticket: part(/(?:#|^4)(\d{6,})\s+OPEN/m),
      actual: "",
      net: "",
      manualNet: false,
      result: "Open",
    };
    if (d) {
      t.date = d.slice(1, 4).join("-");
      t.time = d[4];
    }
    return t;
  });
}
