import type { Trade } from "./model";
export const dollars = (v: number) =>
  v.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const shift = (d: string, days: number) =>
  new Date(Date.parse(d + "T00:00:00Z") + 86400000 * days)
    .toISOString()
    .slice(0, 10);
export const monday = (d: string) =>
  shift(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
export function review(rows: Trade[]) {
  const cash = rows.filter(
    (t) => t.net !== "" && t.net != null && Number.isFinite(+t.net),
  );
  const misses = new Map<
    string,
    { label: string; count: number; priced: number; net: number }
  >();
  let all = 0,
    met = 0,
    disciplined = 0;
  for (const t of rows) {
    const problems = [t.mistake, t.violation];
    const rules: string[] = t.rulesList || [],
      ticks: number[] = t.ticks || [];
    if (rules.length) {
      all += rules.length;
      disciplined++;
      rules.forEach((x, i) => {
        if (ticks.includes(i)) met++;
        else problems.push(x);
      });
    }
    const seen = new Set<string>();
    for (const x of problems) {
      const label = x?.trim(),
        k = label?.toLowerCase();
      if (!k || k === "none" || k === "unspecified" || seen.has(k)) continue;
      seen.add(k);
      const v = misses.get(k) || { label, count: 0, net: 0, priced: 0 };
      v.count++;
      if (t.net != null && t.net !== "" && Number.isFinite(+t.net)) {
        v.net += Number(t.net);
        v.priced++;
      }
      misses.set(k, v);
    }
  }
  return {
    count: rows.length,
    cash: cash.length,
    net: cash.reduce((s, x) => s + Number(x.net), 0),
    discipline: all ? (100 * met) / all : null,
    disciplined,
    misses: [...misses.values()].sort(
      (a, b) => b.count - a.count || a.net - b.net,
    ),
  };
}
export function simulate(
  start: number,
  limit: number,
  risk: number,
  steps: number,
  sample: number[],
  trailing: boolean,
  seed = 73,
) {
  if (!(
    start > 0 &&
    limit > 0 &&
    limit <= start &&
    risk > 0 &&
    steps > 0 &&
    Number.isInteger(steps) &&
    steps <= 500 &&
    sample.length &&
    [start, limit, risk, ...sample].every(Number.isFinite)
  ))
    return null;
  const ends: number[] = [],
    draw: number[] = [],
    paths: number[][] = [];
  let breached = 0;
  const failures = Array<number>(steps + 1).fill(0);
  for (let i = 0; i < 1000; i++) {
    let bal = start,
      high = start,
      dd = 0;
    const path = [start];
    const draws = Array<number>(steps);
    for (let k = 0; k < steps; k++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      draws[k] = sample[Math.floor((seed / 4294967296) * sample.length)];
    }
    for (let j = 0; j < steps; j++) {
      bal += risk * draws[j];
      high = Math.max(high, bal);
      dd = Math.max(dd, high - bal);
      if (i < 18) path.push(bal);
      if (bal <= (trailing ? high : start) - limit + 1e-8) {
        breached++;
        failures[j + 1]++;
        break;
      }
    }
    if (i < 18) paths.push(path);
    ends.push(bal);
    draw.push(dd);
  }
  ends.sort((a, b) => a - b);
  draw.sort((a, b) => a - b);
  let alive = 1000;
  return {
    survival: failures.map((n) => (alive -= n) / 10),
    breached,
    median: (ends[499] + ends[500]) / 2,
    dd: draw[949],
    paths,
  };
}
