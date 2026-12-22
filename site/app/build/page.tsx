"use client"
import { useRef, useState } from 'react'

const sports = {
 Basketball: {
  stats:'Show points, FG and 3PT makes/attempts, FT makes/attempts, offensive and defensive rebounds, assists, steals, blocks, turnovers and fouls. Use minutes and plus/minus only with reliable substitution logs. Reconcile points with 2 × two-point makes + 3 × three-point makes + free throws made.',
  time:'quarter or half, overtime, game clock when visible, possession, shot value and result',
  example:'a made three with an assist, a missed shot and a rebound',
  idea:'Add a shot chart by quarter. Let me tap a miss to see the possession.'
 },
 Volleyball: {
  stats:'Show kills, attack errors and attempts, assists, pass and set grades from 0 to 3, digs, blocks, aces and service errors. Calculate hitting efficiency as (kills − attack errors) ÷ attempts. Avoid double-counting shared blocks in the team total.',
  time:'set, rally, serving team, contact, quality grade and point winner',
  example:'a pass, set and kill in one rally, plus a service error',
  idea:'Compare our side-out rate after each pass grade and link to the rallies.'
 },
 Other: {
  stats:'Suggest a small set of position-specific statistics for my sport, explain how to record them and confirm the scoring rules with me.',
  time:'period, phase of play, action and outcome using the rules of my sport',
  example:'a scoring play and an unsuccessful attempt',
  idea:'Name the sport and describe a play or a coaching question you want to review.'
 }
}
type Sport=keyof typeof sports
const features=[
 ['Game stats','A scoreboard, player table and team totals'],
 ['Season tracking','Combine games and follow each player over time'],
 ['Game video','A running score and clickable play timeline'],
 ['Player reels','Short highlights and every tagged play'],
 ['Coaching tips','Compare two plays and suggest a drill'],
 ['Team sharing','Private viewing with separate editing access']
]
function makePrompt(sport:Sport, update:boolean, checked:boolean[], note:string){
 const s=sports[sport], name=sport==='Other'?'my sport':sport.toLowerCase()
 const [stats,season,film,reels,tips,share]=checked
 const tasks=[
  stats&&('Build a game dashboard with scores by period, four useful team metrics, a player table with positions, and team totals. '+s.stats+' Show a dash when a rate has no attempts. Offer CSV and print under one Export button.'),
  season&&'Keep a stable roster across games. Switch between Game and Season without reloading the header. Include only reviewed games, pool makes and attempts before computing rates, and recalculate after edits.',
  film&&'Let me import a recording, review a draft event log and correct tags. Show the running score and player actions in sync with the video. Update points after the outcome. Filter by player, period and action, jump just before a play and skip breaks. Put Full game video in the Team row.',
  reels&&'Clicking a player name should open their stats and video. Put Highlights and All plays together in a compact Video column. Include errors and the entire sequence in All plays, with no duplicate clips for multiple touches in one sequence. Keep the short reel selective. Offer shareable MP4s with player stats and score overlays where supported.',
  tips&&'For each player, compare a strong play with a similar missed opportunity. Cite the evidence and timestamps if available, give one actionable cue and one practice drill. Flag uncertainty instead of guessing.',
  share&&'Separate owner editing from read-only viewing. Ask who may see which games and downloads. Protect data and media on the server, including direct video requests. Keep secrets out of client code. Explain storage, costs and offline limits. Ask before uploading private footage, inviting anyone or publishing.'
 ].filter(Boolean)
 return [
  update?'Help me change my existing '+name+' team app. Keep its working features, data, permissions and design intact. Only change what I ask for.':'Build a working, mobile-friendly '+name+' stats app for my team. I want to shape it with you, even if I do not know how to code.',
  note.trim()?'My priorities\n'+note.trim():'',
  'Start with questions, then wait for my answers\n'+(update?
   'Ask where the existing project is, what should change, how it should work for each user and what must stay the same. If I have not described a change, ask me to pick one. Review the project I provide before editing it.':
   'Ask up to four short questions at a time. Ask which sport and format we play if unclear, who will use the app, what a coach most wants to learn and what I want to add, remove or customize. Offer concrete choices and a recommended default. Ask about my roster, data source (manual entry, box score, spreadsheet or video), preferred name, colors, devices and hosting only as needed.')+
   ' Skip questions I already answered. For a special feature, ask for one example of the input and the result I expect. Summarize the first version in plain language and let me adjust it before you build.',
  update?'Fit these changes into the current interface. Ask before replacing any existing workflow.':'Design direction\nUse an off-white background, a dark green score or metrics strip, generous spacing and clear numbers. Keep one stable header with a clickable team logo for Home. Build around a clean sortable table with a sticky player column on phones. Keep actions next to the stats they explain. Avoid a separate row of player buttons. Use my branding if specified.',
  tasks.length?'Features to discuss and tailor\n'+tasks.map(t=>'• '+t).join('\n'):'Help me define the smallest useful feature set.',
  film||reels?'Use a single editable event log to drive playback and any related stats. Record player, video timestamp, '+s.time+'. Ask what video analysis tools are available. Review a short sample first, mark uncertain plays for correction and allow manual tags if automation is unavailable. Never invent a contact, identity or stat.':'',
  'Build and verify\nOnce we agree, implement the first usable version. Use clearly labeled fictional examples until I supply my own data. Test '+s.example+' and a corrected entry where relevant. Check phone and desktop layouts and verify the selected features end to end. Explain what works, what still needs setup and how I can change it. Ask which feature I want to refine next.'
 ].filter(Boolean).join('\n\n')
}

