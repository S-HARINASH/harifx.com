// Node 24: node --test tests/journal.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
registerHooks({resolve(spec,ctx,next){
  if(spec.startsWith(".")&&!/\.\w+$/.test(spec))return next(spec+".ts",ctx);
  return next(spec,ctx);
}});
const {sizing,settle,check}=await import("../app/logic.ts");
const {transition}=await import("../app/plans.ts");
const {review,simulate}=await import("../app/practiceMath.ts");
const {excursion,changeForAccount,recovery,minutes,validateExtras}=await import("../app/analysis.ts");
const {validRecord,validImage}=await import("../app/validation.ts");
const {grants,expires,permitted}=await import("../app/permissions.ts");
const {records}=await import("../app/records.ts");
const {order}=await import("../app/model.ts");
const gold={date:"2026-12-01",time:"20:00",entry:2600,sl:2595,tp:2610,pip:0.01,pv:1,lots:0.04,step:0.01,cash:20,direction:"Long",symbol:"XAUUSD",result:"Win"};
const acc={id:"a",capital:2000,balance:2200,equity:2200,loss:5,mode:"Static",daily:0,stage:"Phase 1",targets:[10],history:[],status:"Active",min:0};
const trade={...gold,net:32,exit:2608,highPrice:2612,lowPrice:2598,account:"a",stage:"Phase 1"};
test("gold size, net with signed swap and fees",()=>{
  assert.equal(sizing(gold).size,.04);
  assert.equal(settle({...trade,commission:2,swap:-1}).net,29);
  assert.equal(settle({...trade,originalSL:2590}).realized,.8);
  assert.equal(settle({...trade,exit:2600}).result,"Breakeven");
});
test("forex size rounds down",()=>assert.equal(sizing({...gold,entry:1.1,sl:1.098,pip:.0001,pv:10,cash:55}).size,.27));
test("missing snapshot never fails",()=>{
  for(const x of ["",null,undefined,"  ","bad"]){
    assert.equal(check({...acc,balance:x}).flag,"Update required");
    assert.equal(check({...acc,equity:x}).remaining,null);
  }
});
test("static, trailing, soft and hard daily floors",()=>{
  assert.equal(transition({...acc,equity:1900}).status,"Failed");
  assert.equal(check({...acc,mode:"Trailing",floor:2170}).remaining,30);
  assert.equal(check({...acc,daily:2,dayFloor:2200,soft:true}).flag,"Daily pause");
  assert.equal(transition({...acc,daily:2,dayFloor:2200}).status,"Failed");
});
test("phase requires explicit confirmation and no open trades",()=>{
  assert.equal(transition(acc).stage,"Phase 1");
  assert.equal(transition({...acc,hasOpen:true},true).stage,"Phase 1");
  assert.equal(transition({...acc,hold:true},true).stage,"Phase 1");
  assert.equal(transition({...acc,status:"Passed",equity:1800},true).status,"Failed");
  assert.equal(transition(acc,true).stage,"Funded");
  assert.equal(transition(acc,true).history[0].balance,2200);
});
test("snapshot cutoff, edits, deletes and restoration",()=>{
  const c=t=>changeForAccount(t,acc);
  assert.equal(c({...trade,inSnapshot:true}),0);
  assert.equal(changeForAccount(trade,{...acc,snapshotThrough:trade.date}),0);
  assert.equal(changeForAccount({...trade,closeDate:"2026-12-02"},{...acc,snapshotThrough:trade.date}),32);
  assert.equal(c({...trade,net:22})-c(trade),-10);
  assert.equal(c(undefined)-c(trade),-32);
  assert.equal(c(trade)-c(undefined),32);
});
test("long and short MAE, MFE and exit efficiency",()=>{
  for(const t of [trade,{...trade,direction:"Short",highPrice:2602,lowPrice:2588,sl:2605,exit:2592}]){
    const x=excursion(t);assert.equal(x.mae,-.4);assert.equal(x.mfe,2.4);assert.equal(x.maeUSD,-8);assert.equal(x.mfeUSD,48);assert.equal(x.surrendered,16);assert.ok(Math.abs(x.efficiency-200/3)<1e-8);
  }
});
test("old trades keep unavailable metrics",()=>{assert.equal(excursion(gold),null);assert.equal(validRecord(gold),true);assert.equal(recovery([gold]).count,0)});
test("date and price validation",()=>{
  assert.ok(validateExtras({...trade,lowPrice:2601}));
  assert.ok(validateExtras({...trade,closeDate:trade.date,closeTime:"10:00"}));
  assert.equal(validRecord({...trade,date:"2026-02-30"}),false);
  assert.equal(validRecord({...trade,net:-3}),false);
  assert.equal(minutes(trade.date,trade.time,"2026-12-02T01:00"),300);
});
test("overnight trades report on closing day",()=>{
  const rows=[{...trade,closeDate:"2026-12-03"},{...trade,date:"2026-12-03",time:"12:00"}];
  assert.equal(records(rows).day,64);assert.equal(rows.sort(order)[0].time,"12:00");
});
test("closed net recovery excludes unpriced and open rows",()=>{
  const r=recovery([100,-60,60,-20,5].map((net,i)=>({net,date:"2026-12-0"+(i+1)})).concat([{result:"Open",net:900},{}]));
  assert.deepEqual([r.max,r.remaining,r.percent,r.longest,r.active,r.count],[60,15,25,2,2,5]);
});
test("visitor data scope and expiration metadata",()=>{
  const p={role:"visitor",permissions:'["journal","until:12345"]'};
  assert.equal(expires(p),12345);assert.deepEqual(grants(p),["journal"]);
  const data=permitted(p,[{...trade,image:"photo",link:"link"}, {...acc,kind:"account"}]);
  assert.equal(data.length,1);assert.equal(data[0].image,undefined);assert.equal(data[0].account,"linked");
});
test("reject mislabeled images",async()=>assert.equal(await validImage(new File(["plain text payload"],"a.png",{type:"image/png"})),false));
test("simulator and checklist",()=>{
  assert.equal(simulate(2000,100,20,10,[-1],false).survival[5],0);
  assert.equal(review([{rulesList:["a"],ticks:[0]},{rulesList:["b","c","d"],ticks:[]}]).discipline,25);
});
test("atomic guard rolls back stale writes",()=>{
  const db=new DatabaseSync(":memory:");
  db.exec("CREATE TABLE trades(id TEXT PRIMARY KEY,owner TEXT NOT NULL,data TEXT NOT NULL);INSERT INTO trades VALUES('a','u','new')");
  const sql=readFileSync(new URL("../app/api/route.ts",import.meta.url),"utf8").match(/"(INSERT INTO trades\(id,owner,data\) SELECT .*?data=\?\))"/)[1];
  const guard=db.prepare(sql);
  guard.run("g","u","u","a","new");
  db.exec("BEGIN; INSERT INTO trades VALUES('b','u','other')");
  assert.throws(()=>guard.run("g","u","u","a","old"),/NOT NULL/);
  db.exec("ROLLBACK");assert.equal(db.prepare("SELECT count(*) n FROM trades").get().n,1);db.close();
});

