"use client"
import {useEffect,useState} from 'react'
export default function Home(){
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
   Object.assign(window,{SEED:seed})
   const script=document.createElement('script')
   script.src='/court.js?v=team2'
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
   const r=await fetch('/api/room',{method:'POST',headers:{'X-Sideout':'1','Content-Type':'application/json'},body:JSON.stringify({password})})
   if(!r.ok)throw Error(((await r.json()) as {error?:string}).error||'Please try again.')
   location.reload()
  }catch(e){warn(e instanceof Error?e.message:'Could not connect.');set('locked')}
 }
 if(state==='loading')return <div id="app"><div className="loading">Opening Sideout…</div></div>
 return <main className="gate"><section>
  <div className="gateTop"><strong><img src="/favicon.svg" width="34" height="34" alt=""/>Sideout</strong><a className="buildLink" href="/build" target="_blank" rel="noopener">Build your own</a></div>
  {state==='failed'?<><h1>Unable to load Sideout</h1><button onClick={()=>location.reload()}>Try again</button></>:<>
  <h1>Team film room</h1><p>Enter the team password to see match stats, full games and player reels.</p>
  <form onSubmit={enter}>
   <label htmlFor="password">Team password</label>
   <input id="password" name="password" autoComplete="current-password" type="password" maxLength={128} required autoCapitalize="none" spellCheck={false}/>
   {error&&<p role="alert">{error}</p>}
   <button type="submit" className="dark" disabled={state==='unlocking'}>{state==='unlocking'?'Checking…':'View team film'}</button>
  </form>
  <a className="ownerLink" href="/signin-with-chatgpt?return_to=%2F" target="_top">Owner sign-in</a></>}
 </section></main>
}
