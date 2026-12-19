"use client"
import {useState,useEffect,useRef} from "react"
import {date,type Trade} from "./model"
import {records} from "./records"
import {dollars} from "./practiceMath"
export function Sessions({name}:{name:string}){
 const [rows,set]=useState<Trade[]>([]),[note,N]=useState("")
 async function list(id?:string){
 N("Loading…")
 try{const r=await fetch("/api/profile",{method:"POST",headers:{"x-journal":"1","Content-Type":"application/json"},body:JSON.stringify({action:id?"endSession":"sessions",name,id})})
 if(!r.ok)throw Error()
 set(((await r.json()) as any).sessions);N(id?"Session list updated.":"")}catch{N("Could not update sessions. Sign in again.")}
 }
 return <details className="tools10" onToggle={e=>{if(e.currentTarget.open)list()}}><summary>Login history &amp; sessions</summary>
 <p>Recent sign-ins and profile changes, up to 100 over 30 days. Older sessions can be ended with “Sign out others”.</p>
 <button type="button" onClick={()=>list("others")}>Sign out others</button><small role="status">{note}</small>
 <div className="scroll10">{rows.map(x=><div className="between" key={x.id}><div><b>{x.device}</b> · {x.role==="visitor"?"Visitor":"Owner"}<small>{new Date(x.started).toLocaleString()}</small></div>{x.here?"This session":x.active?<button type="button" onClick={()=>list(x.id)}>Sign out</button>:"Ended"}</div>)}</div></details>
}
export function Bin({save,name,label}:any){
 const [rows,set]=useState<Trade[]>([]),[msg,M]=useState("Loading…"),[busy,B]=useState(false)
 useEffect(()=>{fetch("/api?bin=1",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();const v=await r.json() as Trade[];set(v);M("")}).catch(()=>M("Cannot load deleted trades."))},[])
 async function change(t:Trade,action:string){
 if(action==="purge"&&!window.confirm("Permanently delete this trade and its attached proof? This cannot be undone."))return
 const fd=new FormData();fd.set(action==="purge"?"purgeId":"restoreId",t.id)
 if(action==="copy")fd.set("personal","1")
 B(true);try{await save(fd,false);set(rows.filter(x=>x.id!==t.id));M(action==="purge"?"Permanently deleted.":"Restored. Check your journal filters if the trade is hidden.")}catch(err:any){M(err.message)}finally{B(false)}
 }
 return <div className="tools10"><p>Deleted trades stay here until restored or permanently removed. Only active records are included in backups. Restoring a prop trade recalculates its active phase.</p>
 <p role="status">{msg||(!rows.length?"Your recycle bin is empty.":"")}</p>
 {rows.map(t=><div className="bin10" key={t.id}><b>{t.symbol} · {t.date} · {t.net!=null?dollars(+t.net):"Open"}</b>
 <small>{label(t.account)} {t.stage} · Deleted {new Date(t.removed).toLocaleString()}</small>
 <div className="actions5"><button disabled={busy} onClick={()=>change(t,"restore")}>Restore</button>{t.account&&t.account!=="personal"&&<button disabled={busy} onClick={()=>change(t,"copy")}>Restore as personal</button>}<button disabled={busy} className="red" onClick={()=>change(t,"purge")}>Delete forever</button></div></div>)}</div>
}
export function Reminder({name,open}:any){
 const [due,D]=useState(false)
 useEffect(()=>{function check(){try{D(Date.now()-Number(localStorage.getItem("backup10:"+name)||0)>604800000&&Date.now()>Number(localStorage.getItem("snooze10:"+name)||0))}catch{}}
 check();window.addEventListener("backup10",check);const timer=setInterval(check,60000);return ()=>{clearInterval(timer);window.removeEventListener("backup10",check)}},[name])
 return due?<div className="between remind10"><span>Weekly reminder · Save a full backup on this device.</span><button onClick={open}>Back up</button><button onClick={()=>{D(false);try{localStorage.setItem("snooze10:"+name,String(Date.now()+86400000))}catch{}}}>Tomorrow</button></div>:null
}
export function Streak({data}:any){
 const r=records(data)
 if(!r.count)return null
 return <div className="run10">{[["Current streak",r.streak?Math.abs(r.streak)+(r.streak>0?" won":" lost"):"Break-even"],["Best win streak",r.best],["Best trade",r.biggest==null?"—":dollars(r.biggest)],["Best day",r.day==null?"—":dollars(r.day)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
}
const style='.sheet10{font:15px/1.5 system-ui,sans-serif;color:#162936;max-width:780px;margin:20px auto;background:white}.sheet10 h1{font-size:27px;margin:12px 0}.sheet10 .mast10{display:flex;justify-content:space-between;color:#00725f;font-weight:700;padding-bottom:12px;border-bottom:2px solid #00725f}.sheet10 .row10{border-bottom:1px solid #e1e9e8;padding:10px 0;display:flex;justify-content:space-between;gap:10px}.sheet10 small{display:block;color:#526677;margin:12px 0}.sheet10 .hero10{padding:18px;background:#eff9f6;border-radius:12px;color:#006250;font-size:20px;font-weight:700;margin:12px 0}'
export function Report10({summary:r,name,scope,guest=false}:any){
 const ref=useRef<HTMLDivElement>(null),[money,show]=useState(true),[alias,A]=useState(false)
 function download(){
 const html='<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Harifx performance</title><style>'+style+'</style><body>'+ref.current!.outerHTML+'</body></html>'
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([html],{type:"text/html"}));a.download="Harifx-report-"+date()+".html";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return <div className="report10"><style>{style}</style>
 {!guest&&<div className="actions5"><label className="check"><input type="checkbox" checked={money} onChange={e=>show(e.target.checked)}/>Include amounts</label><label className="check"><input type="checkbox" checked={alias} onChange={e=>A(e.target.checked)}/>Include username</label></div>}
 <div className="sheet10" ref={ref}><div className="mast10"><span>HARIFX</span><span>{date()}</span></div><h1>{guest||alias?name+" · ":""}Trading performance</h1><small>{scope} · {r.backtests} backtests among {r.count} closed trades</small>
 <div className="hero10">{r.count?r.rate.toFixed(1)+"% wins":"No closed trades"}{money&&r.priced>0?" · "+dollars(r.net)+" net P&L":""}</div>
 {Object.entries({"Wins / losses / flat":[r.w,r.l,r.count-r.w-r.l].join(" / "),"Planned risk–reward":r.rr?"1:"+r.rr.toFixed(2):"—","Current streak":r.streak?Math.abs(r.streak)+(r.streak>0?" won":" lost"):"—","Longest winning streak":r.best,"Longest losing streak":r.worst,...(money&&r.priced?{"Best trade":dollars(r.biggest),"Best day":dollars(r.day)}:{})}).map(([k,v])=><div className="row10" key={k}><span>{k}</span><b>{v}</b></div>)}
 <small>Self-reported results. Streaks use recorded trade order and reset at break-even. {money&&"Dollar results use "+r.priced+" priced trades and exclude withdrawals."}</small></div>
 {!guest&&<><div className="actions5"><button className="primary" onClick={download}>Download report</button><button onClick={()=>window.print()}>Print / Save PDF</button></div><p>For a live, password-protected report, choose Portfolio only under Profile → Visitor access. It covers all journals and includes amounts.</p></>}
 </div>
}
