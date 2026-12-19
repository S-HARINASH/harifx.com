import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import test from 'node:test'
registerHooks({resolve(spec,ctx,next){return next(spec.startsWith(".")&&!/\.\w+$/.test(spec)?spec+".ts":spec,ctx)}})
const {spec,plan}=await import('../app/lot.ts')
const {settle}=await import('../app/logic.ts')
const {events,istDay,istTime}=await import('../app/calendar.ts')
const gold={...spec("XAUUSD"),direction:"Long",entry:"3000",sl:"2995",cash:"20",mode:"Price"}
test("gold fee-inclusive risk and minimum",()=>{
 assert.equal(plan(gold).lots,.04)
 assert.equal(plan({...gold,fee:7}).lots,.03)
 assert.equal(plan({...gold,fee:7}).loss,15.21)
 assert.equal(plan({...gold,cash:4.99}).lots,0)
 assert.equal(plan({...gold,riskMode:"Percent",capital:2000,riskPct:1}).lots,.04)
 assert.equal(plan({...gold,sl:3010}).lots,0)
 assert.equal(plan({...gold,mode:"Gap",entry:"",distance:5}).lots,.04)
 assert.equal(plan({...gold,mode:"Points",point:.001,distance:5000}).lots,.04)
})
test("short, FX points, cross conversion and futures",()=>{
 const fx={...gold,...spec("EURUSD"),direction:"Short",entry:1.11,sl:1.112,cash:50}
 assert.equal(plan(fx).lots,.25)
 assert.equal(plan({...fx,mode:"Points",distance:200}).lots,.25)
 assert.equal(plan({...fx,mode:"Pips",distance:20}).lots,.25)
 const cross={...fx,...spec("EURJPY"),entry:160,sl:160.30}
 assert.equal(plan(cross,150).lots,.25)
 assert.equal(plan(cross).lots,0)
 const usd={...gold,...spec("USDJPY"),entry:150,sl:149.5,cash:100}
 assert.equal(plan(usd).lots,.29)
 const settled=settle({...usd,usdBaseUnits:100000,lots:.29,exit:151,result:"Win"})
 assert.equal(settled.net,192.05)
 assert.equal(plan({...gold,...spec("ES"),entry:5000,sl:4999,cash:125}).lots,2)
})
test("IST uses the event offset and handles midnight",()=>{
 const a=events([{date:"2026-12-13T16:30:00-05:00",country:"NZD",title:"Test"},{date:"2026-06-12T08:30:00-04:00",country:"USD",title:"Test"}])
 assert.equal(istDay(a[1].at),"2026-12-14")
 assert.match(istTime(a[1].at),/03:00.*am/i)
 assert.match(istTime(a[0].at),/06:00.*pm/i)
 assert.throws(()=>events([]))
})
test("gold at 2000 with a 1970 stop displays raw volume even below minimum",()=>{
 const screenshot={...gold,entry:"2000",sl:"1970",cash:"25",fee:"05"}
 const r=plan(screenshot)
 assert.equal(r.raw,25/3005)
 assert.equal(r.raw.toFixed(8),"0.00831947")
 assert.equal(r.belowMinimum,true)
 assert.equal(r.lots,0)
 assert.equal(r.minimumRisk,30.05)
 assert.equal(r.shortfall,5.05)
 assert.equal(plan({...screenshot,cash:"30.05"}).lots,.01)
 assert.equal(plan({...screenshot,cash:"30.04"}).belowMinimum,true)
 assert.equal(plan({...screenshot,min:.001,step:.001}).lots,.008)
 assert.equal(plan({...screenshot,min:.001,step:.001}).loss,24.04)
 assert.equal(plan({...screenshot,sl:""}).raw,null)
 assert.equal(plan({...screenshot,fee:0}).shortfall,5)
})

const {ranked,sorted,newsValue,tradeValue}=await import("../app/grouping.ts")
test("check a specific size, fee basis, targets and volume bounds",()=>{
 const p=plan({...gold,check:.04,tp:3010,fee:3.5,feeMode:"Per side"})
 assert.equal(p.fee,7)
 assert.equal(p.lots,.03)
 assert.equal(p.reward,29.79)
 assert.equal(p.nextRisk,20.28)
 assert.equal(p.checkRisk,20.28)
 assert.equal(p.checkValid,true)
 assert.equal(plan({...gold,check:.035}).checkValid,false)
 assert.equal(plan({...gold,tp:2990}).reward,null)
 assert.equal(plan({...gold,max:.025}).nextRisk,null)
 assert.equal(plan({...gold,max:.025}).lots,.02)
 assert.equal(plan({...gold,step:.000000001}).lots,0)
 assert.equal(plan({...gold,sl:""}).gap,0)
 const j=plan({...gold,...spec("USDJPY"),direction:"Short",entry:150,sl:151,tp:149,cash:100})
 assert.equal(j.lots,.15)
 assert.equal(j.reward,+(15000/149).toFixed(10))
})
test("strategy groups use entry date and only measured outcomes",()=>{
 const a={date:"2026-12-15",entryDate:"2026-12-14",time:"09:12",symbol:"xauusd",strategy:"Breakout",net:35,r:2,result:"Win"}
 const rows=[a,{...a,net:-10,time:"09:59",result:"Loss",r:null},{...a,net:2,time:"",r:null},{...a,net:"",r:null},{...a,result:"Open"}]
 const g=ranked(rows,"Instrument × weekday × hour","net")[0]
 assert.equal(g.label,"XAUUSD · Monday · 09:00–09:59")
 assert.equal(g.count,2)
 assert.equal(g.sum,25)
 assert.equal(g.rate,50)
 assert.equal(ranked(rows,"Strategy × instrument","net")[0].sum,27)
 assert.equal(ranked(rows,"Instrument","r")[0].count,1)
})
test("numeric sorts handle event scales, dates, severity and blanks",()=>{
 const list=[{at:5,impact:"Low",forecast:"—"},{at:2,impact:"High",forecast:"2M"},{at:8,impact:"Medium",forecast:"900K"}]
 const order=(key,desc)=>sorted(list,{key,desc},newsValue).map(x=>x.at)
 assert.deepEqual(order("Forecast",true),[2,8,5])
 assert.deepEqual(order("Forecast",false),[8,2,5])
 assert.deepEqual(order("Impact",true),[2,8,5])
 assert.deepEqual(order("Time (IST)",false),[2,5,8])
 assert.equal(tradeValue({net:"-10"},"Net $"),-10)
})
