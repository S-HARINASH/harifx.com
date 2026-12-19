import {registerHooks} from "node:module"
import test from "node:test"
import assert from "node:assert/strict"
import {DatabaseSync} from "node:sqlite"
import {buildSync} from "esbuild"
import {createRequire} from "node:module"
registerHooks({resolve(spec,ctx,next){return next(spec.startsWith(".")&&!/\.\w+$/.test(spec)?spec+".ts":spec,ctx)}})
const {edgeGroups,riskReview,duplicate}=await import("../app/edge.ts")
const {publicReport}=await import("../app/showcase.ts")
const trade={date:"2026-12-15",entryDate:"2026-12-14",time:"09:00",closeDate:"2026-12-15",closeTime:"10:00",symbol:"XAUUSD",smt:"Bullish",entry:3000,lots:.04,direction:"Long",net:-20,result:"Loss",strategy:"Alpha"}
test("Edge analysis accounts for overnight trades, filtered losses and news direction",()=>{
 const rows=[trade,{...trade,time:"09:10",closeTime:"10:05"},{...trade,time:"09:20",closeTime:"10:10",net:70,result:"Win",eventAt:"2026-12-14T09:15",impact:"High"},{...trade,net:null,closeTime:"10:20"}]
 assert.equal(edgeGroups(rows,"Holding time")[0].label,"4 h or more")
 assert.equal(edgeGroups(rows,"High-impact news")[0].label,"1–30 min after")
 assert.equal(edgeGroups(rows,"After losses").find(x=>x.label==="After 2 losses").net,70)
 assert.deepEqual(edgeGroups(rows,"Strategy")[0],{label:"Alpha",net:30,n:3,avg:10,loss:40,days:1,positive:1,win:1/3*100})
 assert.equal(edgeGroups(rows,"SMT confirmation")[0].n,3)
})
test("risk compares commission inclusive loss with tightest known limit",()=>{
 const a={capital:2000,stage:"Funded",mode:"Static",balance:2000,equity:2000,loss:5,daily:2,dayFloor:1980}
 const t={...trade,pip:.01,pv:1,sl:2995,commission:.2}
 assert.equal(riskReview(a,t).breach,true)
 assert.equal(riskReview(a,t).risk,20.2)
 assert.equal(riskReview(a,trade).risk,null)
 assert.equal(riskReview({...a,daily:0},t).breach,false)
})
test("duplicate keys prefer ticket and respect journal boundaries",()=>{
 assert.equal(duplicate(trade,{...trade,entry:"3000"}),true)
 assert.equal(duplicate({...trade,ticket:45},{...trade,ticket:"45"}),true)
 assert.equal(duplicate({...trade,ticket:45},{...trade,ticket:44}),false)
 assert.equal(duplicate(trade,{...trade,account:"personal"}),false)
})
test("public report omits identifiers, proof URLs, removed accounts, open trades and optional money",()=>{
 const rows=[trade,{...trade,account:"x",image:"secret",link:"secret",why:"secret"},{kind:"account",id:"z",removedAt:1},{...trade,account:"z"},{...trade,account:"x",result:"Open"}]
 const p=publicReport(rows,"Prop firms",false)
 assert.deepEqual(p,{source:"Prop firms",count:1,wins:0,losses:1,rate:0,proof:1})
 assert.equal(publicReport(rows,"Prop firms",true).net,-20)
})
const require=createRequire(import.meta.url)
function bundle(path,mocks={}){
 const code=buildSync({entryPoints:[path],bundle:true,write:false,format:"cjs",platform:"node",jsx:"automatic",packages:"external",external:Object.keys(mocks)}).outputFiles[0].text
 const mod={exports:{}}
 new Function("require","module","exports",code)(id=>mocks[id]||require(id),mod,mod.exports)
 return mod.exports
}
test("MT5 English Positions import respects duplicate price/time headers and signed fees",()=>{
 const {parseRows}=bundle("app/Transfer.tsx")
 const data=[["Time","Position","Symbol","Type","Volume","Price","S / L","T / P","Time","Price","Commission","Fee","Swap","Profit"],["2025.06.05 05:30:19","99887123","XAUUSD.c","buy","0.01","2 510.00","","2520.00","2025.06.05 05:42:38","2508.50","-0.06","0","0","-1.50"],["Orders"]]
 const {out}=parseRows(data)
 assert.equal(out.length,1)
 assert.equal(out[0].net,-1.56)
 assert.equal(out[0].closeTime,"05:42")
 assert.equal(out[0].time,"05:30")
 assert.equal(out[0].symbol,"XAUUSD")
 assert.equal(out[0].r,null)
})
test("cloud recovery rolls back a changed ledger and preserves another owner and undo",async()=>{
 const db=new DatabaseSync(":memory:")
 db.exec("CREATE TABLE trades (id TEXT PRIMARY KEY, owner TEXT,data TEXT NOT NULL);CREATE TABLE deleted_trades(id TEXT PRIMARY KEY,uid TEXT,data TEXT)")
 const stmt=db.prepare("INSERT INTO trades VALUES (?,?,?)")
 stmt.run("a","u",JSON.stringify({...trade,id:"a"}))
 stmt.run("b","other",JSON.stringify({id:"b"}))
 const files=new Map()
 const bucket={async head(k){return files.get(k)},async put(k,v){files.set(k,{key:k,uploaded:new Date(),etag:crypto.randomUUID(),json:async()=>JSON.parse(v)})},async get(k){return files.get(k)},async list({prefix}){return {objects:[...files.values()].filter(x=>x.key.startsWith(prefix))}},async delete(k){files.delete(k)}}
 const env={BUCKET:bucket,DB:{prepare(sql){return {bind(...args){return {run:()=>db.prepare(sql).run(...args),all:()=>({results:db.prepare(sql).all(...args)})}}}},async batch(ops){db.exec("BEGIN");try{for(const op of ops)op.run();db.exec("COMMIT")}catch(e){db.exec("ROLLBACK");throw e}}}}
 const v=bundle("app/vault.ts",{"cloudflare:workers":{env}})
 await v.snapshot("u",[{...trade,id:"a"}],"manual")
 const copy=await v.getVersion("u","manual")
 assert.equal(await v.getVersion("other","manual"),null)
 assert.equal(await v.restoreVersion("u","manual","stale"),false)
 stmt.run("c","u",JSON.stringify({id:"c"}))
 assert.equal(await v.restoreVersion("u","manual",copy.etag),true)
 assert.equal((await v.storedRows("u")).length,1)
 assert.equal((await v.storedRows("other")).length,1)
 const undo=await v.getVersion("u","undo")
 assert.equal(undo.records.length,2)
 assert.ok(await v.restoreVersion("u","undo",undo.etag))
 assert.equal((await v.storedRows("u")).length,2)
 for(let i=10;i<20;i++)await v.snapshot("u",[trade],"2026-12-"+i)
 assert.equal((await v.listVersions("u")).filter(x=>/^\d/.test(x.slot)).length,7)
 db.close()
})
test("manual commissions enter R risk and USD-base pairs use exit conversion",async()=>{
 const {settle}=await import("../app/logic.ts")
 const x=settle({...trade,sl:2995,exit:3005,pv:1,pip:.01,commission:.2})
 assert.equal(x.net,19.8)
 assert.equal(x.realized,19.8/20.2)
 const y=settle({...trade,symbol:"USDJPY",entry:150,sl:149,exit:151,pip:.01,lots:.29})
 assert.equal(y.net,192.05)
})
test("share links require owner consent, suppress money, expire and revoke",async()=>{
 const files=new Map()
 const bucket={async get(k){return files.has(k)?{json:()=>JSON.parse(files.get(k))}:null},async put(k,v){files.set(k,v)},async delete(k){files.delete(k)}}
 const env={BUCKET:bucket,DB:{prepare:()=>({bind:()=>({all:()=>({results:[{data:JSON.stringify({...trade,why:"private",ticket:"hidden"})}]})})})}}
 const user={name:"demo",id:"u",role:"visitor"}
 const api=bundle("app/api/showcase/route.ts",{"cloudflare:workers":{env},"../../session":{current:()=>user,legit:()=>true}})
 const run=(action)=>api.POST(new Request("https://example.org/api/showcase",{method:"POST",headers:{"x-hfx-user":"demo"},body:JSON.stringify({action,source:"Backtesting"})}))
 assert.equal((await run("publish")).status,403)
 user.role="main"
 const {token}=await (await run("publish")).json()
 const get=()=>api.GET(new Request("https://example.org/api/showcase?id="+token))
 const report=await (await get()).text()
 assert.doesNotMatch(report,/private|hidden|net|ticket|username|uid|strategy/)
 assert.match(report,/"count":1/)
 const key="public-report/"+token
 const copy=files.get(key)
 files.set(key,JSON.stringify({...JSON.parse(copy),expires:1}))
 assert.equal((await get()).status,404)
 files.set(key,copy)
 await run("revoke")
 assert.equal((await get()).status,404)
})
test("backup API refuses visitors and crossed login sessions",async()=>{
 const user={name:"demo",id:"u",role:"visitor"}
 const api=bundle("app/api/vault/route.ts",{"cloudflare:workers":{env:{}},"../../session":{current:()=>user,legit:()=>true}})
 const run=name=>api.POST(new Request("https://example.org/api/vault",{method:"POST",headers:{"x-hfx-user":name},body:JSON.stringify({action:"list"})}))
 assert.equal((await run("demo")).status,403)
 user.role="main"
 assert.equal((await run("someone")).status,403)
})
test("profile owns backup tools, journal import and replay render in isolation",()=>{
 const {createElement:h}=require("react"),{renderToStaticMarkup:render}=require("react-dom/server")
 const Transfer=bundle("app/Transfer.tsx").default
 const {EdgeView}=bundle("app/EdgeView.tsx")
 const {Replay}=bundle("app/Practice.tsx")
 assert.match(render(h(Transfer,{backups:true,real:[]})),/Full backup/)
 assert.doesNotMatch(render(h(Transfer,{rows:[],real:[]})),/Full backup|Restore ZIP/)
 assert.match(render(h(EdgeView,{rows:[trade]})),/Alpha/)
 const html=render(h(Replay,{done:[{...trade,image:"pre-image",exitShot:{image:"post-image"}}]}))
 assert.match(html,/pre-image/)
 assert.doesNotMatch(html,/post-image/)
})
