"use client"
import {useEffect,useState} from "react"
import {events,istDay,istTime,type EventRow} from "./calendar"
import {sorted,newsValue} from "./grouping"
import {SortHeading} from "./SortHeading"
const url="https://www.forexfactory.com/calendar"
export default function News(){
 const [rows,set]=useState<EventRow[]>([]),[now,N]=useState(Date.now()),[msg,M]=useState(""),[loading,L]=useState(false),[currency,C]=useState(""),[impact,I]=useState(""),[day,D]=useState("Upcoming"),[local,A]=useState(false)
 const [sort,sortBy]=useState({key:"Time (IST)",desc:false})
 const today=istDay(now)
 async function refresh(){
  L(true)
  try{
   const response=await fetch("/api?market=calendar",{cache:"no-store"})
   if(!response.ok)throw Error()
   const {data,updated,stale}=await response.json() as any
   if(!data?.length)throw Error()
   if(!rows.length&&!data.some((e:EventRow)=>e.at>=Date.now()))D("Full week");set(data);A(false)
   M((stale?"Cached · refresh failed":"Fetched")+" · "+istDay(updated)+" "+istTime(updated)+" IST")
  }catch{M("Feed unavailable. Any events shown are from the last loaded calendar. Check Forex Factory before trading.")}
  finally{L(false)}
 }
 useEffect(()=>{refresh()},[])
 useEffect(()=>{const tick=setInterval(()=>N(Date.now()),30000),sync=setInterval(()=>{if(!local&&!document.hidden)refresh()},3600000);return()=>{clearInterval(tick);clearInterval(sync)}},[local])
 const filtered=rows.filter(e=>(!currency||currency===e.currency)&&(!impact||impact===e.impact))
 const shown=filtered.filter(e=>day==="Full week"|| (day==="Upcoming"?e.at>=now:istDay(e.at)===(day==="Today"?today:istDay(now+86400000))))
 const next=filtered.find(e=>e.at>=now)
 const choices=(label:string,v:string,fn:(x:string)=>void,opts:string[],all?:string)=><select aria-label={label} value={v} onChange={e=>fn(e.target.value)}>{all&&<option value="">{all}</option>}{opts.map(x=><option key={x}>{x}</option>)}</select>
 return <section className="news11">
 <div className="between"><div><h2>Economic news</h2><small><a href={url} target="_blank" rel="noreferrer">Forex Factory ↗</a> · India time (IST, UTC+5:30)</small></div><button disabled={loading} onClick={refresh}>{loading?"Loading…":"Refresh"}</button></div>
 <div className="actions5">{choices("Period",day,D,["Upcoming","Today","Tomorrow","Full week"])}{choices("Currency",currency,C,[...new Set(rows.map(x=>x.currency))].sort(),"All currencies")}{choices("Impact",impact,I,[...new Set(["High","Medium","Low","Holiday",...rows.map(x=>x.impact)])],"All impacts")}</div>
 {next&&day==="Upcoming"&&<div className="notice"><b>Next · {next.currency} · {next.title}</b> · {istDay(next.at)} at {istTime(next.at)} IST</div>}
 <small role="status">{msg}</small>
 {shown.length?<div className="scroll"><table><thead><tr>{["Time (IST)","Currency","Impact","Event","Forecast","Previous"].map(k=><SortHeading key={k} name={k} sort={sort} set={sortBy} numeric={k==="Impact"}/>)}</tr></thead>
 <tbody>{sorted(shown,sort,newsValue).map((e,i)=><tr key={e.at+"-"+i}><td><b>{istTime(e.at)}</b><small>{new Date(e.at).toLocaleDateString("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",weekday:"short"})}</small></td><td>{e.currency}</td><td><span className="impact11" data-impact={e.impact}>{e.impact}</span></td><td>{e.title}</td><td>{e.forecast||"—"}</td><td>{e.previous||"—"}</td></tr>)}</tbody></table></div>:!loading&&<p>{rows.length?"No matching releases in the loaded week. Try Full week or check the next calendar.":"Open Forex Factory or import its weekly JSON export below."}</p>}
 <details className="detail9"><summary>Calendar source &amp; import</summary>
 <p>Weekly calendar, refreshed hourly while open. Confirm timing and your firm’s news rules before placing orders. Holiday and tentative times can be placeholders.</p>
 <a href="https://nfs.faireconomy.media/ff_calendar_thisweek.json" target="_blank" rel="noreferrer">Weekly JSON ↗</a>
 <label>Load Forex Factory JSON on this device<input type="file" accept=".json,application/json" disabled={loading} onChange={async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(!file)return;try{if(file.size>2000000)throw Error();const data=events(JSON.parse(await file.text()));set(data);A(true);C("");I("");D("Full week");M("Imported calendar · Refresh to reconnect")}catch{M("Invalid calendar file. Use Forex Factory’s weekly JSON export.")}}}/></label></details>
 </section>
}
