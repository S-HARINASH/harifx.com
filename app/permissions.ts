import {accountLists} from "./accountBin";
import {records} from "./records";
export const sections = {
  journal: "Dashboard, journal and reviews",
  prop: "Prop accounts, payouts and costs",
  proof: "Screenshots, certificates and chart links",
};
export function grants(p: any): string[] {
  const keys:string[]=p.permissions?JSON.parse(p.permissions):Object.keys(sections);
  return keys.filter(k=>!k.startsWith("until:"));
}
export function expires(p:any):number{
  const marker=JSON.parse(p.permissions||"[]").find((k:string)=>k.startsWith("until:"));
  return marker?Number(marker.slice(6)):0;
}
export function permitted(p: any, rows: any[]) {
  if (p.role !== "visitor") return rows;
  rows=accountLists(rows).active;
  if(grants(p).includes("portfolio"))return [records(rows)];
  const access = grants(p),
    proof = access.includes("proof"),
    prop = access.includes("prop");
  return rows
    .filter((x) =>
      !x.kind || x.kind === "trade"
        ? access.includes("journal")
        : x.kind !== "goal" &&
          x.kind !== "strategy" &&
          prop &&
          (proof || !["proof", "certificate"].includes(x.kind)),
    )
    .map((x) => {
      const clean = proof
        ? { ...x }
        : JSON.parse(
            JSON.stringify(x, (k, v) =>
              ["image", "qr", "link", "proofs"].includes(k) ? undefined : v,
            ),
          );
      delete clean.proofHash;
      if (!prop && clean.account && clean.account !== "personal") {
        clean.account = "linked";
        delete clean.stage;
      }
      return clean;
    });
}
