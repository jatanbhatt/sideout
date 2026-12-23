import {access,checkPassword,configured,cookie,readGame,forTeam,grant,reply,throttled,validPost} from '../../room-access'
import labels from './labels.json'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const role=access(req)
 if(!role)return reply({locked:true},401)
 const g=await readGame('finals')
 if(!g)return reply({error:'Match unavailable'},503)
 const {times,...game}=g
 return reply({actions:labels.actions,times:times||[],game:role==='owner'?game:forTeam(game),owner:role==='owner'})
}
export async function POST(req:Request){
 if(!validPost(req))return reply({error:'Invalid request'},403)
 if(!req.body||Number(req.headers.get('Content-Length'))>1024)return reply({error:'Invalid form'},400)
 const data=await req.json().catch(()=>null)
 if(data?.op==='leave')return reply({ok:true},200,cookie(''))
 if(!configured())return reply({error:'Sign-in is temporarily unavailable.'},503)
 if(data?.op==='preview'&&access(req)==='owner')return reply({ok:true},200,grant('team'))
 if(typeof data?.password!=='string'||data.password.length>128)return reply({error:'Enter your password.'},400)
 if(throttled(req))return reply({error:'Too many tries. Wait a minute and try again.'},429)
 const role=checkPassword(data.password.trim())
 if(!role||role!==(data.owner?'owner':'team'))return reply({error:'That password did not match.'},401)
 return reply({ok:true},200,grant(role))
}
