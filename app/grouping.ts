import type {Trade} from "./model"

export const weekdays=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
export const dimensions=["Instrument","Weekday","Entry hour","Session","Strategy","Strategy × instrument","Instrument × weekday","Weekday × hour","Instrument × weekday × hour"]
const clean=(x:unknown)=>String(x??"").trim().replace(/\s+/g," ")
export const strategy=(t:Trade)=>clean(t.strategy)||clean(t.setup)||"Untagged"
export const symbol=(t:Trade)=>clean(t.symbol).toUpperCase()
export const hour=(t:Trade)=>{
 const m=/^([01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.exec(clean(t.time))
 return m?m[1].padStart(2,"0")+":00–"+m[1].padStart(2,"0")+":59":""
}
export const weekday=(t:Trade)=>weekdays[new Date((t.entryDate||t.date)+"T00:00:00Z").getUTCDay()]||""
export function category(t:Trade,group:string){
 const pair=symbol(t),day=weekday(t),time=hour(t)
 const parts:Record<string,string[]>={
 Instrument:[pair],Weekday:[day],"Entry hour":[time],Session:[clean(t.session)],Strategy:[strategy(t)],
 "Strategy × instrument":[strategy(t),pair],"Instrument × weekday":[pair,day],
 "Weekday × hour":[day,time],"Instrument × weekday × hour":[pair,day,time]}
 const fields=parts[group]||[]
 return fields.every(Boolean)?fields.join(" · "):""
}
export function ranked(rows:Trade[],group:string,unit:string){
 const map=new Map<string,{label:string,count:number,wins:number,sum:number,entries:Trade[]}>()
 for(const row of rows){
  if(row.result==="Open"||row.kind&&row.kind!=="trade")continue
  const v=row[unit]
  if(v==null||String(v).trim()===""||!Number.isFinite(+v))continue
  const label=category(row,group)
  if(!label)continue
  const id=label.toLowerCase()
  const x=map.get(id)??{label,count:0,wins:0,sum:0,entries:[] as Trade[]}
  x.count++;x.wins+=Number(row.result==="Win");x.sum+=+v;x.entries.push(row)
  map.set(id,x)
 }
 return Array.from(map.values(),x=>({...x,sum:+x.sum.toFixed(8),avg:x.sum/x.count,rate:x.wins/x.count*100})).sort((a,b)=>b.sum-a.sum||b.count-a.count||a.label.localeCompare(b.label))
}
export type Sort={key:string,desc:boolean}
const blank=(x:any)=>x==null||x===""||x==="—"||Number.isNaN(x)
export function sorted<T>(rows:T[],sort:Sort,get:(row:T,key:string)=>any){
 const dir=sort.desc?-1:1
 return [...rows].sort((a,b)=>{
  const x=get(a,sort.key),y=get(b,sort.key)
  if(blank(x)||blank(y))return +blank(x)-+blank(y)
  return dir*(typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"en",{numeric:true,sensitivity:"base"}))
 })
}
export function newsValue(t:Trade,k:string){
 if(k==="Time (IST)")return t.at
 if(k==="Currency")return t.currency
 if(k==="Impact")return ["Holiday","Low","Medium","High"].indexOf(t.impact)
 if(k==="Event")return t.title
 const s=clean(t[k.toLowerCase()]).replace(/,/g,"").replace("−","-")
 if(!s||s==="—")return null
 const m=/^([-+]?\d*\.?\d+)\s*([KMBT%]?)$/i.exec(s)
 return m?Number(m[1])*([1,1e3,1e6,1e9,1e12][" KMBT".indexOf(m[2].toUpperCase())]||1):s
}
export function tradeValue(t:Trade,k:string,account:(id:string)=>string){
 const fields:Record<string,string>={Symbol:"symbol",Direction:"direction",TF:"tf",Session:"session",Strategy:"strategy","SMT pair":"pair",Setup:"setup",Type:"style",Lots:"lots",Entry:"entry",SL:"sl",TP:"tp","Net $":"net","R:R":"rr",Result:"result",Return:"r"}
 if(k==="Date")return t.date+" "+(t.time||"")
 if(k==="Journal")return account(t.account)
 if(t.result==="Open"&&["Net $","Return"].includes(k))return null
 const v=t[fields[k]]
 return blank(v)?null:["Lots","Entry","SL","TP","Net $","R:R","Return"].includes(k)?+v:v
}
