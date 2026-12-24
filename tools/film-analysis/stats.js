const $=s=>document.querySelector(s), {game,actions,times}=window.SEED
// Leave streams, drafts and games without aligned MP4 timing to the host player.
if(!game.approved||game.youtubeId||!times?.length||
   times.length!==game.rallies.filter(r=>r.w!=='R').length)return
const localMatchActive=()=>$('#games')?.value===game.id
const escape=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const names=Object.fromEntries(game.players.map(p=>[p.id,p.name]))
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const {sets:setData=[],spatial=[],spots:drills=[],instruction={},pairs={},uncertain={},defaults={}}=reviewData
const playerName=(no,id)=>(names[id]||'')+(id&&uncertain[no]===id?' ?':'')
const setterName=s=>names[s.setter]||'Setter'
const scores={}
const rallies=game.rallies.filter(r=>r.w!=='R').map((r,i)=>{
 const score=scores[r.s]??=[0,0],before=score.join('–')
 score[r.w==='W'?0:1]++
 return {...r,before,after:score.join('–'),no:i+1,lo:times[i][0],hi:times[i][2]}
})
const spots=drills.map(z=>({...z,r:rallies[z.no-1]}))
const setOptions=[...new Set(rallies.map(r=>r.s))].map(s=>[s,'Set '+s])
const events=rallies.flatMap(r=>r.events.map(([t,id,k],j)=>{
 const next=r.events[j+1]
 return {r,t,id,k,assist:k.startsWith('s')&&next?.[2]==='k'&&next[0]-t<=3.5}
}))
const filters=[
 ['k','att','att','assist','pass','set','d','b','a','err'],
 ['att','k','h','e','att','att'],
 ['pass','pass','p3','p2','p1','p0','positive','passWon'],
 ['set','set','s3','s2','s1','s0','assist'],
 ['serve','a','x','serve','serveWon','serve'],
 ['d','c','b'],['e','p0','x','s0','err']
]
const labels={att:'Swings',pass:'Passes',set:'Sets',err:'Errors',assist:'Assists',serve:'Serves',positive:'Positive passes',passWon:'Points won receiving',serveWon:'Points won serving',k:'Kills',e:'Attack errors',d:'Digs',b:'Point blocks',x:'Missed serves',a:'Aces',h:'Attacks returned',c:'Covers'}
const categories={att:['k','h','e'],pass:['p3','p2','p1','p0'],set:['s3','s2','s1','s0'],positive:['p3','p2'],err:['e','x','p0','s0'],serve:['a','v','x']}
function matches(e,type){
 if(type==='assist')return e.assist
 if(type==='passWon'||type==='serveWon')return e.r.w==='W'&&categories[type.slice(0,-3)].includes(e.k)
 return (categories[type]||[type]).includes(e.k)
}
const label=k=>/^[ps][0-3]$/.test(k)?(k[0]==='p'?'Pass ':'Set ')+k[1]+'/3':actions[k]
const playIcon='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>'
const bookmark='<svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 2h10v14l-5-3.5L4 16z" stroke-linejoin="round"/></svg>'
const storage='sideout.preview.'+game.id+'.'+game.date
let saved=new Set(),persistent=true
try{saved=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{persistent=false}
const savedRows=()=>rallies.filter(r=>saved.has(r.no)).map(r=>({r}))
function refreshSaved(){
 const b=$('#savedList')
 if(!b)return
 const n=savedRows().length
 b.innerHTML=bookmark+'Saved ('+n+')'
 b.disabled=!n
 b.title=n?'Review your saved rallies':'Open a play to save it for practice'
}
function review(title,list){startLab('clips',{title,list})}
function runs(rr){
 const groups=[]
 for(const r of rr){
  if(r.s!==groups.at(-1)?.[0].s||r.w!==groups.at(-1)?.[0].w)groups.push([])
  groups.at(-1).push(r)
 }
 const ranked=groups.sort((a,b)=>b.length-a.length||b[0].no-a[0].no)
 const shown=[]
 for(const s of [...new Set(rr.map(r=>r.s))]){
  const best=ranked.find(g=>g[0].s===s&&g[0].w==='W')
  if(best)shown.push(best)
 }
 const loss=ranked.find(g=>g[0].w==='L')
 if(loss)shown.push(loss)
 return shown.sort((a,b)=>a[0].no-b[0].no)
}
function enhance(){
 const sheet=$('#matchSheet'),table=$('#matchSheet table.hasFilm')
 if(!localMatchActive()||!sheet||!table||!$('#period')||table.dataset.preview)return
 table.dataset.preview='1'
 const period=+$('#period').value,mode=+$('#mode').value
 const rr=rallies.filter(r=>!period||r.s===period)
 const strip=document.createElement('section')
 strip.className='runs'
 strip.innerHTML='<div class="runsHead"><b>Scoring runs</b><button id="savedList"></button></div><div class="runList"></div>'
 $('.metrics').after(strip)
 for(const group of runs(rr)){
  const r=group[0],won=r.w==='W',b=document.createElement('button')
  const title='Set '+r.s+' · '+(won?'Won ':'Lost ')+group.length+' straight'
  b.innerHTML='<span class="runIcon '+r.w+'">'+playIcon+'</span><span><small>'+title.replace(' straight','<span class="straight"> straight</span>')+'</small><b>'+r.before+' → '+group.at(-1).after+'</b></span>'
  b.onclick=()=>review(title,group.map(r=>({r})))
  $('.runList').append(b)
 }
 refreshSaved()
 $('#savedList').onclick=()=>review('Saved for practice',savedRows())
 $('.controls h2').innerHTML='Players <small class="hint">Select a stat to watch the plays</small>'
 for(const row of table.querySelectorAll('tbody tr,tfoot tr')){
  const id=row.querySelector('[data-do^="player:"]')?.dataset.do.split(':')[1]
  const available=events.filter(e=>(!period||e.r.s===period)&&(!id||e.id===id))
  filters[mode].forEach((type,j)=>{
   const cell=row.cells[j+2]
   let list=available.filter(e=>matches(e,type))
   if(type==='b'&&!id)list=list.filter((e,i)=>list.findIndex(a=>a.r===e.r)===i)
   if(!list.length)return
   const title=(names[id]||'Team')+' · '+(labels[type]||label(type))
   const button=document.createElement('button')
   button.title='Watch '+list.length+' '+(list.length===1?'clip':'clips')+' · '+title
   button.className='statClip'
   button.textContent=cell.textContent
   button.setAttribute('aria-label',title+' · '+cell.textContent+' · Watch '+list.length+' clips')
   button.onclick=()=>review(title,list)
   cell.replaceChildren(button)
  })
 }
}
new MutationObserver(enhance).observe($('#app'),{childList:true,subtree:true})
enhance()
