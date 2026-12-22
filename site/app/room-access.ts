import {env} from 'cloudflare:workers'
import {getChatGPTUser} from './chatgpt-auth'
const secret=env as typeof env & {SIDEOUT_COOKIE_KEY?:string,SIDEOUT_TEAM_PASSWORD?:string}
const enc=new TextEncoder()
export const reply=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie',...headers}})
const cookieName='__Host-sideout'
const hours=24*7
export function cookie(value:string){return {'Set-Cookie':cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?3600*hours:0)}}
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const raw=(s:string)=>Uint8Array.from(s.match(/../g)!,x=>parseInt(x,16))
export function configured(){return (secret.SIDEOUT_COOKIE_KEY?.length||0)>=48&&(secret.SIDEOUT_TEAM_PASSWORD?.length||0)>0}
async function key(){
 if(!configured())throw Error('Missing team configuration')
 return crypto.subtle.importKey('raw',enc.encode(secret.SIDEOUT_COOKIE_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
const ticket=(payload:string)=>enc.encode('view-finals|'+payload+'|'+secret.SIDEOUT_TEAM_PASSWORD)
export async function grant(){
 const payload=Math.floor(Date.now()/1000+3600*hours)+'.'+crypto.randomUUID()
 return cookie(payload+'.'+hex(await crypto.subtle.sign('HMAC',await key(),ticket(payload))))
}
async function guest(req:Request){
 const value=req.headers.get('cookie')?.split(/;\s*/).find(t=>t.startsWith(cookieName+'='))?.slice(cookieName.length+1)
 if(!configured()||!value||!/^\d{10}\.[0-9a-f-]{36}\.[a-f0-9]{64}$/.test(value))return false
 const [expires,nonce,sig]=value.split('.')
 if(Number(expires)<=Date.now()/1000)return false
 return crypto.subtle.verify('HMAC',await key(),raw(sig),ticket(expires+'.'+nonce))
}
export async function checkPassword(value:string){
 if(!configured())return false
 const k=await key()
 const expect=await crypto.subtle.sign('HMAC',k,enc.encode('password|'+secret.SIDEOUT_TEAM_PASSWORD))
 return crypto.subtle.verify('HMAC',k,expect,enc.encode('password|'+value))
}
let ownerPrefix=''
async function club(){
 if(ownerPrefix)return ownerPrefix
 const bucket=env.BUCKET
 if(!bucket)return null
 // Only the original pre-existing, owner-private match library qualifies.
 const folders=await bucket.list({prefix:'clubs/',delimiter:'/',limit:2})
 if(folders.truncated||folders.delimitedPrefixes.length!==1)return null
 const prefix=folders.delimitedPrefixes[0]
 if(!/^clubs\/[^/]+\/$/.test(prefix)||!await bucket.head(prefix+'games/finals.json'))return null
 ownerPrefix=prefix
 return prefix
}
export async function access(req:Request){
 const viewer=await guest(req)
 const user=viewer?null:await getChatGPTUser()
 if(!viewer&&!user)return null
 const prefix=await club()
 if(!prefix||(!viewer&&prefix!=='clubs/'+encodeURIComponent(user!.userId)+'/'))return null
 return {prefix,owner:!viewer}
}
export function rosterLabels<T extends {id:string,players:{id:string,role:string}[]}>(game:T){
 if(game.id==='finals')for(const p of game.players)if(p.id==='M'&&p.role==='Outside / passer')p.role='Outside'
 return game
}
export async function finals(prefix:string){
 const obj=await env.BUCKET!.get(prefix+'games/finals.json')
 if(!obj)return null
 const g=rosterLabels(await obj.json<any>())
 if(g.id!=='finals'||g.status!=='saved'||!g.approved)return null
 const {id,version,title,date,status,approved,players,rallies,reels,duration}=g
 return {id,version,title,date,status,approved,players:players.map(({id,name,role}:{id:string,name:string,role:string})=>({id,name,role})),rallies,reels,duration}
}
export async function throttled(req:Request){
 const b=env.BUCKET!
 const ip=req.headers.get('cf-connecting-ip')||'shared'
 const now=Date.now(),slot=Math.floor(now/60000)
 const id=hex(await crypto.subtle.sign('HMAC',await key(),enc.encode('throttle|'+ip))).slice(0,24)
 const path='login-limit/'+id
 const last=await b.get(path)
 const rec=last?await last.json<{slot:number,n:number}>():null
 if(rec&&rec.slot===slot&&rec.n>=20)return true
 await b.put(path,JSON.stringify({slot,n:rec?.slot===slot?rec.n+1:1}))
 return false
}
