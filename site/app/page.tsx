"use client"
import {useEffect,useState} from 'react'
import {upload} from '@vercel/blob/client'

async function sendVideo(url:string,file:Blob,onProgress?:(percent:number)=>void){
 const params=new URL(url,location.origin).searchParams
 const key='reels/'+params.get('id')+'/'+params.get('version')+'/'+params.get('player')+'.mp4'
 const result=await upload(key,file,{
  access:'private',contentType:'video/mp4',handleUploadUrl:'/api/upload',
  headers:{'X-Sideout':'1','Content-Type':'application/json'},
  multipart:file.size>8*1024*1024,
  onUploadProgress:e=>onProgress?.(Math.round(e.percentage))
 })
 if(result.pathname!==key)throw Error('Video could not be saved.')
}
export default function Home(){
 const [owner,changeRole]=useState(false)
 const [state,set]=useState('loading'),[error,warn]=useState('')
 useEffect(()=>{
  let alive=true
  async function init(){
   const r=await fetch('/api/room',{cache:'no-store'})
   if(!alive)return
   if(r.status===401){set('locked');return}
   if(!r.ok)throw Error()
   const seed=await r.json()
   if(!alive)return
   Object.assign(window,{SEED:seed,sendVideo})
   const script=document.createElement('script')
   script.src='/court.js?v=blob1'
   script.onerror=()=>set('failed')
   document.body.appendChild(script)
  }
  init().catch(()=>{if(alive)set('failed')})
  return ()=>{alive=false}
 },[])
 async function enter(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const password=new FormData(e.currentTarget).get('password')
  warn('');set('unlocking')
  try{
   const r=await fetch('/api/room',{method:'POST',headers:{'X-Sideout':'1','Content-Type':'application/json'},body:JSON.stringify({password,owner})})
   if(!r.ok)throw Error(((await r.json()) as {error?:string}).error||'Please try again.')
   location.reload()
  }catch(e){warn(e instanceof Error?e.message:'Could not connect.');set('locked')}
 }
 if(state==='loading')return <div id="app"><div className="loading">Opening Sideout…</div></div>
 return <main className="gate"><section>
  <div className="gateTop"><strong><img src="/favicon.svg" width="34" height="34" alt=""/>Sideout</strong><a className="buildLink" href="/build" target="_blank" rel="noopener">Build your own</a></div>
  {state==='failed'?<><h1>Unable to load Sideout</h1><button onClick={()=>location.reload()}>Try again</button></>:<>
  <h1>{owner?'Owner workspace':'Team film room'}</h1><p>{owner?'Sign in to review games and manage team film.':'Enter the team password to see match stats, full games and player reels.'}</p>
  <form key={String(owner)} onSubmit={enter}>
   <label htmlFor="password">{owner?'Owner':'Team'} password</label>
   <input id="password" name="password" autoComplete="current-password" type="password" maxLength={128} required autoCapitalize="none" spellCheck={false}/>
   {error&&<p role="alert">{error}</p>}
   <button type="submit" className="dark" disabled={state==='unlocking'}>{state==='unlocking'?'Checking…':owner?'Open workspace':'View team film'}</button>
  </form>
  <button className="ownerLink" disabled={state==='unlocking'} onClick={()=>{warn('');changeRole(!owner)}}>{owner?'Team sign-in':'Owner sign-in'}</button></>}
 </section></main>
}
