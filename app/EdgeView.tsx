"use client"
import {useState} from "react"
import {edgeGroups,sections15,riskReview} from "./edge"
import {strategy,sorted} from "./grouping"
import {SortHeading} from "./SortHeading"
import type {Trade} from "./model"
import {dollars} from "./practiceMath"
export function EdgeView({rows}:{rows:Trade[]}){
 const [dim,D]=useState("Strategy"),[method,M]=useState(""),[min,N]=useState(1),[sort,B]=useState({key:"net",desc:true})
 const methods=[...new Set(rows.map(strategy))].sort()
 const active=methods.includes(method)?method:""
 const data=active?rows.filter(t=>strategy(t)===active):rows
 const group=edgeGroups(data,dim),eligible=group.filter(x=>x.n>=min)
 const ordered=sorted(eligible,sort,(x,k)=>x[k as keyof typeof x])
 const strong=eligible[0],weak=eligible.at(-1)
 const mistakes=edgeGroups(data,"Mistake").filter(x=>x.label!=="None")
 const lost=mistakes.reduce((s,x)=>s+x.loss,0)
 return <section className="summary13 edge15">
 <div className="between"><h2>Edge analysis</h2><small>Closed trades with net P&amp;L · USD</small></div>
 <div className="controls13">
 <label>Compare<select value={dim} onChange={e=>{D(e.target.value);B({key:"net",desc:true})}}>{sections15.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Strategy<select value={active} onChange={e=>M(e.target.value)}><option value="">All strategies</option>{methods.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Minimum trades<select value={min} onChange={e=>N(+e.target.value)}>{[1,5,10,20,50].map(v=><option key={v}>{v}</option>)}</select></label>
 </div>
 <small>{group.reduce((s,x)=>s+x.n,0)} of {data.length} trades have the required values. {dim==="High-impact news"?"Uses the logged event and entry times in the same time zone.":dim==="After losses"?"Uses close sequence within the filtered journal and phase. Overlapping positions can close out of entry order.":dim==="Holding time"?"Log both entry and closing timestamps.":""}</small>
 {strong?<><p>Highest net · <b>{strong.label}</b> recorded {dollars(strong.net)} across {strong.n} {strong.n===1?"trade":"trades"}. {weak&&weak!==strong&&<>Lowest net · <b>{weak.label}</b> at {dollars(weak.net)}.</>}</p>
 <div className="scroll"><table><thead><tr>{[[dim,"label"],["Trades","n"],["Win %","win"],["Net","net"],["Expectancy","avg"],["Losses ($)","loss"]].map(([name,id])=><SortHeading key={id} name={name} id={id} sort={sort} set={B} numeric={id!=="label"}/>)}<th>Profitable days</th></tr></thead>
 <tbody>{ordered.map(x=><tr key={x.label}><td><b>{x.label}</b></td><td>{x.n}{x.n<5?" *":""}</td><td>{x.win.toFixed(1)}%</td><td className={x.net<0?"red":x.net>0?"green":""}>{dollars(x.net)}</td><td>{dollars(x.avg)}</td><td>{dollars(x.loss)}</td><td>{x.positive} / {x.days}</td></tr>)}</tbody></table></div>
 <small>Expectancy is average net per trade. Profitable days count positive days among days traded. * Fewer than five trades. Differences do not prove a cause.</small></>:<p>No groups match. Reduce the minimum or add the missing details to your trades.</p>}
 {!!mistakes.length&&<div className="notice">Losses on trades tagged with mistakes · <b>{dollars(lost)}</b> across {mistakes.reduce((s,x)=>s+x.n,0)} tagged trades including winners. <button type="button" onClick={()=>{D("Mistake");B({key:"loss",desc:true});N(1)}}>Review mistakes</button></div>}
 </section>
}
export function StopWarning({account,t}:{account?:Trade,t:Trade}){
 if(!account)return null
 const {risk,room,missing,low,breach}=riskReview(account,t)
 return <div role="status" className={"notice "+(breach||low?"red":"")}><b>{breach?"Limit reached or at risk":low?"Low loss room":missing?"Incomplete limits":"Account risk"}</b>
 <p>Available room · {Number.isFinite(room)?dollars(room):"Unknown"} · Estimated loss at stop · {risk===null?"Add SL, size and pip value":dollars(risk)}</p>
 <small>{missing&&"Update the account floors. "}{risk!==null&&Number.isFinite(room)&&"After stop · "+dollars(room-risk)+". "}Based on your last snapshot. Excludes other open positions and slippage.</small></div>
}
