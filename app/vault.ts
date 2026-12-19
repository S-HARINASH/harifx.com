import {env} from "cloudflare:workers"
import type {Trade} from "./model"
export const prefix=(uid:string)=>"journal-versions/"+uid+"/"
const scope=(uid:string)=>uid==="legacy"?"":uid+"/"
export const backupDay=(now:number)=>new Date(now+19800000).toISOString().slice(0,10)
export function imageKeys(rows:Trade[]){
 const keys=new Set<string>()
 JSON.stringify(rows,(k,v)=>{if(k==="image"&&typeof v==="string"&&/^[a-f0-9-]{36}$/.test(v))keys.add(v);return v})
 return [...keys]
}
export async function storedRows(uid:string){
 const {results}=await env.DB!.prepare("SELECT id,data FROM trades WHERE owner=? ORDER BY id").bind(uid).all<{id:string,data:string}>()
 return results
}
export async function listVersions(uid:string){
 const root=prefix(uid)
 const page=await env.BUCKET!.list({prefix:root})
 return page.objects.map(o=>({slot:o.key.slice(root.length),time:o.uploaded.getTime(),etag:o.etag})).sort((a,b)=>b.time-a.time)
}
export async function getVersion(uid:string,slot:string){
 if(!/^(manual|undo|latest|prior|\d{4}-\d\d-\d\d)$/.test(slot))return null
 const obj=await env.BUCKET!.get(prefix(uid)+slot)
 if(!obj)return null
 const data=await obj.json<{records:Trade[]}>()
 return {records:data.records,etag:obj.etag}
}
async function referenced(uid:string,keys:string[]){
 const pending=new Set(keys)
 for(const x of await listVersions(uid)){
  const v=await getVersion(uid,x.slot)
  if(v)for(const id of imageKeys(v.records))pending.delete(id)
  if(!pending.size)break
 }
 return [...pending]
}
export async function release(uid:string,keys:string[]){
 if(!keys.length)return
 const db=env.DB!
 for(const id of await referenced(uid,keys)){
  if(!/^[a-f0-9-]{36}$/.test(id))continue
  if(!await db.prepare("SELECT id FROM trades WHERE owner=? AND instr(data,?)>0 UNION ALL SELECT id FROM deleted_trades WHERE uid=? AND instr(data,?)>0 LIMIT 1").bind(uid,JSON.stringify(id),uid,JSON.stringify(id)).first())await env.BUCKET!.delete(scope(uid)+id)
 }
}
export async function snapshot(uid:string,records:Trade[],slot:string,keep:Trade[]=[]){
 const bucket=env.BUCKET!,root=prefix(uid)
 const old=await getVersion(uid,slot)
 if(slot==="latest"&&old&&JSON.stringify(records)===JSON.stringify(old.records))return
 const gone=old?imageKeys(old.records):[]
 await bucket.put(root+slot,JSON.stringify({records}))
 if(/^\d/.test(slot)){
  const excess=(await listVersions(uid)).filter(x=>/^\d/.test(x.slot)).slice(7)
  for(const x of excess){
   const previous=await getVersion(uid,x.slot)
   if(previous)gone.push(...imageKeys(previous.records))
   await bucket.delete(root+x.slot)
  }
 }
 const live=new Set(imageKeys([...records,...keep]))
 await release(uid,gone.filter(k=>!live.has(k))).catch(()=>{})
}
export async function protect(uid:string,rows:Trade[],destructive=false){
 if(!rows.length)return
 const day=backupDay(Date.now())
 if(!await env.BUCKET!.head(prefix(uid)+day))await snapshot(uid,rows,day)
 if(destructive)await snapshot(uid,rows,"prior")
}
export async function ledgerVersion(rows:{id:string,data:string}[]){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(rows.map(x=>[x.id,x.data]))))
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("")
}
export async function restoreVersion(uid:string,slot:string,etag:string,expected?:string){
 const version=await getVersion(uid,slot)
 if(!version||version.etag!==etag)return false
 const db=env.DB!,stored=await storedRows(uid)
 if(expected&&await ledgerVersion(stored)!==expected)return false
 const current=stored.map(x=>JSON.parse(x.data))
 const ids=new Set(version.records.map(x=>x.id))
 if(ids.size!==version.records.length||!ids.size)return false
 for(const image of imageKeys(version.records)){
  if(!await env.BUCKET!.head(scope(uid)+image))return false
 }
 await snapshot(uid,current,"undo",version.records)
 // Abort the entire batch if a concurrent change would be overwritten.
 const ops=[db.prepare("INSERT INTO trades(id,owner,data) SELECT ?,?,NULL WHERE (SELECT count(*) FROM trades WHERE owner=?)<>?").bind(crypto.randomUUID(),uid,uid,stored.length)]
 for(const row of stored)ops.push(db.prepare("INSERT INTO trades(id,owner,data) SELECT ?,?,NULL WHERE NOT EXISTS(SELECT 1 FROM trades WHERE owner=? AND id=? AND data=?)").bind(crypto.randomUUID(),uid,uid,row.id,row.data))
 ops.push(db.prepare("DELETE FROM trades WHERE owner=?").bind(uid))
 for(const t of version.records){
  ops.push(db.prepare("INSERT INTO trades(id,owner,data) VALUES(?,?,?)").bind(t.id,uid,JSON.stringify({...t,revision:crypto.randomUUID()})))
  ops.push(db.prepare("DELETE FROM deleted_trades WHERE uid=? AND id=?").bind(uid,t.id))
 }
 await db.batch(ops)
 return true
}
