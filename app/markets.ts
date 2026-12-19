import {events} from "./calendar"
const sources={
 calendar:"https://nfs.faireconomy.media/ff_calendar_thisweek.json",
 rates:"https://api.frankfurter.dev/v2/rates?base=USD"
}
type Feed=keyof typeof sources
type Snapshot={data:unknown,updated:number}
const recent=new Map<Feed,Snapshot>(),pending=new Map<Feed,Promise<Snapshot>>(),failed=new Map<Feed,number>()
async function read(key:Feed){
 const result=await fetch(sources[key],{headers:{accept:"application/json"},signal:AbortSignal.timeout(9000),cf:{cacheEverything:true,cacheTtlByStatus:{"200-299":3600,"400-599":0}}} as RequestInit)
 if(!result.ok)throw Error()
 const raw=await result.json() as any
 const data=key==="calendar"?events(raw):raw.filter((x:any)=>x.base==="USD"&&/^[A-Z]{3}$/.test(x.quote)&&Number.isFinite(x.rate)&&x.rate>0&&/^\d{4}-\d\d-\d\d$/.test(x.date)).map(({quote,rate,date}:any)=>({quote,rate,date}))
 if(!data.length)throw Error()
 const snapshot={data,updated:Date.now()}
 recent.set(key,snapshot)
 return snapshot
}
export async function market(key:string){
 if(key!=="calendar"&&key!=="rates")return new Response(null,{status:404})
 let snapshot=recent.get(key),stale=false
 if(!snapshot||Date.now()-snapshot.updated>=3600000){
  try{
   if((failed.get(key)||0)>Date.now())throw Error()
   if(!pending.has(key))pending.set(key,read(key).finally(()=>pending.delete(key)))
   snapshot=await pending.get(key)
  }catch{stale=true;if((failed.get(key)||0)<=Date.now())failed.set(key,Date.now()+300000)}
 }
 const ok=snapshot&&Date.now()-snapshot.updated<86400000
 return Response.json(ok?{...snapshot,stale}:{error:"Source unavailable"},{status:ok?200:503,headers:{"Cache-Control":"no-store"}})
}
