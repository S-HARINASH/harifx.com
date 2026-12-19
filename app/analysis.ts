import type { Trade } from "./model";
export const extras = "closeDate closeTime originalSL highPrice lowPrice exitReason news eventAt currency impact newsAllowed newsNote".split(" ");
export const present = (n: unknown) => n != null && String(n).trim() !== "" && Number.isFinite(Number(n));
export function validDay(d: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
}
export function validateExtras(t: Trade) {
  if (t.closeDate && (!validDay(t.closeDate) || t.closeDate < (t.entryDate||t.date) ||
    (t.closeDate === (t.entryDate||t.date) && t.closeTime && t.time && t.closeTime < t.time)))
    return "Closing date and time must follow entry.";
  if (t.closeTime && (!t.closeDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.closeTime))) return "Supply a close date and valid time.";
  if (t.originalSL && (!(+t.originalSL>0) || (+t.entry-+t.originalSL)*(t.direction==="Long"?1:-1)<=0)) return "Original stop must be on the risk side of entry.";
  if (t.highPrice || t.lowPrice) {
    const end = +t.exit || +t.entry;
    if (!(+t.lowPrice>0 && +t.lowPrice<=Math.min(+t.entry,end) && +t.highPrice>=Math.max(+t.entry,end) && present(t.highPrice)))
      return "Enter both extremes covering entry and actual exit.";
  }
  if (t.eventAt && !Number.isFinite(Date.parse(t.eventAt))) return "Invalid event time.";
  return "";
}
export function excursion(t:Trade) {
  if (!t.highPrice || !t.lowPrice || validateExtras(t) || t.result==="Open") return null;
  const long=t.direction==="Long", e=+t.entry;
  const adverse=long?e-t.lowPrice:t.highPrice-e, favorable=long?t.highPrice-e:e-t.lowPrice;
  const risk=Math.abs(e-Number(t.originalSL||t.sl||e));
  const multiplier=t.pip>0 && t.pv>0 && t.lots>0?t.lots*t.pv/t.pip:0;
  const captured=+t.exit>0?(t.exit-e)*(long?1:-1):null;
  return {mae:risk?-adverse/risk:null,mfe:risk?favorable/risk:null,
    maeUSD:multiplier?-adverse*multiplier:null,mfeUSD:multiplier?favorable*multiplier:null,
    efficiency:captured!=null && favorable?100*captured/favorable:null,
    surrendered:captured!=null && multiplier?(favorable-captured)*multiplier:null};
}
export function minutes(day:string,time:string,stamp:string) {
  if (!day || !time || !stamp) return null;
  const diff=(Date.parse(stamp+"Z")-Date.parse(day+"T"+time+"Z"))/60000;
  return Number.isFinite(diff)?Math.round(diff):null;
}
export function recovery(rows: Trade[],key="net") {
  let total=0,peak=0,max=0,trough=0,count=0,peakDay="",longest=0,active=0;
  const history:{start:string,end:string,depth:number,days:number}[]=[];
  const elapsed=(d:string)=>Math.max(0,(Date.parse(d)-Date.parse(peakDay))/86400000);
  for(const t of rows){
    if(t.result==="Open" || !present(t[key]))continue;
    count++;peakDay ||= t.date;
    total+=Number(t[key]);
    if(total>=peak-1e-8){
      if(trough>0){
        history.push({start:peakDay,end:t.date,depth:trough,days:elapsed(t.date)});
        longest=Math.max(longest,elapsed(t.date));
      }
      peak=total;peakDay=t.date;trough=0;active=0;
    }else{
      trough=Math.max(trough,peak-total);max=Math.max(max,trough);active=elapsed(t.date);
    }
  }
  return {total,peak,max,count,remaining:peak-total,percent:trough?100*(1-(peak-total)/trough):null,
    active,longest,history,factor:max?total/max:null};
}
export function changeForAccount(t: Trade|undefined,a:Trade) {
  if(!t || t.account!==a.id || t.stage!==a.stage || t.result==="Open" || t.inSnapshot) return 0;
  const day=t.closeDate||t.date;
  if(a.snapshotThrough && day<=a.snapshotThrough)return 0;
  return Number(t.net)||0;
}
