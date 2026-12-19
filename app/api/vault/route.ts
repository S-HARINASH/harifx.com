import {current,legit} from "../../session"
import {ledgerVersion,getVersion,listVersions,restoreVersion,snapshot,storedRows,protect} from "../../vault"
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}})
export async function POST(req:Request){
 const u=await current(req)
 if(!u||u.role==="visitor"||!legit(req)||req.headers.get("x-hfx-user")!==u.name)return reply({},403)
 const {action,slot,etag,expected}=await req.json() as Record<string,string>
 try{
  if(action==="restore"){
   if(!expected||!await restoreVersion(u.id,slot,etag,expected))return reply({error:"Version changed or an image is missing. Refresh and try again."},409)
   return reply({restored:true})
  }
  if(action==="preview"){
   const data=await getVersion(u.id,slot)
   return data&&data.etag===etag?reply({expected:await ledgerVersion(await storedRows(u.id)),count:data.records.length,trades:data.records.filter(x=>!x.kind||x.kind==="trade").length}):reply({error:"Refresh the version list."},409)
  }
  if(action==="manual"||action==="sync"){
   const rows=(await storedRows(u.id)).map(x=>JSON.parse(x.data))
   if(rows.length){
    await protect(u.id,rows)
    await snapshot(u.id,rows,action==="manual"?"manual":"latest")
   }else if(action==="manual")return reply({error:"Add a record before creating a backup."},400)
   if(action==="sync")return reply({saved:true})
  }
  return reply({versions:await listVersions(u.id)})
 }catch{return reply({error:"Could not complete the backup action. Refresh before retrying."},503)}
}
