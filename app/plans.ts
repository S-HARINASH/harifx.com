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
  bg1: "https://blueguardian.com/faq/articles/18426782-1-step-standard-rules",
  bg2: "https://blueguardian.com/faq/articles/18426783-2-step-standard-rules",
  bgN1: "https://blueguardian.com/faq/articles/18426784-1-step-nano-rules",
  bgN2: "https://blueguardian.com/faq/articles/18426785-2-step-nano-rules",
  bright1: "https://help.brightfunded.com/en/articles/18450308-what-is-1-step-daily",
  bright2: "https://help.brightfunded.com/en/articles/18450311-what-is-2-step-bright",
  aqua1: "https://help.aquafunded.com/en/articles/15281183-1-step-standard",
  aqua2: "https://help.aquafunded.com/en/articles/15281226-2-step-standard",
  goat2: "https://help.goatfundedtrader.com/en/articles/13575348-2-step-goat-model",
  maven: "https://maventrading.com/pricing",
  ftp2: "https://help.fundedtradingplus.com/2-step-classic-program-information/",
  ftp1: "https://help.fundedtradingplus.com/1-step-express-program-information/",
  rock1: "https://help.fundingrock.com/en/articles/15787609-1-step-guide",
  rock2: "https://help.fundingrock.com/en/articles/15787621-2-step-guide",
  legTwo: "https://legionfunding.com/two-step",
  legOne: "https://legionfunding.com/one-step",
  legFast: "https://legionfunding.com/fast-track",
  legInstant: "https://legionfunding.com/instant-funding",
  legFlash: "https://legionfunding.com/instant-flash",
  ftmNitro: "https://www.fundedtradermarkets.com/faq/category/1-step-nitro-evaluation",
  ftmInfinity: "https://www.fundedtradermarkets.com/faq/category/1-step-infinity-evaluation",
  ftmPlus: "https://www.fundedtradermarkets.com/faq/category/2-step-plus-evaluation",
  ftmStandard: "https://www.fundedtradermarkets.com/faq/category/instant-funding",
  ftmPro: "https://www.fundedtradermarkets.com/faq/category/instant-funding-pro",
  ftmInstantPlus: "https://www.fundedtradermarkets.com/faq/category/instant-funding-plus",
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
  4,
  3,
  0,
  "Default terms. Match customized limits to your order. Enter the locked or trailing floor from peak closed balance. The 40% best-day rule starts at Performance.",
  { mode: "Trailing", fundConsistency: 40 },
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
  "Use the highest midnight balance for the trailing floor. Orders or mergers from 12 Oct 2026 use total closed profit. Earlier orders use the sum of profitable days.",
  { mode: "EOD trailing", consistency: 50, ftmoBasis: true },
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
  "Three days at +0.5% or more per phase and when funded. Check your payout cycle.",
  { dayType: "Profitable", qualifyPct: 0.5, fundMin: 3 },
);
add("Blue Guardian", "1 Step Standard", "bg1", [9], 6, 4, 3,
  "Earn at least 0.5% on each qualifying day, including three days per payout cycle. The trailing floor locks at starting balance after a 6% gain. Funded Guardian Shield applies at 2% floating loss. Check split and cycle add-ons.",
  { mode: "Trailing", dayType: "Profitable", qualifyPct: 0.5, fundMin: 3, split: 85, cycle: "Biweekly" });
add("Blue Guardian", "2 Step Standard", "bg2", [8, 4], 8, 4, 3,
  "Each qualifying day requires 0.5%, including three days per payout cycle. Funded Guardian Shield applies at 2% floating loss. Check split and cycle add-ons.",
  { dayType: "Profitable", qualifyPct: 0.5, fundMin: 3, split: 85, cycle: "Biweekly" });
add("Blue Guardian", "1 Step Nano", "bgN1", [10], 6, 4, 0,
  "The trailing floor locks at starting balance. The 50% consistency rule applies throughout. Funded withdrawals require five days of at least 0.5% each.",
  { mode: "Trailing", consistency: 50, qualifyPct: 0.5, fundMin: 5, fundDayType: "Profitable", split: 85, cycle: "Weekly" });
add("Blue Guardian", "2 Step Nano", "bgN2", [8, 5], 10, 3, 0,
  "Funded accounts have a 50% consistency rule and a payout cap of 2% of starting balance per cycle. Check your payout terms.",
  { fundConsistency: 50, split: 80, cycle: "Biweekly" });
