import {handleUpload} from '@vercel/blob/client'
import {access,reply,validPost} from '../../room-access'
export async function POST(req:Request){
 if(access(req)!=='owner'||!validPost(req))return reply({error:'Owner access required'},403)
 try{
  const body=await req.json()
  if(body?.type!=='blob.generate-client-token')return reply({error:'Invalid upload'},400)
  const token=await handleUpload({body,request:req,onBeforeGenerateToken:async path=>{
   if(!/^reels\/(?:finals|[a-f0-9]{16})\/[a-z0-9]{1,12}\/[A-Za-z0-9_-]{1,24}\.mp4$/.test(path))throw Error('Invalid file')
   return {allowedContentTypes:['video/mp4'],addRandomSuffix:false,allowOverwrite:true,maximumSizeInBytes:path.endsWith('/full.mp4')?1000000000:67108864,validUntil:Date.now()+3600000}
  }})
  return reply(token)
 }catch{return reply({error:'Could not authorize video upload'},400)}
}
