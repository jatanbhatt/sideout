import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto'
import {get} from '@vercel/blob'

export const reply=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie',...headers}})
export type Role='team'|'owner'
const cookieName='__Host-sideout'
const password=(role:Role)=>role==='owner'?process.env.SIDEOUT_OWNER_PASSWORD:process.env.SIDEOUT_TEAM_PASSWORD
export function configured(){
 return Boolean(process.env.BLOB_READ_WRITE_TOKEN&&(process.env.SIDEOUT_COOKIE_KEY?.length||0)>=48&&password('team')&&(password('owner')?.length||0)>=20&&password('team')!==password('owner'))
}
export function cookie(value:string,lifetime=0){
 return {'Set-Cookie':cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+lifetime}
}
const sign=(v:string)=>createHmac('sha256',process.env.SIDEOUT_COOKIE_KEY!).update(v).digest()
export function checkPassword(input:string):Role|null{
 if(!configured())return null
 const digest=sign('password|'+input)
 for(const role of ['owner','team'] as const){
  if(timingSafeEqual(digest,sign('password|'+password(role))))return role
 }
 return null
}
const ticket=(payload:string,role:Role)=>sign('room|'+payload+'|'+password(role))
export function grant(role:Role){
 const lifetime=role==='owner'?12*3600:7*24*3600
 const payload=role+'.'+(Math.floor(Date.now()/1000)+lifetime)+'.'+randomUUID()
 return cookie(payload+'.'+ticket(payload,role).toString('hex'),lifetime)
}
export function access(req:Request):Role|null{
 const value=req.headers.get('cookie')?.split(/;\s*/).find(t=>t.startsWith(cookieName+'='))?.slice(cookieName.length+1)
 if(!configured()||!value||!/^(team|owner)\.\d{10}\.[0-9a-f-]{36}\.[a-f0-9]{64}$/.test(value))return null
 const [role,expires,nonce,sig]=value.split('.')
 if((role!=='team'&&role!=='owner')||Number(expires)<=Date.now()/1000)return null
 return timingSafeEqual(Buffer.from(sig,'hex'),ticket(role+'.'+expires+'.'+nonce,role))?role:null
}
export function validPost(req:Request){
 return req.headers.get('X-Sideout')==='1'&&req.headers.get('Sec-Fetch-Site')!=='cross-site'&&req.headers.get('Content-Type')?.split(';')[0]==='application/json'
}
export const gameId=/^(?:[a-f0-9]{16}|finals)$/
export const versionId=/^[a-z0-9]{1,12}$/
export const playerId=/^[a-zA-Z0-9_-]{1,24}$/
export const mediaKey=(id:string,rev:string,p:string)=>'reels/'+id+'/'+rev+'/'+p+'.mp4'
export async function readGame(id:string){
 if(!gameId.test(id))return null
 const object=await get('games/'+id+'.json',{access:'private',useCache:false})
 if(!object?.stream)return null
 const g=await new Response(object.stream).json()
 if(g.id!==id||g.status!=='saved'||!g.approved)return null
 return g
}
export function forTeam(g:any){
 const {id,version,title,date,status,approved,players,rallies,reels,duration}=g
 return {id,version,title,date,status,approved,players:players.map(({id,name,role}:{id:string,name:string,role:string})=>({id,name,role})),rallies,reels,duration}
}
// Per-instance burst protection. Bound memory so old client addresses cannot accumulate.
const tries=new Map<string,{slot:number,n:number}>()
export function throttled(req:Request){
 const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'shared'
 const slot=Math.floor(Date.now()/60000)
 if(tries.size>5000)tries.clear()
 const last=tries.get(ip)
 const n=last?.slot===slot?last.n+1:1
 tries.set(ip,{slot,n})
 return n>12
}
