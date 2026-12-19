import {env} from "cloudflare:workers"
import {current,legit} from "../../session"
import {publicReport,sources} from "../../showcase"
import {storedRows} from "../../vault"
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers})
const index=(id:string)=>"share-status/"+id
const path=(id:string)=>"public-report/"+id
const read=async(key:string)=>(await env.BUCKET!.get(key))?.json<any>()
export async function GET(req:Request){
 const token=new URL(req.url).searchParams.get("id")||""
 const item=/^[a-f0-9-]{36}$/.test(token)?await read(path(token)):null
 if(!item||item.expires<Date.now()||(await read(index(item.uid)))?.token!==token)return new Response("This Harifx report is unavailable or expired.",{status:404,headers})
 return reply({report:item.report,time:item.time,expires:item.expires})
}
export async function POST(req:Request){
 const u=await current(req)
 if(!u||u.role==="visitor"||!legit(req)||req.headers.get("x-hfx-user")!==u.name)return reply({},403)
 const {action,source,amounts}=await req.json() as any
 const bucket=env.BUCKET!,key=index(u.id),old=await read(key)
 if(action==="status")return reply(old?.expires>Date.now()?old:{})
 if(action==="revoke"){
  await bucket.delete(key)
  if(old?.token)await bucket.delete(path(old.token))
  return reply({})
 }
 if(action!=="publish"||!sources.includes(source))return reply({},400)
 const report=publicReport((await storedRows(u.id)).map(x=>JSON.parse(x.data)),source,amounts===true)
 if(!report.count)return reply({error:"No closed trades in that journal."},400)
 const time=Date.now(),next={time,expires:time+30*86400000,token:crypto.randomUUID(),report}
 await bucket.put(path(next.token),JSON.stringify({...next,uid:u.id}))
 await bucket.put(key,JSON.stringify(next))
 if(old?.token)await bucket.delete(path(old.token))
 return reply(next)
}