export default function Build(){
 const [sport,pick]=useState<Sport>('Basketball')
 const [update,mode]=useState(false)
 const [checked,toggle]=useState(features.map(()=>true))
 const [note,write]=useState('')
 const [status,tell]=useState('')
 const preview=useRef<HTMLTextAreaElement>(null)
 const prompt=makePrompt(sport,update,checked,note)
 async function copy(){
  try{await navigator.clipboard.writeText(prompt);tell('Copied. Paste it into a new chat.')}
  catch{preview.current?.focus();preview.current?.select();tell('The prompt is selected. Use Copy on your device.')}
 }
 return <div className="builder">
  <header><nav><a className="brand" href="/"><img src="/favicon.svg" alt="" width="34" height="34"/>Sideout</a><a href="/">Back to Sideout</a></nav></header>
  <main>
   <h1>Build your own team app</h1>
   <p>Choose what you want, then paste the prompt into a new ChatGPT or Codex chat. It will ask about your team before building.</p>
   <div className="buildGrid">
    <section aria-label="Customize your app" onChange={()=>tell('')}>
     <div className="buildSelect">
      <label>Sport<select value={sport} onChange={e=>pick(e.target.value as Sport)}>{Object.keys(sports).map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Goal<select value={update?'edit':'new'} onChange={e=>{const edit=e.target.value==='edit';mode(edit);toggle(features.map(()=>!edit))}}><option value="new">Build a new app</option><option value="edit">Change an existing app</option></select></label>
     </div>
     <fieldset><legend>{update?'Which parts should change?':'What should it include?'}</legend>
     {features.map(([name,desc],i)=><label className="choice" key={name}>
      <input type="checkbox" checked={checked[i]} onChange={()=>toggle(checked.map((v,k)=>k===i?!v:v))}/>
      <span>{name}<small>{desc}</small></span>
     </label>)}</fieldset>
     <label>{update?'What would you like to change?':'Any special requests?'}<textarea rows={3} maxLength={2000} placeholder={sports[sport].idea} value={note} onChange={e=>write(e.target.value)}/></label>
    </section>
    <section className="buildPreview">
     <div className="split"><h2><label htmlFor="prompt">Your prompt</label></h2><button type="button" className="dark" onClick={copy}>Copy prompt</button></div>
     <div role="status">{status}</div>
     <textarea id="prompt" readOnly ref={preview} value={prompt} spellCheck={false}/>
     <p>After you paste it, answer the questions in your own words. You can ask for changes at any time.</p>
     <small>Only your choices and requests go into the prompt. No Sideout team data is included.</small>
    </section>
   </div>
  </main>
 </div>
}
