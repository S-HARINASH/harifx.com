import * as records from "./app/api/route";
import * as profile from "./app/api/profile/route";
import * as restore from "./app/api/restore/route";
export default {
 async fetch(req:Request) {
 const path=new URL(req.url).pathname;
 const route=path==="/api"?records:path==="/api/profile"?profile:path==="/api/restore"?restore:null;
 if(!route)return new Response(null,{status:404});
 try{
 if(req.method==="GET"&&"GET" in route)return await route.GET(req);
 if(req.method==="POST")return await route.POST(req);
 return new Response(null,{status:405});
 }catch{return Response.json({error:"Unable to process this request. Check your inputs or contact the site operator."},{status:500,headers:{"Cache-Control":"no-store"}})}
 }
};
