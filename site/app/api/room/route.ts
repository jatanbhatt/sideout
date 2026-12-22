import {env} from 'cloudflare:workers'
import {access,checkPassword,configured,cookie,finals,grant,reply,throttled} from '../../room-access'
import labels from './labels.json'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const ctx=await access(req)
 if(!ctx)return reply({locked:true},401)
 const game=await finals(ctx.prefix)
 if(!game)return reply({error:'Match unavailable'},503)
 return reply({...labels,game,owner:ctx.owner})
}
export async function POST(req:Request){
 if(req.headers.get('X-Sideout')!=='1'||req.headers.get('Sec-Fetch-Site')==='cross-site'||req.headers.get('Content-Type')!=='application/json')return reply({error:'Invalid request'},403)
 if(!req.body||Number(req.headers.get('Content-Length'))>1024)return reply({error:'Invalid form'},400)
 const data=await req.json().catch(()=>null) as {op?:string,password?:string}|null
 if(data?.op==='leave')return reply({ok:true},200,cookie(''))
 if(!configured()||!env.BUCKET)return reply({error:'Team sign-in is temporarily unavailable.'},503)
 if(data?.op==='preview'&&(await access(req))?.owner)return reply({ok:true},200,await grant())
 if(typeof data?.password!=='string'||data.password.length>128)return reply({error:'Enter the team password.'},400)
 if(await throttled(req))return reply({error:'Too many tries. Wait one minute and try again.'},429)
 if(!await checkPassword(data.password.trim()))return reply({error:'That team password did not match.'},401)
 return reply({ok:true},200,await grant())
}
