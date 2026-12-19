export type EventRow={title:string,currency:string,at:number,impact:string,forecast:string,previous:string}
export function events(data:unknown):EventRow[]{
 if(!Array.isArray(data))throw Error("Expected a Forex Factory JSON export.")
 const result:EventRow[]=[]
 for(const e of data){
  if(!e||typeof e.title!=="string"||typeof e.country!=="string"||typeof e.date!=="string"||!/(?:Z|[+-]\d\d:?\d\d)$/i.test(e.date))continue
  const at=Date.parse(e.date)
  if(!Number.isFinite(at))continue
  const text=(x:unknown)=>String(x??"").trim().slice(0,55)
  result.push({title:e.title.trim().slice(0,200),at,currency:text(e.country),impact:text(e.impact)||"Other",forecast:text(e.forecast),previous:text(e.previous)})
 }
 if(!result.length)throw Error("No dated calendar events found.")
 return result.sort((a,b)=>a.at-b.at)
}
export const istDay=(at:number)=>new Date(at+19800000).toISOString().slice(0,10)
export const istTime=(at:number)=>new Date(at).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:true})
