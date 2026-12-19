export type Trade = Record<string, any>;
export const opts: Record<string, string[]> = {
  style: ["Scalp", "Intraday", "Swing", "Position"],
  orderType: ["Market", "Limit", "Stop", "Stop limit"],
  direction: ["Long", "Short"],
  tf: ["15m", "1h", "1m", "3m", "5m", "30m", "2h", "4h", "1D", "1W"],
  session: ["Asia", "London", "New York", "London / NY", "Other"],
  pair: ["XAGUSD", "XPTUSD", "None"],
  smt: ["Bullish", "Bearish", "Unconfirmed", "None"],
  bias: ["Bullish", "Bearish", "Neutral"],
  setup: [
    "Liquidity sweep",
    "FVG retracement",
    "Order block",
    "Break & retest",
    "SMT reversal",
    "Trend continuation",
    "Other",
  ],
  reason: [
    "Sweep of high / low",
    "Structure shift",
    "FVG reaction",
    "Order block reaction",
    "SMT divergence",
    "Retest",
    "Other",
  ],
  extra: [
    "None",
    "CISD",
    "MSS",
    "BOS",
    "Displacement",
    "FVG",
    "Order block",
    "Rejection candle",
    "Other",
  ],
  mistake: [
    "None",
    "Early entry",
    "Late entry",
    "Ignored bias",
    "No confirmation",
    "Tight stop",
    "Moved stop",
    "Early exit",
    "Overtrading",
    "Revenge trading",
    "FOMO",
    "Oversized position",
    "Other",
  ],
  result: ["Win", "Loss", "Breakeven", "Open"],
};
export const groups: Record<string, string> = {
  news: "News event",
  strategy: "Strategy",
  before: "Emotion before",
  after: "Emotion after",
  symbol: "Instrument",
  style: "Trade type",
  orderType: "Order type",
  session: "Session",
  tf: "Timeframe",
  pair: "SMT pair",
  setup: "Setup",
  reason: "Entry reason",
  bias: "Market bias",
  smt: "SMT confirmation",
  extra: "Extra confirmation",
  direction: "Direction",
  mistake: "Mistake",
};
export function stats(rows: Trade[]) {
  const planned = rows.filter((t) => t.rr > 0),
    done = rows.filter((t) => t.result !== "Open"),
    w = done.filter((t) => t.result === "Win").length,
    l = done.filter((t) => t.result === "Loss").length;
  let plus = 0,
    minus = 0,
    sum = 0;
  const useUSD =
    done.length > 0 && done.every((t) => t.net != null && t.net !== "");
  for (const t of done) {
    if (t.r != null) sum += t.r;
    const v = useUSD ? Number(t.net) : t.r;
    if (v > 0) plus += v;
    if (v < 0) minus -= v;
  }
  return {
    useUSD,
    hasLoss: minus > 0,
    n: rows.length,
    count: done.length,
    w,
    l,
    sum,
    rated: done.filter((t) => t.r != null).length,
    rate: done.length ? (w * 100) / done.length : 0,
    pf: minus ? plus / minus : plus ? Infinity : 0,
    rr: planned.length
      ? planned.reduce((s, t) => s + t.rr, 0) / planned.length
      : 0,
  };
}
export function date(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function examples() {
  let seed = 79;
  function pick(n: number) {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  }
  return Array.from({ length: 84 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor((83 - i) * 0.71));
    const t: Trade = {
      id: "demo" + i,
      date: date(d),
      time: ["08:30", "14:15", "19:00"][i % 3],
    };
    for (const k in opts) t[k] = opts[k][pick(opts[k].length)];
    t.symbol = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "NAS100"][
      i % 6
    ];
    t.session = opts.session[[0, 1, 1, 2, 2, 2, 3][pick(7)]];
    t.setup = opts.setup[pick(5)];
    t.strategy = ["Opening range", "Liquidity reversal", "Trend pullback"][
      i % 3
    ];
    t.reason = opts.reason[pick(5)];
    t.pair = opts.pair[pick(2)];
    t.smt = t.direction === "Long" ? "Bullish" : "Bearish";
    t.rr = [1.5, 2, 2.5, 3][pick(4)];
    t.r = pick(100) < (t.session === "London" ? 74 : 54) ? t.rr : -1;
    if (i % 19 === 1) t.r = 0;
    t.result = t.r > 0 ? "Win" : t.r < 0 ? "Loss" : "Breakeven";
    t.net = t.r * 50;
    t.mistake = t.r >= 0 ? "None" : opts.mistake[1 + pick(5)];
    t.entry = 2610 + Math.round(i * 0.9) + pick(1000) / 100;
    let risk = (2 + pick(5)) * (t.direction === "Long" ? 1 : -1);
    if (t.symbol === "GBPUSD" || t.symbol === "EURUSD") {
      t.entry = +(t.entry / 10000 + (t.symbol === "GBPUSD" ? 1 : 0.8)).toFixed(
        5,
      );
      risk /= 1000;
    }
    if (t.symbol === "USDJPY") {
      t.entry = +(t.entry / 100 + 121).toFixed(3);
      risk /= 10;
    }
    if (t.symbol === "NAS100") {
      t.entry += 18000;
      risk *= 10;
    }
    if (t.symbol !== "XAUUSD")
      t.pair = (
        {
          EURUSD: "GBPUSD",
          GBPUSD: "EURUSD",
          USDJPY: "DXY",
          NAS100: "SPX500",
        } as Trade
      )[t.symbol];
    t.sl = +(t.entry - risk).toFixed(5);
    t.tp = +(t.entry + t.rr * risk).toFixed(5);
    return t;
  }).sort(order);
}
export function order(a: Trade, b: Trade) {
  return ((a.closeDate || a.date) + (a.closeTime || a.time || "")).localeCompare((b.closeDate || b.date) + (b.closeTime || b.time || ""));
}
