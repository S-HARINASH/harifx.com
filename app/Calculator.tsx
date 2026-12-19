"use client";
import {useEffect,useState} from "react"
import {symbols} from "./logic"
import {spec,plan} from "./lot"
import type {Trade} from "./model"
import {ArrowRight,Calculator} from "lucide-react"
const money=(n:number)=>Number.isFinite(n)?n.toLocaleString("en-US",{style:"currency",currency:"USD"}):"—"
const fmt=(n:number)=>Number.isFinite(n)?String(+n.toFixed(8)):"—"
const init=()=>({...spec("XAUUSD"),direction:"Long",mode:"Price",cash:25,capital:2000,riskPct:1,riskMode:"USD",custom:false})
export default function LotCalculator({visitor,log}:any){
 const [t,set]=useState<Trade>(init),[rates,R]=useState<Trade[]>([]),[loading,L]=useState(false)
 const cross=t.quote!=="USD"&&!(t.fx&&t.symbol.startsWith("USD"))
 useEffect(()=>{if(!cross)return;let active=true;L(true)
 fetch("/api?market=rates").then(r=>r.json()).then((v:any)=>{if(active)R(v.data||[])}).catch(()=>{if(active)R([])}).finally(()=>{if(active)L(false)})
 return()=>{active=false}},[cross])
 const ref=rates.find(r=>r.quote===t.quote&&Math.abs(Date.now()-Date.parse(r.date))<7*86400000)
 const {sl,pv,gap,lots,cost,budget,loss,issue,baseUSD}=plan(t,ref?.rate)
 const put=(k:string,v:string)=>set({...t,[k]:v})
 const field=(k:string,title:string,hint="0.00")=><label>{title}<input type="number" inputMode="decimal" min="0" step="any" value={t[k]??""} placeholder={hint} onChange={e=>put(k,e.target.value)}/></label>
 const unit=t.future?"contracts":"lots",tick=t.fx?"pips":"ticks"
 const good=!issue&&lots>0
 function switchMode(mode:string){
 const scale=mode==="Pips"?t.pip:mode==="Points"?t.point:1
 set({...t,mode,sl:sl&&sl>0?fmt(sl):"",distance:gap>0&&scale>0?fmt(gap/scale):""})
 }
 return <><div className="heading between"><h1>Lot calculator</h1><button onClick={()=>set(init())}>Reset</button></div>
 <div className="split planner lot11">
 <section>
 <h2>Trade plan</h2>
 <div className="notes">
 <label>Instrument<select value={t.custom?"Custom":t.symbol} onChange={e=>{const v=e.target.value;set({...t,...spec(v==="Custom"?"":v),custom:v==="Custom",mode:"Price"})}}>{[...symbols,"Custom"].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Direction<select value={t.direction} onChange={e=>put("direction",e.target.value)}><option value="Long">Buy / Long</option><option value="Short">Sell / Short</option></select></label>
 {t.custom&&<label>Custom symbol<input value={t.symbol} onChange={e=>put("symbol",e.target.value.toUpperCase())}/></label>}
 <label>Stop input<select value={t.mode} onChange={e=>switchMode(e.target.value)}><option value="Price">Stop price</option><option value="Gap">Price distance</option><option value="Pips">Distance in {tick}</option><option value="Points">Broker points</option></select></label>
 {field("entry",t.mode==="Price"||baseUSD?"Entry price":"Entry price · optional")}
 {t.mode==="Price"?field("sl","Stop loss price"):field("distance",t.mode==="Gap"?"Price distance":t.mode==="Points"?"Stop distance (points)":"Stop distance ("+tick+")")}
 {t.mode==="Points"&&field("point","Price per point")}
 </div>
 <h3>Risk budget</h3>
 <div className="notes">
 <label>Risk method<select value={t.riskMode} onChange={e=>put("riskMode",e.target.value)}><option value="USD">Fixed amount ($)</option><option value="Percent">Balance (%)</option></select></label>
 {t.riskMode==="Percent"?<>{field("capital","Account balance ($)")}{field("riskPct","Risk (%)")}</>:field("cash","Amount to risk ($)")}
 {field("fee","Round-trip fees per lot ($)")}
 {cross&&field("rate","1 USD in "+t.quote,ref?String(ref.rate):"Required")}
 </div>
 {cross&&<p>{t.manual!==""?"Broker value overrides currency conversion.":t.rate!==""?"Using your conversion rate.":ref?"Frankfurter reference · "+ref.date+" · 1 USD = "+ref.rate+" "+t.quote+". Override for your broker’s rate.":loading?"Getting a reference rate…":"Enter the exchange rate or your broker’s USD value per tick."}</p>}
 <details className="sizer" key={t.custom?"custom":t.symbol} open={t.custom||(!t.fx&&t.symbol!=="XAUUSD"&&!t.future)}>
 <summary>Broker contract · {t.units||"—"} units per lot · step {t.step}</summary>
 <div className="notes">{field("units","Units per lot / multiplier")}{field("pip","Pip / tick size")}{field("manual","USD per pip / tick per lot",pv>0?fmt(pv):"Override")}{field("min","Minimum volume")}{field("step","Volume step")}{field("max","Maximum volume","Optional")}</div>
 <small>Use your broker’s symbol specifications. A manual USD value overrides units and conversion. For custom contracts enter a USD multiplier or USD tick value.</small>
 </details>
 </section>
 <section className="estimate"><Calculator/><h2>Position size</h2>
 <div className="number" aria-live="polite">{good?fmt(lots):"—"} <small>{unit}</small></div>
 {[[ "Risk budget",budget>0?money(budget):"—"],["Stop price",sl&&sl>0?fmt(sl):"—"],["Price distance",gap>0?fmt(gap):"—"],["Stop in "+tick,gap>0&&t.pip>0?fmt(gap/t.pip):"—"],["USD per pip / tick per lot",pv>0?fmt(pv):"—"],["Risk per lot incl. fees",cost>0&&gap>0&&pv>0?money(cost):"—"],["Total fees",good?money(lots*t.fee):"—"],["Estimated loss at stop",good?money(loss):"—"],["Unused risk",good?money(Math.max(0,budget-loss)):"—"]].map(([k,v])=><div key={k} className="between item"><span>{k}</span><b>{v}</b></div>)}
 <p role="status">{issue||(t.entry>0?"Rounded down to the broker’s volume grid.":"Enter an entry price to send this size to your journal.")}</p>
 {issue.startsWith("Minimum")&&<p>Risk at minimum volume · {money(t.min*cost)}</p>}
 <small>{t.symbol==="XAUUSD"&&"Gold uses "+t.units+" oz per lot. "}{baseUSD&&t.manual===""&&"Conversion uses the stop price. "}Check contract settings. Gaps and slippage can increase losses.</small>
 {!visitor&&<button className="primary" disabled={!good||!(t.entry>0)} onClick={()=>log({symbol:t.symbol.trim(),customSymbol:t.custom,entry:+t.entry,sl,direction:t.direction,pip:+t.pip,pv,step:+t.step,fee:+t.fee,lots,cash:budget,usdBaseUnits:baseUSD&&t.manual===""?+t.units:undefined})}>Use in trade <ArrowRight/></button>}
 </section></div></>
}
