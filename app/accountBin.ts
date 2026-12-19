import type {Trade} from "./model"

export function accountLists(rows:Trade[]){
  const removed=rows.filter(t=>t.kind==="account"&&t.removedAt)
  const ids=new Set(removed.map(t=>t.id))
  return {removed,active:rows.filter(t=>!ids.has(t.id)&&!ids.has(t.account))}
}

export function changeAccountState(original:Trade, action:string){
  if(original.kind!=="account"||action!==(original.removedAt?"restore":"remove"))return null
  const next:Trade={...original,revision:crypto.randomUUID()}
  if(action==="restore")delete next.removedAt
  else next.removedAt=Date.now()
  return next
}
