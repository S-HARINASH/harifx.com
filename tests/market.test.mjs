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
