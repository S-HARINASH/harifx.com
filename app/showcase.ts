import {accountLists} from "./accountBin"
import {records} from "./records"
import type {Trade} from "./model"
export const sources=["Backtesting","Personal","Prop firms"]
export function publicReport(all:Trade[],source:string,amounts:boolean){
 const rows=accountLists(all).active.filter(x=>(!x.kind||x.kind==="trade")&&x.result!=="Open"&&
  (source==="Personal"?x.account==="personal":source==="Backtesting"?!x.account:source==="Prop firms"&&x.account&&x.account!=="personal"))
 const r=records(rows)
 return {source,count:r.count,wins:r.w,losses:r.l,rate:r.rate,proof:rows.filter(x=>x.image||x.link||x.exitShot?.image).length,
  ...(amounts&&r.priced?{net:r.net,priced:r.priced}:{})}
}