add("BrightFunded", "1-Step Daily", "bright1", [10], 6, 3, 0,
  "The floor follows peak live equity until it reaches starting balance. Copy the current floor from your dashboard before assessing loss room.",
  { mode: "Trailing", cycle: "On demand" });
add("BrightFunded", "2-Step Bright", "bright2", [8, 5], 8, 4, 3,
  "Qualifying days require 0.5% net each. Use the higher opening balance or equity for daily loss. Check funded news restrictions. First reward after 14 days from the first funded trade.",
  { dayType: "Profitable", cycle: "Biweekly" });
add("AquaFunded", "1 Step Standard", "aqua1", [9], 6, 3, 3,
  "The floor follows the higher peak balance or equity. Check the daily reset at midnight UTC and enter both current floors. Count days earning at least 0.5%.",
  { mode: "Trailing", dayType: "Profitable", qualifyPct: 0.5 });
add("AquaFunded", "2 Step Standard", "aqua2", [8, 5], 8, 5, 3,
  "At midnight UTC, subtract 5% of starting capital from the higher balance or equity for the daily floor. Floating losses count. Each phase requires three days at +0.5% or more.",
  { dayType: "Profitable", qualifyPct: 0.5 });
add("Goat Funded Trader", "2 Step GOAT", "goat2", [8, 6], 10, 4, 3,
  "Check your Goat Guard version and floating loss setting. Payouts require four profitable days for purchases from 25 July 2026, three for earlier purchases.",
  { dayType: "Profitable", qualifyPct: 0.5, goatRules: true, fundMin: 4 });
const mavenNote = "Daily reset uses the higher balance or equity at midnight UTC. Check the ten-business-day payout schedule and the 60-second holding rule.";
add("Maven Trading", "1-Step Challenge", "maven", [8], 5, 3, 0,
  mavenNote + " Check the news window and current trailing floor.", { mode: "Trailing" });
add("Maven Trading", "2-Step Challenge", "maven", [8, 5], 8, 4, 3,
  mavenNote + " Check the news window and qualifying day threshold.", { dayType: "Profitable" });
add("Maven Trading", "2-Step OMO", "maven", [6, 8], 8, 4, 4,
  "Check the 180-day window and 2% maximum open risk. Verify the funded 150-second holding rule and 0.5% news profit cap. Daily reset uses the higher balance or equity at midnight UTC.",
  { dayType: "Profitable" });
add("Maven Trading", "3-Step Challenge", "maven", [3, 3, 3], 3, 2, 0,
  mavenNote + " Check the news window before trading.");
add("Maven Trading", "Instant Funding", "maven", [], 3, 2, 0,
  mavenNote + " Maximum open risk is 1%. Check the trailing floor before trading.",
  { mode: "Trailing", consistency: 20 });
add("Funded Trading Plus", "2-Step Classic", "ftp2", [7, 7], 8, 4, 0,
  "Consistency changes from 35% during evaluation to 50% when funded. The 3% symbol loss limit combines concurrent positions. Check the previous closing balance at 23:59 server time.",
  { consistency: 35, fundConsistency: 50 });
add("Funded Trading Plus", "1-Step Express", "ftp1", [10], 6, 4, 0,
  "The floor follows peak closed balance until it reaches starting balance. Check inactivity limits and the current daily floor.",
  { mode: "Trailing" });
add("FundingRock", "1-Step", "rock1", [10], 6, 3, 0,
  "Change the target to 8% if purchased. The trailing floor locks at starting balance. Funded consistency is 30%.",
  { mode: "Trailing", fundConsistency: 30 });
add("FundingRock", "2-Step", "rock2", [6, 6], 6, 3, 0,
  "Funded consistency is 30%. Check weekend holding add-ons and first reward eligibility after 14 days.",
  { fundConsistency: 30 });
const legion = "Legion Funding";
const legionRewards = { split: 80, cycle: "On demand" };
add(legion, "Two Step", "legTwo", [8, 5], 10, 4, 3,
  "Trade at least three days per phase. Funded accounts require five trading days. Check the $100 payout minimum.",
  { ...legionRewards, fundMin: 5 });
add(legion, "One Step", "legOne", [10], 6, 3, 4,
  "After evaluation the 6% limit trails and the minimum becomes five trading days. Enter the firm's current loss floor.",
  { ...legionRewards, fundMode: "Trailing", fundMin: 5 });
add(legion, "Fast Track", "legFast", [6], 5, 3, 0,
  "Record the activation fee after passing. The funded 5% limit trails. Verify any day requirements in your agreement.",
  { ...legionRewards, fundMode: "Trailing" });
