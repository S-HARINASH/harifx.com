"use client";
import {useEffect,useState,useRef} from "react"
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
 const contract=useRef<HTMLDetailsElement>(null)
 const {fee,checkValid,checkRisk,next,nextRisk,reward,targetIssue,raw,minimumRisk,shortfall,belowMinimum,sl,pv,gap,lots,cost,budget,loss,issue,baseUSD}=plan(t,ref?.rate)
 const put=(k:string,v:string)=>set({...t,[k]:v})
 const field=(k:string,title:string,hint="0.00")=><label>{title}<input type="number" inputMode="decimal" min="0" step="any" value={t[k]??""} placeholder={hint} onFocus={e=>{if(k==="fee"&&+e.target.value===0)e.target.select()}} onBlur={e=>{if(k==="fee"&&Number.isFinite(+e.target.value))put(k,String(+e.target.value))}} onChange={e=>put(k,e.target.value)}/></label>
 const unit=t.future?"contracts":"lots",tick=t.fx?"pips":"ticks"
 const good=!issue&&lots>0
 function switchMode(mode:string){
 const scale=mode==="Pips"?t.pip:mode==="Points"?t.point:1
 set({...t,mode,sl:sl&&sl>0&&gap>0?fmt(sl):"",distance:gap>0&&scale>0?fmt(gap/scale):""})
 }
 return <><div className="heading between"><h1>Lot calculator</h1><div className="row">{!t.entry&&!t.sl&&!t.distance&&t.symbol==="XAUUSD"&&<button onClick={()=>set({...init(),entry:3000,sl:2995,tp:3010,cash:20,check:.04})}>Gold example</button>}<button onClick={()=>set(init())}>Reset</button></div></div>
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
 {field("tp","Take profit · optional")}
 {t.mode==="Points"&&field("point","Price per point")}
 </div>
 <h3>Risk budget</h3>
 <div className="notes">
 <label>Risk method<select value={t.riskMode} onChange={e=>put("riskMode",e.target.value)}><option value="USD">Fixed amount ($)</option><option value="Percent">Balance (%)</option></select></label>
 {t.riskMode==="Percent"?<>{field("capital","Account balance ($)")}{field("riskPct","Risk (%)")}</>:field("cash","Amount to risk ($)")}
 <label>Commission basis<select value={t.feeMode} onChange={e=>put("feeMode",e.target.value)}><option>Round trip</option><option>Per side</option></select></label>
 {field("fee","Fee per "+(t.future?"contract":"lot")+" ($)")}
 {field("check","Check my "+unit+" · optional","Enter volume")}
 {cross&&field("rate","1 USD in "+t.quote,ref?String(ref.rate):"Required")}
 </div>
 {cross&&<p>{t.manual!==""?"Broker value overrides currency conversion.":t.rate!==""?"Using your conversion rate.":ref?"Frankfurter reference · "+ref.date+" · 1 USD = "+ref.rate+" "+t.quote+". Override for your broker’s rate.":loading?"Getting a reference rate…":"Enter the exchange rate or your broker’s USD value per tick."}</p>}
 <details ref={contract} className="sizer" key={t.custom?"custom":t.symbol} open={t.custom||(!t.fx&&t.symbol!=="XAUUSD"&&!t.future)}>
 <summary>Broker contract · {t.units||"—"} units per lot · min {t.min} · step {t.step}</summary>
 <div className="notes">{field("units","Units per lot / multiplier")}{field("pip","Pip / tick size")}{field("manual","USD per pip / tick per lot",pv>0?fmt(pv):"Override")}{field("min","Minimum volume")}{field("step","Volume step")}{field("max","Maximum volume","Optional")}</div>
 <small>Use your broker’s symbol specifications. A manual USD value overrides units and conversion. For custom contracts enter a USD multiplier or USD tick value.</small>
 </details>
 </section>
 <section className="estimate"><Calculator/><h2>{belowMinimum?"Calculated size · below minimum":"Position size"}</h2>
 <div className="number" aria-live="polite">{good?fmt(lots):belowMinimum&&raw!==null?fmt(raw):"—"} <small>{unit}</small></div>
 {belowMinimum&&<div className="limit12" role="status">
 <strong>No tradable size within {money(budget)}</strong>
 <p>The broker minimum of {fmt(+t.min)} {unit} would risk <b>{money(minimumRisk!)}</b>, which is <b>{money(shortfall!)}</b> over budget.</p>
 <button type="button" onClick={()=>{if(contract.current){contract.current.open=true;contract.current.scrollIntoView({behavior:"smooth",block:"center"})}}}>Check broker minimum &amp; step</button>
 </div>}
 {!belowMinimum&&<p role="status">{issue||(t.entry>0?"Largest valid size within your budget and broker limits.":"Enter an entry price to send this size to your journal.")}</p>}
 {raw!==null&&<div className="formula12">{money(budget)} ÷ {money(cost)} per {t.future?"contract":"lot"} ≈ {fmt(raw)} {unit} before rounding</div>}
 {([[ "Risk budget",budget>0?money(budget):"—"],["Stop price",sl&&sl>0?fmt(sl):"—"],["Price distance",gap>0?fmt(gap):"—"],
 ...(belowMinimum?[["Price loss at minimum",money(t.min*(cost-fee))],["Fees at minimum",money(t.min*fee)],["Total at minimum",money(minimumRisk!)],["Over budget",money(shortfall!)]]:good?[["Total fees",money(lots*fee)],["Estimated loss at stop",money(loss)],["Unused risk",money(Math.max(0,budget-loss))]]:[])
 ]).map(([k,v])=><div key={k} className="between item"><span>{k}</span><b>{v}</b></div>)}
 {targetIssue?<p className="red">{targetIssue}</p>:reward!==null&&<div className="between item"><span>Net at target</span><b className={reward>0?"green":"red"}>{money(reward)} · {(reward/loss).toFixed(2)}R</b></div>}
 {good&&<p>{nextRisk!==null?"Next step · "+fmt(next)+" "+unit+" would risk "+money(nextRisk)+".":"Broker maximum reached for this step."}</p>}
 {checkRisk!==null&&<div className="formula12" role="status"><strong>{fmt(+t.check)} {unit} · {money(checkRisk)} at stop</strong><br/>
 {!checkValid?<span className="red">Outside broker volume limits or step.</span>:checkRisk>budget?<span className="red">{money(checkRisk-budget)} over budget</span>:<span className="green">{money(budget-checkRisk)} left in budget</span>}
 </div>}
 <details className="math12"><summary>Calculation details</summary>
 {[["Stop in "+tick,gap>0&&t.pip>0?fmt(gap/t.pip):"—"],["USD per pip / tick per lot",pv>0?fmt(pv):"—"],["Price risk per lot",gap>0&&pv>0?money(cost-fee):"—"],["Round-trip fees per lot",money(fee)],["Risk per lot incl. fees",cost>0&&gap>0&&pv>0?money(cost):"—"]].map(([k,v])=><div key={k} className="between item"><span>{k}</span><b>{v}</b></div>)}
 </details>
 <small>{t.symbol==="XAUUSD"&&"Gold uses "+t.units+" oz per lot. "}{baseUSD&&t.manual===""&&"Conversion uses the stop price. "}Check contract settings. Gaps and slippage can increase losses.</small>
 {!visitor&&<button className="primary" disabled={!good||!!targetIssue||!(t.entry>0)} onClick={()=>log({symbol:t.symbol.trim(),customSymbol:t.custom,entry:+t.entry,sl,direction:t.direction,pip:+t.pip,pv,step:+t.step,fee,tp:t.tp?+t.tp:"",lots,cash:budget,usdBaseUnits:baseUSD&&t.manual===""?+t.units:undefined})}>Use in trade <ArrowRight/></button>}
 </section></div></>
}