test("account deletion hides all linked activity and restores funded history intact",async()=>{
  const {accountLists,changeAccountState}=await import("../app/accountBin.ts")
  const a={id:"a",kind:"account",stage:"Funded",history:[{stage:"Phase 1",profit:160}],revision:"v1"}
  const related=["trade","payout","certificate","proof"].map(kind=>({kind,id:kind,account:"a",image:"test"}))
  const other=[{kind:"account",id:"b"},{account:"b",id:"t2"}]
  const removed=changeAccountState(a,"remove")
  const rows=[removed,...related,...other]
  assert.deepEqual(accountLists(rows).active,other)
  assert.deepEqual(accountLists(rows).removed,[removed])
  assert.deepEqual(permitted({role:"visitor"},rows),other)
  assert.equal(changeAccountState(removed,"remove"),null)
  assert.equal(changeAccountState(related[0],"remove"),null)
  const restored=changeAccountState(removed,"restore")
  assert.deepEqual(restored.history,a.history)
  assert.notEqual(restored.revision,a.revision)
  assert.deepEqual(accountLists([restored,...related,...other]).active,[restored,...related,...other])
})

test("CFD templates have official links and separate market results",async()=>{
  const {findPlans,create}=await import("../app/plans.ts");
  const firms=["Blue Guardian","BrightFunded","AquaFunded","Goat Funded Trader","Maven Trading","Funded Trading Plus","FundingRock"];
  const group=findPlans("Forex & CFDs","").filter(p=>firms.includes(p.firm));
  assert.equal(new Set(group.map(p=>p.firm)).size,7);
  assert.equal(new Set(group.map(p=>p.firm+p.plan)).size,18);
  for(const p of group){
    assert.equal(new URL(p.url).protocol,"https:");
    assert.ok(p.daily>0&&p.loss>=p.daily);
    assert.equal(create(p).stage,p.targets.length?"Phase 1":"Funded");
  }
  assert.equal(findPlans("Futures","Maven").length,0);
  assert.equal(findPlans("Forex & CFDs","Tradeify Futures").length,0);
  assert.equal(findPlans("Forex & CFDs","brightfunded 2 step").length,1);
});
test("consistency changes only on promotion to funded",async()=>{
  const {advance,create,findPlans}=await import("../app/plans.ts");
  const phase2=advance(create(findPlans("Forex & CFDs","Funded Trading Plus 2-Step")[0]));
  assert.equal(phase2.consistency,35);
  const funded=advance(phase2);
  assert.equal(funded.consistency,50);
  assert.equal(funded.history[1].consistency,35);
});

test("Legion and FTM programs, search aliases and funded terms",async()=>{
  const {findPlans,advance,create}=await import("../app/plans.ts");
  const select=q=>findPlans("Forex & CFDs",q);
  assert.equal(select("Legion Funding").length,5);
  assert.equal(select("FTM").length,7);
  assert.deepEqual(select("ftm"),select("funded trader markets"));
  for(const p of [...select("Legion"),...select("FTM")]) assert.ok(new URL(p.url).protocol==="https:");
  const one=create(select("Legion Funding 1-Step")[0]);
  assert.equal(one.mode,"Static");
  assert.equal(advance(one).mode,"Trailing");
  assert.equal(advance(one).min,5);
  const two=advance(create(select("FTM 2-step")[0]));
  assert.equal(two.min,3);
  assert.equal(advance(two).dayType,"Profitable");
  assert.equal(advance(two).min,5);
  const nitro={...create(select("FTM 1 step Nitro")[0]),best:500,base:2000};
  assert.equal(check(nitro).ratio,50);
  const funded={...advance(nitro),best:500,base:2000};
  assert.equal(funded.consistency,45);
  assert.equal(check(funded).ratio,25);
  assert.equal(create(select("FTM Instant Funding Pro")[0]).stage,"Funded");
});