add(legion, "Instant Funding", "legInstant", [], 5, 3, 0,
  "Check the 3% buffer and $100 payout minimum before requesting a reward. Enter the current trailing floor.",
  { ...legionRewards, mode: "Trailing", consistency: 20 });
add(legion, "Instant Flash", "legFlash", [], 4, 3, 0,
  "Check the separate 1% maximum risk per symbol. The account loss figures do not track open risk by symbol.",
  { split: 70, cycle: "Daily" });

const ftm = "Funded Trader Markets";
const ftmDays = { fundMin: 5, fundDayType: "Profitable" };
const ftmPayout = "Count five days with at least 0.5% profit each for payout eligibility.";
add(ftm, "1-Step Nitro", "ftmNitro", [10], 6, 4, 0,
  "Use the phase target as the consistency base during evaluation, then total profit once funded. The trailing floor locks at starting balance. " + ftmPayout,
  { ...ftmDays, mode: "Trailing", consistency: 50, fundConsistency: 45, targetBasis: true });
add(ftm, "1-Step Infinity", "ftmInfinity", [9], 3, 3, 0,
  "Check the progressive reward buffer. The 80% split rises to 85% at reward five and 90% from reward six. Update the split when eligible.",
  { split: 80, cycle: "On demand" });
add(ftm, "1-Step Infinity Plus", "ftmInfinity", [9], 3, 3, 0,
  "Fixed 80% split. Balance must be at least 1% above starting capital for a reward. Check the reward cap.",
  { split: 80, cycle: "On demand" });
add(ftm, "2-Step Plus", "ftmPlus", [8, 5], 10, 4, 3,
  "FAQ limits differ from the 3% daily and 8% overall shown on the product page. Confirm your agreement. Check the 1% floating loss rule and split add-on. " + ftmPayout,
  { ...ftmDays, split: 70 });
const instantRules = { mode: "Trailing", consistency: 15, dayType: "Profitable" };
add(ftm, "Instant Funding Standard", "ftmStandard", [], 5, 3, 5,
  "Enter the trailing floor based on highest balance. " + ftmPayout, instantRules);
add(ftm, "Instant Funding Pro", "ftmPro", [], 3, 3, 5,
  "The detailed FAQ specifies 3% daily, while its introduction says no daily limit. Verify your dashboard before use. " + ftmPayout, instantRules);
add(ftm, "Instant Funding Plus", "ftmInstantPlus", [], 6, 3, 5,
  "The trailing floor locks at starting balance after 6% profit. " + ftmPayout,
  { ...instantRules, split: 80 });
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
    good: p.qualifyPct ? "" : 0,
    history: [],
    status: "Active",
    verified: false,
    soft: !!p.soft,
  };
}
export function fundedTerms(a: Trade) {
  return {
    min: a.goatRules ? (a.date >= "2026-07-25" ? 4 : 3) : a.fundMin ?? 0,
    dayType: a.fundDayType ?? a.dayType,
    mode: a.fundMode ?? a.mode,
    loss: a.fundLoss ?? a.loss,
    daily: a.fundDaily ?? a.daily,
    consistency: a.fundConsistency ?? (a.firm === "Tradeify FX" ? 0 : a.consistency),
  };
}

export function findPlans(market: string, query: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");
  const key = normalize(query);
  return plans.filter(p => {
    const group = p.firm === "Custom" ? "Custom" :
      p.firm === "Tradeify Futures" ? "Futures" : "Forex & CFDs";
    return (market === "All markets" || market === group) &&
      ((key !== "ftm" && normalize(p.firm + p.plan).includes(key)) ||
        (p.firm === ftm && normalize("FTM" + p.plan).includes(key)) ||
        (p.firm === legion && normalize(p.firm + p.plan.replace("One", "1").replace("Two", "2")).includes(key)));
  });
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
    good: a.qualifyPct ? "" : 0,
    ...((a.qualifyPct || a.ftmoBasis) ? { countedDays: 0, positiveTotal: 0, journalBest: 0, cycleFrom: "", closedTotal: "" } : {}),
    base: "",
    best: "",
    balance: a.capital,
    equity: a.capital,
    snapshotThrough: "",
    dayFloor: "",
    floor: "",
    checked: date(),
    ...(funded ? fundedTerms(a) : {}),
  };
}

export function transition(a: Trade, confirmed=false) {
  const r = check(a.status==="Passed"?{...a,status:"Active"}:a);
  if (r.guard?.breached) return { ...a, status: "Failed", failure: "Floating loss limit reached" };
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
