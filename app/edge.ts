import {minutes,present} from "./analysis"
import {strategy,symbol} from "./grouping"
import {order,type Trade} from "./model"
import {check,sizing} from "./logic"

export const sections15=["Strategy","Strategy × instrument","Session","SMT confirmation","Mistake","Emotion before","Emotion after","Holding time","After losses","High-impact news"]
export function edgeGroups(data:Trade[],dimension:string){
 const groups=new Map<string,Trade[]>(),runs=new Map<string,number>()
 for(const t of [...data].filter(t=>t.result!=="Open").sort(order)){
  const key=JSON.stringify([t.account||"",t.stage||""])
  const run=runs.get(key)||0
  runs.set(key,t.result==="Loss"?run+1:0)
  const date=t.entryDate||t.date
  const duration=minutes(date,t.time,t.closeDate&&t.closeTime?t.closeDate+"T"+t.closeTime:"")
  const event=t.impact==="High"?minutes(date,t.time,t.eventAt):null
  const label=({
   Strategy:strategy(t),"Strategy × instrument":strategy(t)+" · "+symbol(t),
   Session:t.session,
   "SMT confirmation":!t.smt||t.smt==="Unspecified"?null:["Bullish","Bearish"].includes(t.smt)?"Confirmed":t.smt==="None"?"No SMT":"Unconfirmed",
   Mistake:t.mistake, "Emotion before":t.before,"Emotion after":t.after,
   "Holding time":duration==null||duration<0?null:duration<5?"Under 5 min":duration<15?"5–14 min":duration<60?"15–59 min":duration<240?"1–4 h":"4 h or more",
   "After losses":run===0?"No previous loss":run===1?"After 1 loss":run===2?"After 2 losses":"After 3+ losses",
   "High-impact news":event==null?null:event===0?"At release":Math.abs(event)>30?"Over 30 min away":event>0?"1–30 min before":"1–30 min after"
  } as Record<string,any>)[dimension]
  if(!label||label==="Unspecified"||!present(t.net))continue
  if(!groups.has(label))groups.set(label,[])
  groups.get(label)!.push(t)
 }
 return [...groups].map(([label,entries])=>{
  const totals=entries.map(t=>+t.net),n=entries.length
  const net=totals.reduce((s,x)=>s+x,0),loss=-totals.reduce((s,x)=>s+Math.min(0,x),0)
  const days=new Map<string,number>()
  for(const t of entries){const d=t.closeDate||t.date;days.set(d,(days.get(d)||0)+Number(t.net))}
  return {label,n,net,loss,avg:net/n,win:totals.filter(x=>x>0).length/n*100,days:days.size,positive:[...days.values()].filter(x=>x>0).length}
 }).sort((a,b)=>b.net-a.net)
}
export function riskReview(a:Trade,t:Trade){
 const r=check(a),calc=sizing(t)
 const total=r.remaining,day=r.dayLeft
 const risk=t.sl>0&&t.entry>0&&calc.value>0&&t.lots>0&&t.pip>0?
  Math.abs(t.entry-t.sl)/t.pip*calc.value*t.lots+Math.abs(t.commission==null||t.commission===""?(+t.fee||0)*t.lots:+t.commission)+Math.max(0,-t.swap||0):null
 const room=Math.min(total??Infinity,day??Infinity)
 const low=(total!==null&&total<=a.capital*a.loss/400)||(day!==null&&day<=a.capital*a.daily/400)
 return {risk,room,low,missing:total===null||(+a.daily>0&&day===null),breach:room<=1e-5||(risk!=null&&room-risk<=1e-5)}
}
export function duplicate(a:Trade,b:Trade){
 if((a.kind&&a.kind!=="trade")||(b.kind&&b.kind!=="trade")||(a.account||"")!==(b.account||""))return false
 if(a.ticket&&b.ticket)return String(a.ticket).trim()===String(b.ticket).trim()
 return symbol(a)===symbol(b)&&a.date===b.date&&(a.time||"")===(b.time||"")&&a.direction===b.direction&&+a.entry===+b.entry&&+(a.lots||0)===+(b.lots||0)&&+(a.exit||0)===+(b.exit||0)
}
