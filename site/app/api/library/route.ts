import {get,head,list,put} from '@vercel/blob'
import {access,readGame,forTeam,reply,validPost,gameId,playerId,versionId,mediaKey} from '../../room-access'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const role=access(req)
 if(!role)return reply({error:'Sign in to view the library.'},401)
 const q=new URL(req.url).searchParams,id=q.get('id'),player=q.get('player'),version=q.get('version')
 if(!id){
  if(role==='team'){
   const g=await readGame('finals')
   return g?reply([forTeam(g)]):reply({error:'Match unavailable'},404)
  }
  const games=[]
  let cursor:string|undefined
  do{
   const page=await list({prefix:'games/',cursor,limit:20})
   const rows=await Promise.all(page.blobs.map(b=>readGame(b.pathname.slice(6,-5))))
   for(const g of rows)if(g)games.push(g)
   cursor=page.hasMore?page.cursor:undefined
  }while(cursor)
  return reply(games)
 }
 if(!gameId.test(id)||!player||!playerId.test(player)||!version||!versionId.test(version))return reply({error:'Invalid video'},400)
 if(role==='team'){
  if(id!=='finals')return reply({error:'Unknown match'},404)
  const g=await readGame(id)
  if(!g||!(player==='full'?version==='annotated1':g.reels.includes(player)&&version===g.version))return reply({error:'Film unavailable'},404)
 }
 const key=mediaKey(id,version,player)
 if(player==='full'&&q.has('info')){
  try{return reply({bytes:(await head(key)).size})}catch{return reply({bytes:0})}
 }
 const range=req.headers.get('range')
 if(range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range))return new Response(null,{status:416})
 let video
 try{
  video=await get(key,{access:'private',headers:range?{Range:range}:undefined,abortSignal:req.signal})
 }catch(e){
  if(e instanceof Error && e.message.includes('416'))return new Response(null,{status:416})
  throw e
 }
 if(!video?.stream)return reply({error:'Video unavailable'},404)
 const headers=new Headers({'Content-Type':'video/mp4','Cache-Control':'private, no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Vary':'Cookie, Range'})
 for(const name of ['content-range','content-length','etag']){
  const value=video.headers.get(name)
  if(value)headers.set(name,value)
 }
 return new Response(video.stream,{status:headers.has('content-range')?206:200,headers})
}
export async function POST(req:Request){
 const role=access(req)
 if(role!=='owner'||!validPost(req))return reply({error:'Owner access required'},role?403:401)
 const q=new URL(req.url).searchParams,id=q.get('id')
 if(!id||!gameId.test(id)||q.has('player')||Number(req.headers.get('content-length'))>3000000)return reply({error:'Invalid game'},400)
 const g=await req.json().catch(()=>null)
 if(g?.id!==id||g.status!=='saved'||!g.approved||!versionId.test(g.version)||!Array.isArray(g.players)||!Array.isArray(g.rallies)||!Array.isArray(g.reels)||!g.players.every((p:any)=>playerId.test(p.id))||!g.reels.every((p:string)=>playerId.test(p)))return reply({error:'Only reviewed games can be saved.'},400)
 if(id==='finals')g.times=(await readGame('finals'))?.times||[]
 await put('games/'+id+'.json',JSON.stringify(g),{access:'private',contentType:'application/json',allowOverwrite:true,addRandomSuffix:false})
 return reply({ok:true})
}
