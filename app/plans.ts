import { check } from "./logic";
import { date, type Trade } from "./model";
const urls: Record<string, string> = {
  r0: "https://ftmo.com/en/trading-objectives/",
  r1: "https://help.fundingpips.com/hc/en-us/articles/34501809112081-2-Step-Standard",
  r2: "https://help.fundingpips.com/hc/en-us/articles/34502027344017-2-Step-Pro",
  r3: "https://help.e8markets.com/en/articles/18310577-e8-classic-v-2",
  r4: "https://help.tradeify.co/en/articles/12853921-select-evaluation-accounts",
  r5: "https://help.tradeify.co/en/articles/10495915-growth-evaluation-accounts",
  r6: "https://the5ers.com/high-stakes/",
  r7: "https://the5ers.com/bootcamp/",
  r8: "https://the5ers.com/hyper-growth/",
  fn: "https://help.fundednext.com/en/articles/17255124-stellar-2-step-challenge",
  fx: "https://help.fundednext.com/en/articles/17252927-stellar-1-step-account",
  fl: "https://help.fundednext.com/en/articles/17253939-stellar-lite-account",
  af: "https://help.alphacapitalgroup.uk/en/articles/8420429-alpha-pro-8-10",
  ct: "https://citytradersimperium.com/2-step-challenge/",
  fu: "https://help.fundingpips.com/hc/en-us/articles/34501697434385-1-Step-Flex",
  t3: "https://help.tradeifyfx.co/en/articles/16974016-choosing-your-plan",
  e8: "https://help.e8markets.com/en/articles/11775980-e8-one",
  fpflex:
    "https://help.fundingpips.com/hc/en-us/articles/47835196271249-2-Step-Flex",
  uc: "https://help.fundingpips.com/hc/en-us/articles/51307058233361-FundingPips-Legacy-Rules",
  fxp: "https://fxify.com/blog/introducing-fxify-2-phase-pro/",
};
export const plans: Trade[] = [];
function add(
  firm: string,
  plan: string,
  ref: string,
  targets: number[],
  loss: number,
  daily: number,
  min: number,
  note: string,
  more: Trade = {},
) {
  plans.push({
    firm,
    plan,
    url: urls[ref],
    targets,
    loss,
    daily,
    min,
    note,
    mode: "Static",
    dayType: "Trading",
    consistency: 0,
    ...more,
  });
}
const fp = "FundingPips",
  e = "E8 Markets",
  tf = "Tradeify FX",
  five = "The5ers",
  f = "FundedNext",
  hi =
    "Use the higher of opening balance or equity for the daily baseline. Check the 30-day inactivity rule, news and weekend limits and reward cycle.";
add(
  fp,
  "2 Step Standard",
  "r1",
  [8, 5],
  10,
  5,
  3,
  hi + " The 3% daily option removes the day minimum.",
);
add(fp, "2 Step Standard · 3% add-on", "r1", [8, 5], 10, 3, 0, hi);
add(
  fp,
  "2 Step Pro",
  "r2",
  [6, 6],
  6,
  3,
  0,
  hi + " Older purchases may require one day. Check the swing add-on.",
);
add(
  fp,
  "1 Step Flex",
  "fu",
  [12],
  12,
  3,
  0,
  hi + " Check whether you bought the 2% or 3% daily option.",
);
add(
  fp,
  "2 Step Flex",
  "fpflex",
  [10, 8],
  12,
  4,
  1,
  "Check the dated agreement. Earlier terms differ. For the 95% option confirm the required profitable days and daily limit.",
);
add(
  fp,
  "Zero · legacy",
  "uc",
  [],
  5,
  3,
  0,
  "Pre-28 Sep 2026. Check the 7 profitable days in 30 requirement, floating risk and news limits. Enter the locked or trailing floor.",
  { mode: "Trailing" },
);
add(
  five,
  "High Stakes",
  "r6",
  [10, 5],
  10,
  5,
  3,
  "Count only eligible profitable days (at least 0.5% of initial balance). Check your Classic or New target and high-impact news window.",
  { dayType: "Profitable" },
);
add(
  five,
  "Hyper Growth",
  "r8",
  [10],
  6,
  3,
  0,
  "The daily pause differs from a full stop-out. Confirm reset time and stage size.",
  { soft: true },
);
add(
  five,
  "Bootcamp",
  "r7",
  [6, 6, 6],
  5,
  0,
  0,
  "Enter each new stage size. Funded terms change to 4% maximum loss and a 3% daily pause. Check stop requirements.",
  { fundLoss: 4, fundDaily: 3, soft: true },
);
add(
  e,
  "Classic v2",
  "r3",
  [8],
  4,
  2,
  0,
  "Use the higher opening equity or balance and fixed initial loss allowance. Verify payout minimum and purchased split.",
);
add(
  e,
  "Classic v2 · no daily limit",
  "r3",
  [8],
  4,
  0,
  0,
  "Confirm version. Older Classic agreements can have a different static loss limit.",
);
add(
  e,
  "Classic · custom legacy",
  "r3",
  [8],
  5,
  0,
  0,
  "Editable legacy example, not v2 pricing. Enter the actual target and limits from your agreement. The linked page covers v2 only.",
);
add(
  e,
  "One · custom",
  "e8",
  [6],
  6,
  4,
  0,
  "Match all three percentages to your order. Track the highest closed balance floor with its lock. Check performance consistency and payout limits.",
  { mode: "Trailing" },
);
add(
  "FTMO",
  "2-Step",
  "r0",
  [10, 5],
  10,
  5,
  4,
  "Use the midnight CE(S)T balance minus the fixed daily allowance. Check Standard vs Swing restrictions.",
);
add(
  "FTMO",
  "1-Step",
  "r0",
  [10],
  10,
  3,
  0,
  "Use the highest midnight balance for the trailing floor. Verify whether your agreement uses positive days or total profit for consistency.",
  { mode: "EOD trailing", consistency: 50 },
);
const trade =
  "Check 30-day inactivity, prohibited strategies and funding-stage payout conditions.";
