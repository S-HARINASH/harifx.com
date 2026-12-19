import {useState} from "react";
import {excursion,minutes,recovery,present} from "./analysis";
import {stats,type Trade} from "./model";
import {dollars} from "./practiceMath";
const fmt=(x:number|null,unit="")=>x==null?"—":unit==="$"?dollars(x):x.toFixed(2)+unit;
export function TradeAnalysis({t,field,put}:any){
  const x=excursion(t), duration=minutes(t.date,t.time,t.closeDate&&t.closeTime?t.closeDate+"T"+t.closeTime:"");
  const offset=minutes(t.date,t.time,t.eventAt);
  const choice=(k:string,label:string,opts:string[])=><label>{label}<select value={t[k]||""} onChange={e=>put(k,e.target.value)}><option value="">Unspecified</option>{opts.map(v=><option key={v}>{v}</option>)}</select></label>;
  return <details className="sizer"><summary>Exit, MAE / MFE & news</summary>
    <small>Use the same time zone for entry, exit and news. Leave unknown values blank.</small>
    <div className="grid">
    {field("closeDate","Close date","date")}{field("closeTime","Close time","time")}{field("exitReason","Exit reason")}
    {field("originalSL","Original stop","number")}{field("highPrice","Highest price","number")}{field("lowPrice","Lowest price","number")}
    <label>News event<input list="events-hfx" value={t.news||""} onChange={e=>put("news",e.target.value)} maxLength={100}/><datalist id="events-hfx">{["No news","NFP","CPI","Core CPI","PCE","PPI","ADP","Unemployment","Jobless claims","FOMC","Rate decision","Powell speech","GDP","PMI","Retail sales","Geopolitical"].map(v=><option value={v} key={v}/>)}</datalist></label>
    {field("eventAt","Event time","datetime-local")}{field("currency","Event currency")}
    {choice("impact","Impact",["High","Medium","Low"])}{choice("newsAllowed","Allowed by plan",["Yes","No"])}{field("newsNote","News notes","area")}
    </div>
    {duration!=null&&<p>Duration {duration} min</p>}
    {offset!=null&&<p>Entry {offset===0?"at event":Math.abs(offset)+" min "+(offset>0?"before":"after")+" event"}</p>}
    {x&&<p>MAE {fmt(x.mae,"R")} · {fmt(x.maeUSD,"$")} / MFE {fmt(x.mfe,"R")} · {fmt(x.mfeUSD,"$")} · Exit efficiency {fmt(x.efficiency,"%")} · Gross profit given back {fmt(x.surrendered,"$")}</p>}
  </details>
}
export function Recovery({done}:{done:Trade[]}){
  const [key,set]=useState("net"),r=recovery(done,key);
  const unit=key==="net"?"$":"R";
  const values=done.map(excursion).filter(x=>x!=null);
  function avg(field:"mae"|"mfe"|"efficiency"){
    const a=values.map(x=>x[field]).filter((n):n is number=>n!=null);
    return a.length?fmt(a.reduce((s,n)=>s+n,0)/a.length,field==="efficiency"?"%":"R")+" (n="+a.length+")":"—";
  }
  return <details className="sizer"><summary>Drawdown recovery, excursions & news</summary>
  <select aria-label="Recovery units" value={key} onChange={e=>set(e.target.value)}><option value="net">USD</option><option value="r">R</option></select>
  <p>Closed trades only · {r.count} of {done.length} · Starts at zero for the filtered period. Excludes transfers and floating P&L. Dates fall back to entry when close date is missing.</p>
  {!!r.count&&<><p>Peak cumulative result {fmt(r.peak,unit)} · Current {fmt(r.total,unit)} · To recover {fmt(r.remaining,unit)} · Max drawdown {fmt(r.max,unit)} · Recovery factor {fmt(r.factor)}</p>
  <p>{r.remaining>0?fmt(r.percent,"%")+" recovered · "+r.active+" days underwater at last close":"At peak"} · Longest completed recovery {r.longest} days</p>
  {r.history.slice(-10).reverse().map((x,i)=><div key={i} className="item">{x.start} → {x.end} · {fmt(x.depth,unit)} · {x.days} days</div>)}</>}
  <p>Average MAE {avg("mae")} · MFE {avg("mfe")} · Exit efficiency {avg("efficiency")}</p>
  {["News","No news","Untagged"].map(label=>{
    const rows=done.filter(t=>(!t.news?.trim()?"Untagged":t.news.trim().toLowerCase()==="no news"?"No news":"News")===label);
    const a=stats(rows),cash=rows.filter(t=>present(t.net));
    return <p key={label}>{label} · {rows.length} trades · Win {fmt(a.count?a.rate:null,"%")} · Net {cash.length?dollars(cash.reduce((s,t)=>s+Number(t.net),0)):"—"} ({cash.length} priced) · Avg {fmt(a.rated?a.sum/a.rated:null,"R")} · PF {a.pf?fmt(a.pf):"—"} {a.useUSD?"USD":"R"}</p>
  })}
  </details>
}
