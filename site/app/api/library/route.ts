import {env} from 'cloudflare:workers';
import {access,finals,rosterLabels} from '../../room-access';
export const dynamic='force-dynamic';
const respond=(obj:unknown,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'private,no-store'}});
async function library(req:Request){
 const user=await access(req)
 if(!user)return respond({error:'Sign in to save your games.'},401)
 const bucket=env.BUCKET;
 if(!bucket)return respond({error:'Storage unavailable'},503)
 const prefix=user.prefix
 const q=new URL(req.url).searchParams, id=q.get('id'),p=q.get('player'),rev=q.get('version')
 if(!user.owner){
  if(req.method!=='GET')return respond({error:'Read-only team access'},403)
  const g=await finals(prefix)
  if(!g)return respond({error:'Match unavailable'},404)
  if(!id)return respond([g])
  if(id!=='finals'||!p||!(p==='full'?rev==='annotated1':g.reels.includes(p)&&rev===g.version))return respond({error:'Film unavailable'},404)
 }
 if(!id&&req.method==='GET'){
  let cursor:string|undefined;const games:unknown[]=[]
  do{
   const page=await bucket.list({prefix:prefix+'games/',cursor,limit:30})
   for(const o of page.objects){const obj=await bucket.get(o.key);if(obj)games.push(rosterLabels(await obj.json<any>()))}
   cursor=page.truncated?page.cursor:undefined
  }while(cursor)
  return respond(games)
 }
 if(!id||!/^([a-f0-9]{16}|finals)$/.test(id))return respond({error:'Invalid game'},400)
 if(p&&(!/^[a-zA-Z0-9_-]{1,24}$/.test(p)||!rev||!/^[a-z0-9]{1,12}$/.test(rev)))return respond({error:'Invalid reel'},400)
 const key=prefix+(p?'reels/'+id+'/'+rev+'/'+p+'.mp4':'games/'+id+'.json')
 if(p==='full'&&req.method==='GET'&&q.has('info')){
  const o=await bucket.head(key)
  return respond({bytes:o?.size||0})
 }
 if(req.method==='POST'){
  if(req.headers.get('X-Sideout')!=='1'||req.headers.get('Sec-Fetch-Site')==='cross-site')return respond({error:'Missing request header'},403)
  const size=Number(req.headers.get('Content-Length'))
  if(!req.body||size>(p?64:3)*1024*1024)return respond({error:'File too large'},413)
  if(p==='full'){
   const op=q.get('op'),token=q.get('upload')
   if(op==='start'){
    const up=await bucket.createMultipartUpload(key,{httpMetadata:{contentType:'video/mp4'}})
    return respond({upload:up.uploadId})
   }
   if(!token||token.length>2048)return respond({error:'Missing upload ID'},400)
   const up=bucket.resumeMultipartUpload(key,token)
   if(op==='part'){
    const n=Number(q.get('n'))
    if(!Number.isInteger(n)||n<1||n>256||req.headers.get('Content-Type')!=='video/mp4')return respond({error:'Invalid film part'},400)
    return respond(await up.uploadPart(n,req.body))
   }
   if(op==='finish'&&size<65536){
    const parts=await req.json() as R2UploadedPart[]
    if(!Array.isArray(parts)||parts.length>256||!parts.every((x,i)=>x.partNumber===i+1&&typeof x.etag==='string'))return respond({error:'Invalid parts'},400)
    const o=await up.complete(parts)
    return respond({bytes:o.size})
   }
   if(op==='cancel'){await up.abort();return respond({ok:true})}
   return respond({error:'Invalid operation'},400)
  }
  if(p){
   if(req.headers.get('Content-Type')!=='video/mp4')return respond({error:'Expected an MP4'},400)
   await bucket.put(key,req.body,{httpMetadata:{contentType:'video/mp4'}})
  }else{
   const g=await req.json() as any
   if(g?.id!==id||g.status!=='saved'||!g.approved||!Array.isArray(g.players)||!Array.isArray(g.rallies)||!Array.isArray(g.reels))return respond({error:'Only reviewed games can be saved'},400)
   await bucket.put(key,JSON.stringify(g),{httpMetadata:{contentType:'application/json'}})
  }
  return respond({ok:true})
 }
 if(!p)return respond({error:'Missing reel'},400)
 const o=await bucket.get(key,{range:req.headers})
 if(!o)return respond({error:'Reel not synced'},404)
 const h=new Headers({'Content-Type':'video/mp4','Cache-Control':'private, no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'})
 const r=o.range
 if(r&&'offset' in r&&r.offset!==undefined&&r.length!==undefined){
 h.set('Content-Range','bytes '+r.offset+'-'+(r.offset+r.length-1)+'/'+o.size);h.set('Content-Length',String(r.length))
 return new Response(o.body,{status:206,headers:h})}
 h.set('Content-Length',String(o.size))
 return new Response(o.body,{headers:h})
}
export const GET=library
export const POST=library