add(
  tf,
  "Classic",
  "t3",
  [5, 10],
  10,
  3,
  0,
  trade + " The smaller target comes first.",
);
add(
  tf,
  "Daily",
  "t3",
  [10],
  4,
  0,
  0,
  trade + " Consistency applies in evaluation only.",
  { consistency: 50 },
);
add(
  tf,
  "2-Step Lite",
  "t3",
  [8, 5],
  4,
  0,
  0,
  trade + " Consistency applies in both phases.",
  { consistency: 50 },
);
add(
  tf,
  "Direct",
  "t3",
  [],
  6,
  3,
  0,
  "Enter the current trailing floor including its lock. Check consistency before a payout.",
  { mode: "Trailing", consistency: 20 },
);
for (const [i, n] of [25000, 50000, 100000, 150000].entries()) {
  add(
    "Tradeify Futures",
    "Select " + n / 1000 + "K",
    "r4",
    [6],
    ([1000, 2000, 3000, 4500][i] / n) * 100,
    0,
    3,
    "Evaluation only. For 30% consistency use 4 days. Check the 50% option, position cap and session close. Choose Flex or Daily on funding.",
    { capital: n, mode: "EOD trailing", consistency: 40 },
  );
  add(
    "Tradeify Futures",
    "Growth " + n / 1000 + "K",
    "r5",
    [6],
    ([1000, 2000, 3500, 5000][i] / n) * 100,
    ([600, 1250, 2500, 3750][i] / n) * 100,
    1,
    "Evaluation only. Daily loss pauses trading. Check the position cap, mandatory close and funded payout rules.",
    { capital: n, mode: "EOD trailing", soft: true },
  );
}
add(
  "Tradeify Futures",
  "Select 50K · 30%",
  "r4",
  [6],
  4,
  0,
  4,
  "Evaluation only. Verify position limits and funded payout policy.",
  { capital: 50000, mode: "EOD trailing", consistency: 30 },
);
const fn =
  "Check Quick Strike, news profits, forbidden strategies and purchased add-ons.";
add(f, "Stellar 2-Step", "fn", [8, 5], 10, 5, 5, fn);
add(f, "Stellar 1-Step", "fx", [10], 6, 3, 2, fn);
add(f, "Stellar Lite", "fl", [8, 4], 8, 4, 2, fn);
for (const n of [8, 10])
  add(
    "Alpha Capital",
    "Alpha Pro " + n + "%",
    "af",
    [n, 5],
    n,
    n / 2,
    3,
    "Use the balance-based daily limit. Check lot exposure and qualified account payout restrictions.",
  );
add(
  "City Traders Imperium",
  "2-Step",
  "ct",
  [10, 5],
  10,
  5,
  3,
  "Check your profitable-day definition. Daily loss uses a fixed allowance from the starting daily balance.",
  { dayType: "Profitable" },
);
add(
  "FXIFY",
  "2-Phase Pro",
  "fxp",
  [4, 8],
  8,
  4,
  3,
  "Verify payout cycle and account size. Do not apply these terms to Classic or Standard.",
);
add(
  "Custom",
  "Your agreement",
  "",
  [0],
  0,
  0,
  0,
  "Enter your purchased terms and any additional rules. Use zero daily loss for no daily limit.",
);
export function create(p = plans[0]): Trade {
  const capital = p.capital || 10000;
  return {
    ...p,
    kind: "account",
    capital,
    stage: p.targets.length ? "Phase 1" : "Funded",
    date: date(),
    checked: date(),
    balance: capital,
    equity: capital,
    days: 0,
    good: 0,
    history: [],
    status: "Active",
    verified: false,
    soft: !!p.soft,
  };
}
export function advance(a: Trade) {
  const next = +a.stage.slice(-1) + 1,
    funded = next > a.targets.length;
  const { history, ...record } = a;
  return {
    ...a,
    image: "",
    proofs: [],
    hasOpen: false,
    history: [
      ...history,
      {
        ...record,
        date: a.checked || date(),
        status: a.status === "Passed" ? "Passed" : "Completed",
        target: check(a).target,
      },
    ],
    stage: funded ? "Funded" : "Phase " + next,
    verified: false,
    flat: false,
    status: "Active",
    days: 0,
    good: 0,
    base: "",
    best: "",
    balance: a.capital,
    equity: a.capital,
    snapshotThrough: "",
    dayFloor: "",
    floor: "",
    checked: date(),
    ...(funded
      ? {
          min: 0,
          loss: a.fundLoss ?? a.loss,
          daily: a.fundDaily ?? a.daily,
          consistency: a.firm === "Tradeify FX" ? 0 : a.consistency,
        }
      : {}),
  };
}

export function transition(a: Trade, confirmed=false) {
  const r = check(a.status==="Passed"?{...a,status:"Active"}:a);
  if (r.flag === "Loss limit reached" || r.flag === "Daily limit reached")
    return { ...a, status: "Failed", failure: r.flag };
  if (
    confirmed && r.flag!=="Daily pause" && !r.missing && !a.hold && !r.funded &&
    !a.hasOpen &&
    (a.status === "Passed" || r.flag === "Targets met")
  )
    return advance(a);
  return a;
}
