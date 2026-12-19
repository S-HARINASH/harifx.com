"use client"
import {useState} from "react"
import type {Trade} from "./model"
export async function vault(name:string,action:string,v?:Trade){
 const res=await fetch("/api/vault",{method:"POST",headers:{"x-journal":"1","x-hfx-user":name,"Content-Type":"application/json"},body:JSON.stringify({action,slot:v?.slot,etag:v?.etag,expected:v?.expected})})
 const x=await res.json() as Trade
 if(!res.ok)throw Error(x.error||"Sign in again to access backups.")
 return x
}
export function VaultView({name,children,warning}:any){
 const [list,L]=useState<Trade[]>([]),[selected,S]=useState<Trade|null>(null),[busy,B]=useState(false),[note,N]=useState("")
 async function run(action:string,v?:Trade){
  if(busy)return
  B(true);N("");S(null)
  try{
   const r=await vault(name,action,v)
   if(r.versions)L(r.versions)
   if(action==="manual")N("Manual backup updated.")
   if(action==="preview")S({...v,...r})
   if(r.restored)location.reload()
  }catch(e:any){N(e.message)}finally{B(false)}
 }
 const label=(v:Trade)=>({manual:"Manual",latest:"Latest autosave",prior:"Before deletion or edit",undo:"Before restore"} as Record<string,string>)[v.slot]||"Daily"
 return <details className="tools10 vault15" onToggle={e=>{if(e.currentTarget.open)run("list")}}><summary>Backup & recovery {warning?"· Check autosave":""}</summary>
 <p>Private cloud copies include your journals, accounts and linked images. Harifx keeps seven active days, the latest autosave and one copy each for manual backup, recent changes and undo. Sign-in details and the trade recycle bin are excluded.</p>
 <div className="actions5"><button disabled={busy} onClick={()=>run("manual")}>Back up now</button><button disabled={busy} onClick={()=>run("list")}>Refresh</button></div>
 <small>Back up now replaces the manual copy. Images use the same private storage as your journal. Keep a separate ZIP for an independent copy.</small>
 <p role="status">{busy?"Working…":note||(!list.length?"No backups yet.":"")}</p>
 <div className="scroll10">{list.map(v=><div key={v.slot} className="item"><div className="between"><div><b>{label(v)}</b><small>{new Date(v.time).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</small></div>
 <button disabled={busy} onClick={()=>run("preview",v)}>Review</button></div>
 {selected&&selected.slot===v.slot&&<div className="notice"><p>Replace your current journal with {selected.count} records including {selected.trades} trades? Changes since this copy will be replaced. Your current records will become the undo copy.</p>
 <div className="actions5"><button onClick={()=>S(null)}>Cancel</button><button className="danger" disabled={busy||!selected.count} onClick={()=>run("restore",selected)}>Restore this version</button></div></div>}</div>)}</div>
 {children}
 </details>
}
