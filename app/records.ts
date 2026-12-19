import {order,stats,type Trade} from "./model"
export function records(data:Trade[]){
 const rows=data.filter(t=>(!t.kind||t.kind==="trade")&&t.result!=="Open").sort(order)
 const a=stats(rows)
 let streak=0,best=0,worst=0,biggest=-Infinity,net=0,priced=0
 const days=new Map<string,number>()
 for(const t of rows){
  streak=t.result==="Win"?Math.max(0,streak)+1:t.result==="Loss"?Math.min(0,streak)-1:0
  best=Math.max(best,streak);worst=Math.min(worst,streak)
  if(t.net!==""&&t.net!=null&&Number.isFinite(+t.net)){
   priced++;net+=+t.net;biggest=Math.max(biggest,+t.net)
   days.set(t.closeDate||t.date,(days.get(t.closeDate||t.date)||0)+Number(t.net))
  }
 }
 let day=-Infinity
 for(const v of days.values())day=Math.max(day,v)
 return {kind:"summary",count:a.count,w:a.w,l:a.l,rate:a.rate,rr:a.rr,streak,best,worst:-worst,net,priced,biggest:priced?biggest:null,day:priced?day:null,backtests:rows.filter(t=>!t.account).length}
}
