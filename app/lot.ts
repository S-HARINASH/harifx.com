import type {Trade} from "./model"
import {sizing} from "./logic"
const futures:Record<string,number[]>={
 ES:[.25,50],MES:[.25,5],NQ:[.25,20],MNQ:[.25,2],GC:[.1,100],MGC:[.1,10]
}
const cfd:Record<string,number>={XAUUSD:100,XAGUSD:5000,XPTUSD:100,XPDUSD:100,BTCUSD:1,ETHUSD:1,NAS100:1,US30:1,SPX500:1,UK100:1,DE40:1,JP225:1,AUS200:1,DXY:1,USOIL:1000,XTIUSD:1000,XBRUSD:1000}
export function spec(symbol:string):Trade{
 const fx=/^(EUR|GBP|USD|CHF|AUD|NZD|CAD|JPY|SGD|ZAR|MXN|TRY|HKD|CNH){2}$/.test(symbol)
 const future=futures[symbol],quote=fx?symbol.slice(-3):({UK100:"GBP",DE40:"EUR",JP225:"JPY",AUS200:"AUD"} as Record<string,string>)[symbol]||"USD"
 const pip=fx?(quote==="JPY"?.01:.0001):future?.[0]??(symbol==="XAGUSD"?.001:/^(X|USOIL|BTC|ETH)/.test(symbol)?.01:1)
 return {symbol,fx,quote,future:!!future,pip,point:fx?pip/10:pip,units:fx?100000:future?.[1]??cfd[symbol]??"",step:future?1:.01,min:future?1:.01,max:"",manual:"",rate:"",fee:0,feeMode:"Round trip",check:"",tp:"",entry:"",sl:"",distance:""}
}
export function plan(t:Trade,autoRate?:number){
 const sign=t.direction==="Long"?1:-1,entry=+t.entry
 const scale=t.mode==="Pips"?+t.pip:t.mode==="Points"?+t.point:1
 const gap=t.mode==="Price"?(entry>0&&t.sl>0?+((entry-t.sl)*sign).toFixed(12):0):+t.distance*scale
 const sl=t.mode==="Price"?+t.sl:entry>0?+(entry-sign*gap).toFixed(10):null
 const baseUSD=t.fx&&t.symbol.startsWith("USD")
 const conversion=t.quote==="USD"?1:baseUSD?(sl||0):t.rate!==""?+t.rate:autoRate||0
 const pv=t.manual!==""?+t.manual:conversion>0?t.units*t.pip/conversion:0
 const offset=entry>0?entry:Math.abs(gap)+1
 const fee=(+t.fee)*(t.feeMode==="Per side"?2:1)
 const calc=sizing({...t,fee,entry:offset,sl:sl??offset-sign*gap,pv},gap)
 const {budget,cost}=calc
 let issue=""
 if(!t.symbol.trim())issue="Choose an instrument."
 else if(t.mode==="Price"&&!(entry>0&&sl&&sl>0))issue="Enter the entry price and stop loss."
 else if(!(gap>0))issue=t.mode==="Price"?"For a long, place the stop below entry. For a short, place it above.":"Enter a positive stop distance."
 else if(!Number.isFinite(gap)||entry<0||sl!==null&&sl<=0)issue="Check the entry and stop distance."
 else if(!(t.pip>0&&t.point>0))issue="Enter positive pip and point sizes."
 else if(t.future&&Math.abs(gap/t.pip-Math.round(gap/t.pip))>1e-6)issue="Use a whole number of futures ticks."
 else if(!(pv>0&&Number.isFinite(pv)))issue=baseUSD?"Enter the entry price or your broker’s pip value.":"Enter contract units and a conversion rate, or the broker’s USD value per pip."
 else if(!(budget>0&&Number.isFinite(budget))||t.riskMode==="Percent"&&(!(t.riskPct>0&&t.capital>0)||t.riskPct>100))issue="Enter a positive budget or a balance and risk up to 100%."
 else if(!Number.isFinite(fee)||fee<0||[t.step,t.min,t.max].some(n=>n!==""&&(!Number.isSafeInteger(Math.round(n*1e8))||+n!==+Number(n).toFixed(8)))||!(t.min>0&&t.step>0)||t.max!==""&&+t.max<+t.min||t.future&&(!Number.isInteger(+t.step)||!Number.isInteger(+t.min)))issue="Check the fee, minimum, maximum and step."
 else if(calc.size===null||!Number.isFinite(cost))issue="Check the contract values."
 const raw=issue?null:budget/cost
 const cap=t.max!==""?Math.min(+t.max,raw??0):(raw??0)
 const minimumRisk=issue?null:+(cost*t.min).toFixed(10)
 const shortfall=minimumRisk===null?null:Math.max(0,+(minimumRisk-budget).toFixed(10))
 let lots=0
 if(!issue){
  const increments=Math.floor((cap-t.min)/t.step+1e-9)
  lots=increments<0?0:+(+t.min+increments*t.step).toFixed(8)
  if(!Number.isSafeInteger(increments)||!Number.isFinite(lots)||lots*cost>budget+1e-9){lots=0;issue="Check volume precision."}
  else if(!lots)issue="Minimum size exceeds this budget."
 }
 const validVolume=(v:number)=>Number.isFinite(v)&&v>=+t.min&&(t.max===""||v<=+t.max)&&
  v===+v.toFixed(8)&&(Math.round(v*1e8)-Math.round(t.min*1e8))%Math.round(t.step*1e8)===0
 const next=+(lots+(+t.step)).toFixed(8)
 const nextRisk=lots&&validVolume(next)?+(next*cost).toFixed(10):null
 const checkRisk=raw!==null&&t.check>0&&Number.isFinite(+t.check)?+(cost*t.check).toFixed(10):null
 const checkValid=checkRisk!==null&&validVolume(+t.check)
 const target=+t.tp
 const targetIssue=!t.tp?"":!(entry>0&&target>0&&(target-entry)*sign>0&&Number.isFinite(target))?
  "Enter a target above entry for a long or below entry for a short.":
  t.future&&Math.abs((target-entry)/t.pip-Math.round((target-entry)/t.pip))>1e-6?"Use whole ticks to the target.":""
 const targetValue=baseUSD&&t.manual===""?t.units*t.pip/target:pv
 const reward=lots&&target&&!targetIssue?+(((target-entry)*sign/t.pip*targetValue-fee)*lots).toFixed(10):null
 return {fee,checkValid,checkRisk,next,nextRisk,reward,targetIssue,raw,minimumRisk,shortfall,belowMinimum:raw!==null&&lots===0&&issue.startsWith("Minimum"),gap,sl,pv,budget,cost,lots,issue,loss:+(lots*cost).toFixed(10),conversion,baseUSD}
}
