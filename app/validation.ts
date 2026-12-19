import {present,validDay,validateExtras} from "./analysis";
import type {Trade} from "./model";
export async function validImage(file:File){
  if(file.size>8388608 || file.size<12)return false;
  const h=new Uint8Array(await file.slice(0,12).arrayBuffer());
  if(file.type==="image/jpeg")return h[0]===255&&h[1]===216&&h[2]===255;
  if(file.type==="image/png")return [137,80,78,71,13,10,26,10].every((n,i)=>h[i]===n);
  return file.type==="image/webp"&&String.fromCharCode(...h.slice(0,4))==="RIFF"&&String.fromCharCode(...h.slice(8))==="WEBP";
}
export function validRecord(t:Trade){
  if(!t || typeof t!=="object")return false;
  if(t.kind==="account")return Array.isArray(t.targets)&&typeof t.stage==="string"&&present(t.balance)&&present(t.equity)&&t.capital>0;
  if(t.kind==="payout")return present(t.amount)&&+t.amount>0&&validDay(t.date);
  if(t.kind&&t.kind!=="trade")return true;
  if(!validDay(t.date)||typeof t.symbol!=="string"||!t.symbol.trim()||!["Long","Short"].includes(t.direction)||!["Open","Win","Loss","Breakeven"].includes(t.result)||validateExtras(t))return false;
  if(t.result==="Open"&&(t.closeTime||t.closeDate))return false;
  if(t.news!=null&&typeof t.news!=="string")return false;
  if(t.net!=null&&t.net!==""&&(!present(t.net)||t.result!==(t.net>0?"Win":t.net<0?"Loss":"Breakeven")))return false;
  return present(t.entry)&&t.entry>0&&(t.r==null||Number.isFinite(t.r))&&(t.rr==null||Number.isFinite(t.rr));
}
