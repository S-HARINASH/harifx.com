"use client"
import {useState} from "react"
import type {Trade} from "./model"
import {dimensions,ranked,sorted,strategy,symbol,hour} from "./grouping"
import {SortHeading} from "./SortHeading"
import {Download} from "lucide-react"

const initial={key:"sum",desc:true}
const options=(xs:string[])=>Array.from(new Map(xs.filter(Boolean).map(x=>[x.toLowerCase(),x])).values()).sort()
const tone=(v:number)=>v>0?"green":v<0?"red":""
export function ProfitSummary({rows,compact,demo,filtered}:{rows:Trade[],compact?:boolean,demo:boolean,filtered:boolean}){
 const [str,S]=useState(""),[pair,P]=useState(""),[unit,U]=useState("net"),[min,M]=useState(1)
 const [group,G]=useState("Instrument"),[sort,B]=useState(initial)
 const choices=options(rows.map(strategy)),selected=choices.includes(str)?str:""
 const base=rows.filter(t=>!selected||strategy(t).toLowerCase()===selected.toLowerCase())
 const pairs=options(base.map(symbol)),instrument=pairs.includes(pair)?pair:""
 const subset=base.filter(t=>!instrument||symbol(t)===instrument)
 const available=subset.filter(t=>t[unit]!=null&&String(t[unit]).trim()&&Number.isFinite(+t[unit]))
 const missing=available.filter(t=>!hour(t)).length
 const groups=(key:string)=>ranked(available,key,unit).filter(x=>x.count>=min)
 const leaders=["Instrument","Weekday","Entry hour"].map(key=>({key,x:groups(key)[0]}))
 const joint=dimensions[dimensions.length-1],best=groups(joint)[0]
 const table=sorted(groups(group),sort,(x,k)=>x[k as keyof typeof x])
 const amount=(v:number)=>unit==="net"?v.toLocaleString("en-US",{style:"currency",currency:"USD"}):v.toFixed(2)+"R"
 const headers=[[group,"label"],["Trades","count"],["Wins","wins"],["Win rate","rate"],[unit==="net"?"Net P&L":"Total R","sum"],["Avg / trade","avg"]]
 function change(k:string){G(k);B(initial)}
 function download(){
  const matrix=[["Strategy filter","Instrument filter",...headers.map(h=>h[0])],...table.map(x=>[selected||"All",instrument||"All",x.label,x.count,x.wins,x.rate.toFixed(2)+"%",x.sum,+x.avg.toFixed(4)])]
  const csv=matrix.map(row=>row.map(v=>typeof v==="number"?v:'"'+(/^[\s]*[=+@-]/.test(v)?"'":"")+v.replace(/"/g,'""')+'"').join(",")).join("\r\n")
  const link=document.createElement("a")
  link.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv"}))
  link.download="Harifx-"+(demo?"sample-":"")+"profit-summary.csv";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 const Box=compact?"div":"section"
 return <Box className="summary13">
 <div className="between"><div>{!compact&&<h2>Profit summary</h2>}<small>{demo?"Sample data · ":""}{filtered?"Filtered":"All"} closed trades · {available.length} of {subset.length} with {unit==="net"?"net P&L":"realized R"} · {missing} missing entry times</small></div>
 <button disabled={!table.length} onClick={download}><Download/>CSV</button></div>
 <div className="controls13">
 <label>Strategy<select value={selected} onChange={e=>{S(e.target.value);P("")}}><option value="">All strategies</option>{choices.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Instrument<select value={instrument} onChange={e=>P(e.target.value)}><option value="">All instruments</option>{pairs.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Rank by<select value={unit} onChange={e=>U(e.target.value)}><option value="net">Net P&amp;L ($)</option><option value="r">Realized R</option></select></label>
 <label>Min. trades per group<select value={min} onChange={e=>M(+e.target.value)}>{[1,3,5,10,20,50].map(n=><option key={n}>{n}</option>)}</select></label>
 </div>
 <div className="leaders13">{leaders.map(({key,x})=><button key={key} aria-pressed={group===key} onClick={()=>change(key)}>
 <small>Top {key.toLowerCase()}</small><strong>{x?.label||"—"}</strong>{x?<span><b className={tone(x.sum)}>{amount(x.sum)}</b> · {x.count} {x.count===1?"trade":"trades"}</span>:<small>No qualifying group</small>}</button>)}</div>
 {best&&best.sum>0?<p>Highest combined profit came from <b>{best.label}</b> with <b className="green">{amount(best.sum)}</b> across {best.count} {best.count===1?"trade":"trades"}. {best.count<5&&"Small sample."}</p>:<p>No profitable instrument, weekday and hour combination meets these filters.</p>}
 <div className="between"><label>Break down by<select value={group} onChange={e=>change(e.target.value)}>{dimensions.map(k=><option key={k}>{k}</option>)}</select></label><small>Groups with fewer than 5 trades are marked *</small></div>
 {table.length?<div className="scroll"><table><thead><tr>{headers.map(([name,id])=><SortHeading key={id} name={name} id={id} sort={sort} set={B} numeric={id!=="label"}/>)}</tr></thead>
 <tbody>{table.map(x=><tr key={x.label}><td><b>{x.label}</b></td><td>{x.count}{x.count<5?" *":""}</td><td>{x.wins}</td><td>{x.rate.toFixed(1)}%</td><td className={tone(x.sum)}><b>{amount(x.sum)}</b></td><td>{amount(x.avg)}</td></tr>)}</tbody></table></div>:<p>No qualifying groups. Check the filters, trade count and recorded values.</p>}
 <small>Rankings use totals. Dates and hours use the entry as logged, without timezone conversion. Missing times are excluded from hourly groups. An empty strategy uses the trade setup.</small>
 </Box>
}
