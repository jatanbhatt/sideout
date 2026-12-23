(()=>{
'use strict'
const $=id=>document.getElementById(id),app=$('app'),seed=window.SEED.game,actions=window.SEED.actions,MAC='http://127.0.0.1:18764',onMac=location.origin===MAC
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),button=(s,a,c='')=>'<button class="'+c+'" data-do="'+E(a)+'">'+E(s)+'</button>',opt=(v,k,sel)=>'<option value="'+E(v)+'" '+(v==sel?'selected':'')+'>'+E(k)+'</option>'
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),pc=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—',display=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
let local=[],cloud=[],online=false,model=false,selected='finals',season=false,period=0,mode=0,editing=null,person='',busy=false,status='',notice='',retry=false,auto=new Set(),editingAt=0
const guest=!onMac&&window.SEED.owner===false
const busyGame=g=>['scan','render','queued'].includes(g.status)
const unique=(ar,k='id')=>[...new Map(ar.map(x=>[x[k],x])).values()]
const games=()=>unique([seed,...cloud,...local,...streams]).sort((a,b)=>b.date.localeCompare(a.date)),cur=()=>games().find(x=>x.id===selected)||seed
const approved=()=>unique([seed,...cloud,...streams.filter(g=>g.approved),...local.filter(g=>g.approved&&g.status==='saved')]).sort((a,b)=>b.date.localeCompare(a.date))
const synced=g=>cloud.some(z=>z.id===g.id&&(z.version===g.version||z.remoteSource===g.version))
const here=g=>online&&(g.id==='finals'||local.some(l=>l.id===g.id))
const options=(data,sel)=>Object.entries(data).map(([id,s])=>opt(id,s,sel)).join('')
const url=(g,p)=>'/api/library?id='+g.id+'&player='+p+'&version='+g.version
const reel=(g,p)=>guest?url(g,p):synced(g)?url(cloud.find(z=>z.id===g.id),p):MAC+'/media/'+g.id+'/'+p+'?v='+g.version
const list=(gs)=>unique(gs.flatMap(g=>g.players))
function stats(rallies,p){
 let n={},assists=0,sw=0,short=0
 for(const r of rallies){
  let block=false
  r.events.forEach(([t,id,k],i)=>{
   if(p&&p!==id)return
   if(k==='b'&&block)return
   if(k==='b')block=true
   n[k]=(n[k]||0)+1
   if(k[0]==='s'&&r.events[i+1]?.[2]==='k'&&r.events[i+1][0]-t<=3.5)assists++
   if(['v','x','a'].includes(k)&&r.w==='W')sw++
   if(k[0]==='p'&&r.w==='W')short++
  })
 }
 const v=k=>n[k]||0,grade=k=>{let b=[3,2,1,0].map(x=>v(k+x)),total=b.reduce((x,y)=>x+y,0);return {b,total,avg:total?((b[0]*3+b[1]*2+b[2])/total).toFixed(2):'—',positive:b[0]+b[1]}}
 const pass=grade('p'),set=grade('s'),att=v('k')+v('h')+v('e'),serv=v('v')+v('x')+v('a'),hit=att?((v('k')-v('e'))/att).toFixed(3).replace(/^(-?)0\./,'$1.'):'—',err=v('e')+v('x')+v('p0')+v('s0')
 return {v,pass,set,att,serv,hit,err,assists,sw,short}
}
const groups=['Overview','Attack','Passing','Setting','Serve','Defense','Errors']
const cols=[['Kills','Swings','Hit %','Assists','Pass / 3','Set / 3','Digs','Blocks','Aces','Errors'],['Swings','Kills','In play','Errors','Hit %','Kill rate'],['Passes','Avg / 3','Perfect','Playable','Limited','Errors','Positive','Points won'],['Sets','Avg / 3','In rhythm','Adjusted','Recovery','Faults','Assists'],['Serves','Aces','Misses','In %','Points won','Win rate'],['Digs','Covers','Point blocks'],['Attack','Receive','Serve','Setting','Total']]
function row(q,i){
 let {v,pass:p,set:s,att,serv,hit,err,assists,sw,short}=q
 return [[v('k'),att,hit,assists,p.avg,s.avg,v('d'),v('b'),v('a'),err],[att,v('k'),v('h'),v('e'),hit,pc(v('k'),att)],[p.total,p.avg,...p.b,pc(p.positive,p.total),short],[s.total,s.avg,...s.b,assists],[serv,v('a'),v('x'),pc(serv-v('x'),serv),sw,pc(sw,serv)],[v('d'),v('c'),v('b')],[v('e'),v('p0'),v('x'),v('s0'),err]][i]
}
function filmLinks(g,p){
 const link=(label,action)=>'<button class="filmLink" data-do="'+E(action)+'" aria-label="'+E(label+' · '+(p?p.name:g.title))+'">'+label+'</button>'
 const links=[]
 if(!p&&g.approved)links.push(link('Full game video','watch:'+g.id))
 if(p&&g.reels.includes(p.id))links.push(link('Highlights','play:'+g.id+':'+p.id))
 if(p&&g.approved&&g.rallies.some(r=>r.w!=='R'&&r.events.some(e=>e[1]===p.id)))links.push(link('All plays','watch:'+g.id+':'+p.id))
 return links.length?'<span class="filmLinks">'+links.join('<span aria-hidden="true">·</span>')+'</span>':'—'
}
function table(head,lines,total){
 const tr=r=>'<tr><th scope="row">'+r[0]+'</th>'+r.slice(1).map(v=>'<td'+(v==='—'?' class="muted"':'')+'>'+v+'</td>').join('')+'</tr>'
 return '<div class="scroll"><table'+(head[1]==='Video'?' class="hasFilm"':'')+'><thead><tr>'+head.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+lines.map(tr).join('')+'</tbody>'+(total?'<tfoot>'+tr(total)+'</tfoot>':'')+'</table></div>'
}
function data(){
 const gs=season?approved():[cur()],rr=gs.flatMap(g=>g.rallies).filter(r=>r.w!=='R'&&(!period||period===r.s))
 return {gs,rr,ps:list(gs),q:stats(rr)}
}
function scores(g){
 const sets=[...new Set(g.rallies.filter(r=>r.w!=='R').map(r=>r.s))].sort((a,b)=>a-b)
 return sets.map(n=>{let r=g.rallies.filter(x=>x.s===n);return [n,r.filter(x=>x.w==='W').length,r.filter(x=>x.w==='L').length]})
}
const score=g=>scores(g).map(x=>x[1]+'–'+x[2]).join('   ·   ')
const tag=(v,t)=>'<div class="number"><span>'+v+'</span><b>'+t+'</b></div>'
const brand=(action='home')=>'<button class="brand" type="button" data-do="'+E(action)+'" aria-label="Sideout home" title="Match overview"><svg width="34" height="34" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#103a32"/><g fill="none" stroke-width="2.3" stroke="#c6ff62"><circle cx="18" cy="18" r="12"/><path d="M18 18Q15 11 20 6 M18 18Q26 17 29 23 M18 18 Q14 25 7 23 M8 12Q9 17 12 20 M23 8Q21 10 21 13 M16 29 Q22 27 24 24"/></g></svg><span>Sideout</span></button>'
const guideLink='<a class="buildLink" href="'+(onMac?'https://sideout.jadekid512.chatgpt.site':'')+'/build" target="_blank" rel="noopener">Build your own</a>'
function renderStats(body){
 const main=app.querySelector?.('#matchSheet')
 if(main)main.innerHTML=body
 else app.innerHTML='<header><nav>'+brand()+'<div class="pages">'+button('Match','match')+button('Season','season')+'</div><div class="navActions">'+guideLink+(guest?button('Leave team view','leave'):button('+ Add game','add','primary'))+'</div></nav></header><main id="matchSheet">'+body+'</main><dialog id="modal"></dialog>'
 for(const tab of app.querySelectorAll?.('nav .pages button')||[]){
  const active=tab.dataset.do===(season?'season':'match')
  tab.classList.toggle('active',active)
  tab.setAttribute('aria-pressed',String(active))
 }
}
function paint(){
 if(editing)return
 const {gs,rr,ps,q}=data(),g=cur(),sets=scores(g),draft=!season&&!g.approved
 const phase=who=>{let a=rr.filter(r=>r.serve===who&&r.w!=='?'),wins=a.filter(r=>r.w==='W').length;return [pc(wins,a.length),wins+' of '+a.length+' points']}
 const metric=(name,big,hint)=>'<div><span>'+name+'</span><b>'+big+'</b><small>'+hint+'</small></div>'
 const tools=season?'':sets.map(x=>opt(x[0],'Set '+x[0],period)).join('')
 const setwin=gs.flatMap(scores).filter(x=>x[1]>x[2]).length
 const nsets=gs.flatMap(scores).length
 const strip=season?tag('Matches',gs.length)+tag('Sets won',setwin+' / '+nsets):sets.map(x=>tag('Set '+x[0],x[1]+'–'+x[2])).join('')
 const saved=season||synced(g)
 const actionsUI=guest||season?'':((g.youtubeId||here(g)&&g.id!=='finals'&&!busyGame(g)&&g.duration)?button('Review film','review'):'')+(!saved&&g.status==='saved'&&!onMac?button(g.youtubeId?'Sync stats':'Sync reels','sync'):'')
 const banner=local.filter(busyGame).map(x=>'<p class="banner">'+E(x.title)+' · '+E(x.message)+(x.status==='scan'?button('Stop and review','stop:'+x.id):'')+'</p>').join('')
 renderStats(
 '<div id="alerts" role="status">'+(notice?'<p class="banner">'+E(notice)+button('Dismiss','dismiss')+'</p>':'')+banner+'</div>'+
 '<section class="split intro"><div><div class="eyebrow">'+(season?'Reviewed matches':(draft?'Draft · ':'')+E(display(g.date)))+'</div><h1>'+(season?'Season stats':E(g.title))+'</h1></div><div class="scores">'+strip+'</div></section>'+
 (draft?'<p class="warning">'+(g.youtubeId?'YouTube draft · Saved in this browser. Review contacts before approving.':g.status==='error'?E(g.message)+button('Retry','retry')+button('Review available tags','manual'):busyGame(g)?E(g.message||'Analysis in progress')+' · Excluded from season totals.':'Unverified suggestions. Check identities, contacts and scores before saving. '+button('Review tags','review','dark'))+'</p>':'')+
 '<div class="metrics">'+metric('Hitting efficiency',q.hit,q.v('k')+' kills on '+q.att+' swings')+metric('Positive passes',pc(q.pass.positive,q.pass.total),q.pass.positive+' of '+q.pass.total+' graded 2 or 3')+metric('Side-out',...phase('them'))+metric('Won on serve',...phase('us'))+'</div>'+
 '<div class="split controls"><h2>Players</h2><div class="tools">'+(!season?'<select id="games" aria-label="Game">'+games().map(v=>opt(v.id,(v.approved?'':'Draft · ')+display(v.date)+' · '+v.title,selected)).join('')+'</select><select aria-label="Set" id="period">'+opt(0,'Full match',period)+tools+'</select>':'')+'<select id="mode" aria-label="Skill">'+groups.map((v,i)=>opt(i,v,mode)).join('')+'</select></div></div>'+
 table(['Player',season?'Matches':'Video',...cols[mode]],ps.map(p=>[button(p.name,'player:'+p.id,'name')+'<small>'+E(p.role)+'</small>',season?gs.filter(x=>x.players.some(y=>y.id===p.id)).length:filmLinks(g,p),...row(stats(rr,p.id),mode)]),['Team',season?gs.length:filmLinks(g),...row(q,mode)])+
 '<div class="split under"><small>Select a name for player stats and video. '+(season?'Rates use pooled attempts.':'Team blocks count once per point.')+'</small><div class="tools">'+actionsUI+(!guest&&!season&&streams.includes(g)?button('Remove browser copy','forget'):'')+button('Export','export')+'</div></div>'+
 (person?profile(ps.find(x=>x.id===person),rr):'')+
 (season?'<h2>Match history</h2>'+table(['Match','Date','Set scores','Kills','Hit %','Aces','Digs'],gs.map(x=>{const n=stats(x.rallies.filter(r=>r.w!=='R'));return [button(x.title,'open:'+x.id,'name'),E(display(x.date)),score(x),n.v('k'),n.hit,n.v('a'),n.v('d')]})):'')+
 '<details><summary>Pass quality and rally results</summary>'+table(['Grade','Passes','In-rhythm sets','First kills','Won','Win rate'],['3 · On target','2 · Playable','1 · Limited','0 · Error'].map((a,i)=>{let r=rr.filter(z=>z.events[0]?.[2]==='p'+(3-i)),w=r.filter(z=>z.w==='W').length;return [a,r.length,r.filter(z=>z.events[1]?.[2]==='s3').length,r.filter(z=>z.events[z.events[1]?.[2]?.startsWith('s')?2:1]?.[2]==='k').length,w,pc(w,r.filter(z=>z.w!=='?').length)]}))+'</details>'+
 '<details><summary>Scoring guide</summary><p>Hitting efficiency is kills minus attack errors divided by swings. A dash means no attempts. Pass and set quality use 0–3 grades. Positive passes are grades 2 and 3. Assists require a set immediately followed by a kill within 3.5 seconds.</p><p>Side-out counts points won when receiving. Unknown outcomes or serving sides are excluded from phase rates. Shared blocks count once per team point. Errors include serve, reception, attack and set faults. Stats reflect tagged contacts only.</p></details>'+
 (guest?'<footer><small>Team view · Read only</small>'+button('Leave team view','leave')+'</footer>':'<footer><small>'+E(status)+(onMac?' · Local copy':' · Owner workspace')+'</small><div class="tools">'+(onMac?'':button('Team view','preview'))+button('Mac connection','connect')+(onMac?'':button('Import game','import'))+'</div></footer>'))
 if($('games'))$('games').onchange=e=>openGame(e.target.value)
 if($('period'))$('period').onchange=e=>{period=+e.target.value;paint()}
 $('mode').onchange=e=>{mode=+e.target.value;paint()}
}
function profile(p,rr){
 if(!p)return ''
 const gs=(season?approved():unique([cur(),...approved()])).filter(g=>g.players.some(x=>x.id===p.id))
 const line=g=>{
  const q=stats(g.rallies.filter(r=>r.w!=='R'),p.id)
  return ['<span class="gameName">'+E(g.title)+'</span><small>'+E(display(g.date))+'</small>',filmLinks(g,p),q.v('k'),q.hit,q.pass.avg,q.set.avg,q.assists,q.v('d'),q.v('a')]
 }
 return '<section class="profile" id="profile" aria-label="'+E(p.name+' stats and video')+'"><div class="split"><h2>'+E(p.name)+' · '+E(p.role)+'</h2>'+button('Close','close')+'</div>'+table(['Match','Video','Kills','Hit %','Pass / 3','Set / 3','Assists','Digs','Aces'],gs.map(line))+'</section>'
}
const get=async(u,opts={})=>{const r=await fetch(u,{cache:'no-store',...opts});if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Request failed ('+r.status+')');return r.json()}
const post=(u,b,type='application/json')=>get(u,{method:'POST',headers:{'X-Sideout':'1','Content-Type':type},body:type==='application/json'?JSON.stringify(b):b})
let canImport=false
async function poll(){
 if(guest)return
 try{const s=await get(MAC+'/api/local',{signal:AbortSignal.timeout(6000)});local=s.games;online=true;sessionStorage.setItem('mac','yes');model=s.model;canImport=s.youtube;status='Mac connected'}catch{online=false;status='Mac offline'}
}
function openGame(id){season=false;selected=id;person='';period=mode=0;paint()}
function modal(title,body){const m=$('modal');m.innerHTML='<div class="split"><h2>'+E(title)+'</h2>'+button('Close','hide')+'</div>'+body;m.onclose=()=>{m.innerHTML=''};if(!m.open)m.showModal()}
function connect(){
 modal(online?'Connect your Mac':'Add a game from your Mac','<p>'+(online?'The local video helper is running. '+(model?'The vision model is ready.':'Use manual tagging until the vision model is ready.'):'Open <b>Start Sideout.command</b> in the match outputs folder on your Mac. Keep the window open and allow local network access in this browser if asked.')+'</p><p>New footage stays on that Mac. Reviewed stats and player reels can sync to your private Site. If this browser cannot connect, open the Mac window, choose Add game and process your video there. After review, select Export game and import the .sideout file here.</p><div class="tools">'+button('Check again','check')+button('Import game','import','dark')+'<a target="_blank" rel="noopener" href="'+MAC+'/">Open Mac uploader</a></div>')
}
// Only persist the video ID. Playlist, share tokens and start offsets are not match data.
function youtubeId(value){
 const url=new URL(value.trim())
 const host=url.hostname.replace(/^(www|m|music)\./,'')
 const parts=url.pathname.split('/')
 const id=host==='youtu.be'?parts[1]:host==='youtube.com'?
  (url.pathname==='/watch'?url.searchParams.get('v'):['embed','shorts','live'].includes(parts[1])?parts[2]:null):null
 if(url.protocol!=='https:'||!id||!/^[\w-]{11}$/.test(id))throw Error('Paste a YouTube video link, including the video ID.')
 return id
}
const streamKey='sideout.youtube.v1'
let streams=[]
function saveStream(game){
 const next=unique([...streams,game])
 localStorage.setItem(streamKey,JSON.stringify(next))
 streams=next
}
function forgetStream(id){
 const next=streams.filter(g=>g.id!==id)
 localStorage.setItem(streamKey,JSON.stringify(next))
 streams=next
}
function linkedGame(info,id){
 const existing=games().find(g=>g.youtubeId===id)
 if(existing)return existing
 const game={...info,id:crypto.randomUUID().replaceAll('-','').slice(0,16),youtubeId:id,
  version:'1',duration:0,status:'draft',approved:false,rallies:[],reels:[]}
 saveStream(game)
 return game
}
let ytAPI, disposePlayer=()=>{}
function loadPlayer(){
 if(window.YT?.Player)return Promise.resolve(window.YT)
 if(!ytAPI)ytAPI=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  const fail=()=>{clearTimeout(timer);script.remove();ytAPI=null;reject(Error('YouTube failed to load. Check your connection and retry.'))}
  const timer=setTimeout(fail,15000)
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)}
  script.onerror=fail
  script.src='https://www.youtube.com/iframe_api'
  document.head.append(script)
 })
 return ytAPI
}
// Keep the existing editor and film timeline on one clock for both media types.
function streamPlayer(node,id,onReady,onError){
 disposePlayer()
 const mount=document.createElement('div')
 mount.className='ytFilm'
 mount.append(document.createElement('div'))
 node.replaceWith(mount)
 let player, timer, ready=false, closed=false
 const clock={
  get ready(){return ready},
  get currentTime(){return ready?player.getCurrentTime():0},
  set currentTime(t){if(ready)player.seekTo(t,true)},
  get paused(){return !ready||player.getPlayerState()!==1},
  get duration(){return ready?player.getDuration():0},
  play(){if(ready)player.playVideo();return Promise.resolve()},
  pause(){if(ready)player.pauseVideo()}
 }
 disposePlayer=()=>{closed=true;clearInterval(timer);player?.destroy()}
 if(!/^[\w-]{11}$/.test(id)){onError('Invalid video ID.');return clock}
 loadPlayer().then(YT=>{
  if(closed)return
  player=new YT.Player(mount.firstChild,{videoId:id,playerVars:{origin:location.origin,playsinline:1},
   events:{
    onReady(){
     if(closed)return
     ready=true
     onReady()
     timer=setInterval(()=>{if(ready)clock.ontimeupdate?.()},200)
    },
    onError(){if(!closed){ready=false;onError('YouTube playback unavailable. Check the link and embedding permissions.')}}
   }})
 }).catch(err=>{if(!closed)onError(err.message)})
 return clock
}
let reviewClock
function add(youtube=false,scan=false){
 const players=unique([seed,...games().reverse()]).flatMap(g=>g.players)
 modal('Add a game','<form id="newgame">'+(youtube?'<label>YouTube video URL<input type="url" id="youtube" required placeholder="https://www.youtube.com/watch?v=…"></label>':'<label>Game video<input type="file" id="film" accept="video/*,.mkv,.mov" required></label>')+'<div class="pair"><label>Match name<input required maxlength="90" id="title" placeholder="Opponent or tournament"></label><label>Date<input type="date" required id="date"></label><label>Our starting side<select id="side"><option value="near">Near the camera</option><option value="far">Across the net</option></select></label><label>Later set starts, optional<input id="times" placeholder="17:23, 36:10"></label></div><label><input type="checkbox" id="swap"> Switch sides at each listed set start</label><details open><summary>Lineup and shirts</summary><p>Uncheck absent players and update shirts for this game. Reuse each returning player’s row.</p><div id="players">'+unique(players).map(playerForm).join('')+'</div>'+button('Add player','more')+'</details><label><input type="checkbox" id="manual" '+(!model?'checked':'')+'> Tag manually instead</label><p>Automatic tags can miss plays and mix up shirts. Review the video before counting this game.</p><button class="dark" id="start">Process on Mac</button><p id="progress" role="status"></p></form>')
 if(youtube){
  $('manual').parentElement.nextElementSibling.remove()
  $('manual').parentElement.remove()
  if(scan){
   $('start').insertAdjacentHTML('beforebegin','<label><input type="checkbox" id="authorized" required> I have permission to download and analyze this recording.</label>')
   $('start').textContent='Import and analyze on Mac'
   $('progress').textContent='Saves one recording on this Mac, then generates draft tags and player reels. Review the results before approving.'
  }else{
  $('start').textContent='Open stream'
  $('progress').textContent='Manual tagging only. Drafts and the unlisted video ID stay in this browser. Sync approved stats separately.'
  }
 }
 const d=new Date();$('date').value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
 $('newgame').onsubmit=upload
}
function playerForm(p){return '<div class="playerForm" data-id="'+E(p.id)+'"><input type="checkbox" checked aria-label="Playing"><input maxlength="30" aria-label="Name" placeholder="Name" value="'+E(p.name)+'"><input aria-label="Role" maxlength="24" placeholder="Role" value="'+E(p.role)+'"><input aria-label="Shirt or number" maxlength="80" placeholder="Shirt or number" value="'+E(p.look)+'"></div>'}
function timeSec(x){if(!/^(?:\d+:)?\d+:[0-5]\d$/.test(x.trim()))throw Error('Use minutes and seconds, for example 18:30.');return x.trim().split(':').reduce((a,b)=>a*60+Number(b),0)}
async function upload(e){
 e.preventDefault()
 try{
 let players=[...document.querySelectorAll('.playerForm')].filter(x=>x.children[0].checked).map(x=>({id:x.dataset.id,name:x.children[1].value.trim(),role:x.children[2].value.trim(),look:x.children[3].value.trim()}))
 if(!players.length||players.some(p=>!p.name)||new Set(players.map(p=>p.name.toLowerCase())).size!==players.length)throw Error('Select players with unique names.')
 const sets=$('times').value.split(',').filter(x=>x.trim()).map(timeSec)
 const info={title:$('title').value.trim(),date:$('date').value,side:$('side').value,sets,swap:$('swap').checked,manual:!!$('youtube')||$('manual').checked,players}
 if($('youtube')){
  const videoId=youtubeId($('youtube').value)
  if($('authorized')){
   $('start').disabled=true
   $('progress').textContent='Sending match to the Mac…'
   const game=await post(MAC+'/youtube',{...info,manual:false,videoId,authorized:$('authorized').checked})
   $('modal').close()
   await poll()
   if(!local.some(g=>g.id===game.id))local.push(game)
   openGame(game.id)
   return
  }
  const game=linkedGame(info,videoId)
  $('modal').close()
  openGame(game.id)
  review()
  return
 }
 $('start').disabled=true;$('progress').textContent='Copying video to the Mac…'
 const g=await get(MAC+'/upload',{method:'POST',body:$('film').files[0],headers:{'X-Match':encodeURIComponent(JSON.stringify(info)),'X-Sideout':'1','Content-Type':'application/octet-stream'}})
 notice=games().some(v=>v.id===g.id)?'Already imported. Opened the existing game.':'Video received. Processing continues while the Mac helper is running.'
 await poll();openGame(g.id)
 }catch(err){if($('progress')){$('progress').textContent=err.message;$('start').disabled=false}}
}
function review(){
 const g=cur();editing=structuredClone(g);editingAt=0
 app.innerHTML='<main class="editor"><div class="split"><h2>'+E(g.title)+'</h2><div class="tools">'+button('Cancel','cancel')+button('Save draft','draft')+button(g.youtubeId?'Approve stats':'Approve & build reels','approve','dark')+'</div></div><p>Check each suggestion against the film. Remove false contacts, add missing rallies and set the outcome. Unknown players count only for the team. '+(g.incomplete?'Scan stopped early. ':'')+(g.skipped?.length?g.skipped.length+' parts need manual review.':'')+'</p><div class="editGrid"><div><video controls playsinline id="reviewVideo"></video><div class="tools">'+button('New rally here','newr')+button('Add touch here','touch')+button('Slow motion','slow')+'</div><p id="feedback"></p></div><section id="editPanel"></section></div></main>'
 reviewClock=$('reviewVideo')
 if(g.youtubeId){
  $('feedback').textContent='Loading YouTube…'
  app.querySelector('[data-do="slow"]').hidden=true
  reviewClock=streamPlayer(reviewClock,g.youtubeId,()=>{
   $('feedback').textContent='Tag manually using the player clock. Save your draft before leaving.'
   drawEditor(true)
  },msg=>$('feedback').textContent=msg)
 }else{
  reviewClock.onloadedmetadata=()=>drawEditor(true)
  reviewClock.src=MAC+'/media/'+g.id+'/film'
 }
 drawEditor(false)
}
const field=(label,html)=>'<label>'+label+html+'</label>'
function drawEditor(seek){
 const ar=editing.rallies,v=reviewClock;editingAt=Math.min(Math.max(editingAt,0),Math.max(ar.length-1,0))
 const i=editingAt,r=ar[i]
 if(!r){$('editPanel').innerHTML='<p>Play the film and choose New rally here to begin tagging.</p>';return}
 if(seek)v.currentTime=Math.max(0,r.t-2)
 const sel=(key,values,val)=>'<select data-field="'+key+'">'+options(values,val)+'</select>'
 $('editPanel').innerHTML='<div class="tools">'+button('Prev','prev')+'<select aria-label="Rally" id="rally">'+ar.map((x,j)=>opt(j,'Rally '+(j+1)+' · '+fmt(x.t),i)).join('')+'</select>'+button('Next','next')+'</div><div class="tools">'+field('Set',sel('s',Object.fromEntries(Array.from({length:10},(_,n)=>[n+1,n+1])),r.s))+field('Server',sel('serve',{us:'Us',them:'Opponent','?':'Unknown'},r.serve))+field('Point',sel('w',{W:'Won',L:'Lost','?':'Unclear',R:'Exclude'},r.w))+'</div>'+
 '<p>Seconds · Player · Action</p>'+r.events.map(([t,id,a],j)=>'<div class="event" data-e="'+j+'"><input aria-label="Time in seconds" type="number" step=".1" min="0" max="'+editing.duration+'" value="'+t+'">'+sel('id',{'?':'Unknown',...Object.fromEntries(editing.players.map(p=>[p.id,p.name]))},id)+sel('action',actions,a)+button('Play','seek:'+j)+button('×','drop:'+j)+'</div>').join('')+'<div class="tools">'+button('Set rally start here','mark')+button('Remove rally','remove')+'</div>'
 $('rally').onchange=e=>{editingAt=+e.target.value;drawEditor(true)}
 $('editPanel').onchange=e=>{const z=e.target,box=z.closest('.event');if(box){const j=+box.dataset.e;const triple=r.events[j];triple[0]=+box.children[0].value;triple[1]=box.children[1].value;triple[2]=box.children[2].value}
 else if(z.dataset.field)r[z.dataset.field]=z.dataset.field==='s'?+z.value:z.value}
}
async function editAction(a,n){
 const ar=editing.rallies,r=ar[editingAt],v=reviewClock,t=Math.round(v.currentTime*10)/10
 if(a==='cancel'){disposePlayer();editing=null;paint();return}
 if(editing.youtubeId){
  if(['newr','mark','touch'].includes(a)&&!v.duration)throw Error('Play the video before tagging.')
  if(!v.ready&&!['draft','approve'].includes(a))throw Error('Wait for YouTube to load.')
  if(v.duration)editing.duration=v.duration
 }
 if(a==='draft'||a==='approve'){
  if(a==='approve'&&!ar.some(r=>r.w!=='R'&&r.events.length)){alert('Add at least one rally with a contact before approving.');return}
  if(editing.youtubeId){
   for(const r of ar){
    if(r.events.some(([time])=>time<0||time>editing.duration))throw Error('Check contact times against the film length.')
    r.events.sort((a,b)=>a[0]-b[0])
   }
   ar.sort((a,b)=>a.t-b.t)
   const approved=a==='approve'
   const game={...editing,approved,status:approved?'saved':'draft',version:crypto.randomUUID().replaceAll('-','').slice(0,10)}
   saveStream(game)
   disposePlayer();editing=null;openGame(game.id);return
  }
  if(a==='approve'&&!confirm('Count this reviewed match in season totals and regenerate reels? '+(onMac?'Use the Site to sync later.':'Approved stats and player clips will sync to your private Site.')))return
  const g=await post(MAC+'/edit',{id:editing.id,version:editing.version,approved:a==='approve',rallies:ar})
  if(a==='approve'&&!onMac)auto.add(g.id)
  editing=null;await poll();openGame(g.id);return
 }
 if(a==='prev')editingAt--
 if(a==='next')editingAt++
 if(a==='slow'){v.playbackRate=v.playbackRate===1?.5:1;return}
 if(a==='newr'){const neo={t,s:1+editing.sets.filter(s=>s<=t).length,serve:'?',w:'?',events:[]};ar.push(neo);ar.sort((a,b)=>a.t-b.t);editingAt=ar.indexOf(neo)}
 if(a==='remove'&&confirm('Remove this rally and its contacts?'))ar.splice(editingAt,1)
 if(a==='mark')r.t=t
 if(a==='touch'){if(!r){await editAction('newr');return editAction('touch')}r.events.push([t,'?','u'])}
 if(a==='seek'){v.currentTime=Math.max(0,r.events[n][0]-2);v.play().catch(()=>{});return}
 if(a==='drop')r.events.splice(n,1)
 drawEditor(a==='prev'||a==='next')
}
function download(name,b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function csv(){
 const {gs,rr,ps,q}=data()
 const collect=t=>[...row(t,0),t.v('e'),t.serv,t.v('x'),t.pass.total,t.pass.positive,t.v('p0'),t.set.total,t.v('s3'),t.v('s0'),t.v('c')]
 let rows=[['Player','Role',...cols[0],'Attack errors','Serves','Service errors','Pass attempts','Positive passes','Reception errors','Sets','In rhythm','Set errors','Covers'],...ps.map(p=>[p.name,p.role,...collect(stats(rr,p.id))]),['Team','',...collect(q)]]
 download((season?'Season':cur().date+(period?'-Set-'+period:''))+'.csv',new Blob(['\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n')],{type:'text/csv'}))
}
async function sync(g){
 if(onMac||busy)return
 busy=true
 try{
  if(g.youtubeId&&!confirm('Save approved stats and the unlisted video ID to the private owner library?'))return
  for(let i=0;i<g.reels.length;i++){
   notice='Saving '+g.title+' · reel '+(i+1)+' of '+g.reels.length;paint()
   const p=g.reels[i],res=await fetch(MAC+'/media/'+g.id+'/'+p)
   if(!res.ok)throw Error('A reel is unavailable on this Mac.')
   await post(url(g,p),await res.blob(),'video/mp4')
  }
  await post('/api/library?id='+g.id,g)
  cloud=unique([...cloud,g]);if(g.youtubeId)forgetStream(g.id);notice='Saved to the private Site.'
 }catch(e){notice='Saved locally. Sync again when connected. '+e.message}
 finally{busy=false;paint()}
}
async function bundle(g){
 if(!onMac||!here(g)||!g.reels.length||!g.approved){download('Sideout-'+g.id+'.json',new Blob([JSON.stringify(g)],{type:'application/json'}));return}
 const clips=[]
 for(const p of g.reels){
  const r=await fetch(MAC+'/media/'+g.id+'/'+p)
  if(!r.ok)throw Error('Clip missing for '+p)
  clips.push(await r.blob())
 }
 const info=new Blob([JSON.stringify({g,sizes:clips.map(x=>x.size)})])
 download(g.date+'-'+g.id+'.sideout',new Blob([String(info.size).padStart(8,'0'),info,...clips],{type:'application/octet-stream'}))
}
function importStats(){
 if(onMac){modal('Import a game','<p>Use the <a href="https://sideout.jadekid512.chatgpt.site" target="_blank" rel="noopener">private Site</a> to import an approved game from this Mac.</p>');return}
 busy=true;app.innerHTML='<main class="editor"><div class="split"><h2>Import a reviewed game</h2>'+button('Back to matches','return')+'</div><p>Choose the .sideout file from <b>Export → Export game with reels</b> in the Mac window. It includes the stats and player reels. A JSON backup imports stats only.</p><input type="file" id="backupFile" accept=".sideout,.json,application/octet-stream"><p id="result" role="status"></p></main>'
 $('backupFile').onchange=async e=>{const report=msg=>{if($('result'))$('result').textContent=msg;else{notice=msg;paint()}};try{
  const file=e.target.files[0];if(!file)return
  const header=await file.slice(0,8).text()
  const packed=/^\d{8}$/.test(header)
  let pos=packed?8+Number(header):file.size
  if(pos>3000000)throw Error('Select a Sideout game export.')
  const payload=JSON.parse(await file.slice(packed?8:0,pos).text())
  const g=packed?payload.g:payload
  if(!/^([a-f0-9]{16}|finals)$/.test(g.id)||!g.approved||g.status!=='saved'||!Array.isArray(g.rallies)||typeof g.title!=='string'||typeof g.date!=='string'||!g.players.every(p=>/^[a-zA-Z0-9_-]{1,24}$/.test(p.id)&&typeof p.name==='string'&&typeof p.role==='string')||!g.rallies.every(r=>Number.isInteger(r.s)&&typeof r.t==='number'&&Array.isArray(r.events)&&r.events.every(x=>typeof x[0]==='number'&&typeof x[1]==='string'&&typeof x[2]==='string'&&Object.hasOwn(actions,x[2]))))throw Error('Choose an approved game backup.')
  if(cloud.some(x=>x.id===g.id)&&!confirm('Replace this saved match with the selected backup?'))return
  if(packed){
   if(!Array.isArray(payload.sizes)||payload.sizes.length!==g.reels.length||!g.reels.every(p=>g.players.some(v=>v.id===p))||!payload.sizes.every(n=>Number.isInteger(n)&&n>0&&n<=67108864)||pos+payload.sizes.reduce((a,b)=>a+b,0)!==file.size)throw Error('Incomplete game file.')
   g.remoteSource=g.version;g.version=crypto.randomUUID().slice(0,8)
   for(let i=0;i<g.reels.length;i++){
    const size=payload.sizes[i],p=g.reels[i]
    report('Saving reel '+(i+1)+' of '+g.reels.length+' · '+g.players.find(x=>x.id===p).name)
    await post(url(g,p),file.slice(pos,pos+size,'video/mp4'),'video/mp4')
    pos+=size
   }
  }else{g.reels=[];g.version='stats'}
  await post('/api/library?id='+g.id,g);cloud=unique([...cloud,g]);busy=false;notice='Saved '+g.title+' and '+g.reels.length+' reels to the private Site.';openGame(g.id)
 }catch(err){report('Import failed. '+err.message)}}
}
const finalsTimes=window.SEED.times
function filmRows(g){
 const totals={}
 return g.rallies.filter(r=>r.w!=='R').map((r,i,rows)=>{
  const t=totals[r.s]||=[0,0],before=t.join('–')
  if(r.w==='W')t[0]++
  if(r.w==='L')t[1]++
  const next=(rows[i+1]?.t??Infinity)-1.6,end=Math.max(r.t,...r.events.map(e=>e[0]))+2
  const [lo,pt,hi]=g.id==='finals'&&rows.length===90?finalsTimes[i]:[Math.max(0,r.t-1.6),Math.min(next,end),Math.min(next,end+2.5)]
  return {...r,no:i+1,before,after:t.join('–'),lo,pt,hi}
 })
}
const skillNames={pass:'Passes',set:'Sets',attack:'Attacks',serve:'Serves',def:'Defense',block:'Blocks',error:'Errors'}
const skillCodes={pass:['p0','p1','p2','p3'],set:['s0','s1','s2','s3'],attack:['k','e','h'],serve:['a','x','v'],def:['d','c','f'],block:['b'],error:['x','e','s0','p0']}
const grade=a=>/^[ps][0-3]$/.test(a)?(a[0]==='p'?'Pass ':'Set ')+a[1]+'/3':actions[a]||'Unclear'
async function saveFilm(u,file,g,report){
 if(!file||file.size>4294967296||file.type!=='video/mp4')throw Error('Choose an MP4 up to 4 GB.')
 const test=document.createElement('video'),src=URL.createObjectURL(file)
 try{
  await new Promise((ok,fail)=>{test.onloadedmetadata=ok;test.onerror=()=>fail(Error('Cannot read this video.'));test.preload='metadata';test.src=src})
  if(g.duration&&Math.abs(test.duration-g.duration)>3)throw Error('Choose the full '+fmt(g.duration)+' match so the tags line up.')
 }finally{URL.revokeObjectURL(src)}
 report('Preparing private upload…')
 const {upload}=await post(u+'&op=start',{}),endpoint=u+'&upload='+encodeURIComponent(upload),parts=[],chunk=16*1024*1024
 try{
  for(let pos=0;pos<file.size;pos+=chunk){
   const n=parts.length+1,blob=file.slice(pos,pos+chunk,'video/mp4')
   for(let attempt=0;;attempt++){
    report('Saving game · '+Math.floor(pos*100/file.size)+'%'+(attempt?' · retrying':''))
    try{parts.push(await post(endpoint+'&op=part&n='+n,blob,'video/mp4'));break}
    catch(e){if(attempt===2)throw e;await new Promise(ok=>setTimeout(ok,1500))}
   }
  }
  report('Checking saved video…')
  const end=await post(endpoint+'&op=finish',parts)
  if(end.bytes!==file.size)throw Error('File size mismatch.')
 }catch(e){await post(endpoint+'&op=cancel',{}).catch(()=>{});throw e}
}
async function watch(g,who=''){
 if(!g)return
 busy=true
 const all=filmRows(g),people=Object.fromEntries(g.players.map(p=>[p.id,p.name])),u=url({id:g.id,version:g.id==='finals'?'annotated1':'match1'},'full')
 const personName=(p,r)=>(people[p]||'Unknown')+(g.id==='finals'&&p==='X'&&r.t===2048?' ?':'')
 const put=(s)=>{if($('filmStatus'))$('filmStatus').textContent=s}
 app.innerHTML='<header><nav>'+brand('exitfilm:'+g.id)+button('← Match stats','exitfilm:'+g.id,'dark')+'</nav></header><main class="filmPage">'+
 '<div class="split"><div><div class="eyebrow">Full game video</div><h2>'+E(g.title)+'</h2></div><small id="filmStatus" role="status">Finding film…</small></div>'+
 '<div class="tools filmFilters"><select id="focusPlayer" aria-label="Player">'+opt('','All players',who)+options(people,who)+'</select><select id="focusSkill" aria-label="Action">'+opt('','All skills','')+options(skillNames,'')+'</select><select id="focusSet" aria-label="Set">'+opt('','Both sets','')+scores(g).map(([s])=>opt(s,'Set '+s,'')).join('')+'</select><label><input id="trim" type="checkbox"> Skip breaks</label><b id="filmCount"></b></div>'+
 '<div class="screen"><section><video id="whole" controls playsinline preload="metadata"></video><div id="liveLine"></div>'+
 '<div class="split filmBar"><div class="tools"><button id="prevPt">Previous</button><button id="repeatPt">Replay</button><button id="nextPt">Next</button></div><select id="speed" aria-label="Playback speed">'+[.25,.5,.75,1,1.25,1.5,2].map(s=>opt(s,s+'×',1)).join('')+'</select></div>'+
 '<p id="filmHelp">Choose a rally or a contact to jump to the play. Scores show your side first. Pass and set grades run from 0 to 3. Contact and point times are approximate.</p><div id="attach"></div></section><div class="points" id="points" aria-label="Rally list"></div></div></main>'
 window.scrollTo(0,0)
 let v=$('whole');const pl=$('focusPlayer'),sk=$('focusSkill'),st=$('focusSet'),trim=$('trim'),panel=$('points')
 st.options[0].textContent='All sets'
 let rows=[],active=-1,cloudFilm=false,ready=false,last='',skip=false
 const match=([t,id,a])=>(!pl.value||pl.value===id)&&(!sk.value||skillCodes[sk.value].includes(a))
 const play=(r,t,run=true)=>{if(!r||!ready)return;v.currentTime=t===undefined?r.lo:Math.max(r.lo,t-1.75);if(run)v.play().catch(()=>{});tick()}
 function tick(){
  const time=v.currentTime
  if(!rows.length||!v.isConnected)return
  if(skip&&!v.paused&&!v.seeking&&ready){
   const to=rows.find(r=>r.hi>time)
   if(!to){v.pause();v.currentTime=rows.at(-1).hi-.08;return}
   if(time<to.lo-.05){v.currentTime=to.lo;return}
  }
  const i=Math.max(0,rows.findLastIndex(r=>r.lo<=time+.025)),r=rows[i]
  if(i!==active){
   panel.children[active]?.classList.remove('now');active=i
   const el=panel.children[i];el.classList.add('now')
   if(el.offsetTop<panel.scrollTop||el.offsetTop+el.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=Math.max(0,el.offsetTop-35)
  }
  const done=time>=r.pt,hits=r.events.filter(e=>e[0]<=time+.02)
  const key=[r.no,done,hits.length].join('_')
  if(key!==last){
   last=key
   const e=hits.at(-1),description=e&&!done&&({k:'Attack',e:'Attack',a:'Serve',x:'Serve',b:'Block'})[e[2]]
   $('liveLine').innerHTML='<b>Set '+r.s+' &nbsp; '+(done?r.after:r.before)+'</b><span>Rally '+r.no+'</span><strong>'+(e?E(personName(e[1],r)+' · '+(description||grade(e[2]))):'')+'</strong>'
   $('prevPt').disabled=i===0;$('nextPt').disabled=i===rows.length-1
   for(const b of panel.children[i].querySelectorAll('[data-time]'))b.classList.toggle('current',!!e&&+b.dataset.time===e[0])
  }
 }
 function draw(reset=true){
  const forced=!!(pl.value||sk.value||st.value)
  if(forced)trim.checked=true
  trim.disabled=forced;skip=trim.checked
  rows=all.filter(r=>(!st.value||r.s===+st.value)&&((!pl.value&&!sk.value)||r.events.some(match)))
  last='';active=-1
  $('filmCount').textContent=rows.length+' rallies · '+rows.reduce((s,r)=>s+r.events.filter(match).length,0)+' touches'
  panel.innerHTML=rows.map((r,i)=>'<article><button class="jump" data-jump="'+i+'"><span>'+fmt(r.lo)+' &nbsp; Set '+r.s+' · #'+r.no+'</span><b>'+r.before+'</b></button><div>'+r.events.map(e=>'<button class="contact '+(match(e)?'':'muted')+'" data-jump="'+i+'" data-time="'+e[0]+'">'+E(personName(e[1],r)+' · '+grade(e[2]))+'</button>').join('')+'</div></article>').join('')||'<p>No matching plays. Try another filter.</p>'
  $('liveLine').textContent=rows.length?'':'No matching rallies'
  v.controls=!!rows.length
  for(const id of ['prevPt','nextPt','repeatPt'])$(id).disabled=!rows.length
  if(!rows.length){v.pause();return}
  if(reset&&ready)v.currentTime=skip?rows[0].lo:0
  tick()
 }
 for(const el of [pl,sk,st])el.onchange=()=>{trim.checked=false;draw()}
 trim.onchange=()=>{skip=trim.checked;tick()}
 $('speed').onchange=e=>v.playbackRate=+e.target.value
 $('prevPt').onclick=()=>play(rows[active-1])
 $('nextPt').onclick=()=>play(rows[active+1])
 $('repeatPt').onclick=()=>play(rows[active])
 panel.onclick=e=>{const b=e.target.closest('[data-jump]');if(b)play(rows[+b.dataset.jump],b.hasAttribute('data-time')?+b.dataset.time:undefined)}
 if(g.youtubeId&&!guest){
  put('Loading YouTube…')
  $('speed').hidden=true
  v=streamPlayer(v,g.youtubeId,()=>{
   ready=true;put('YouTube · '+g.title);draw()
  },put)
  v.ontimeupdate=tick
  draw(false)
  return
 }
 v.ontimeupdate=v.onseeked=v.onplay=tick
 v.onloadedmetadata=()=>{ready=true;if(skip&&rows.length)v.currentTime=rows[0].lo;put((cloudFilm?'Private Site':'This Mac')+' · '+fmt(v.duration));tick()}
 v.onerror=()=>put('Film unavailable. Check the connection or choose a matching video.')
 function loadPrivate(){cloudFilm=true;ready=false;v.src=u;$('attach').innerHTML='<a href="'+E(u)+'" download="'+E(g.title)+'.mp4">Download full game video</a>'}
 draw(false)
 if(!onMac){
  try{const info=await get(u+'&info=1');if(!v.isConnected)return;if(info.bytes){loadPrivate();return}}catch{}
 }
 if(!v.isConnected)return
 if(guest){put('Hosted replay unavailable. Please retry.');return}
 if(here(g))v.src=MAC+'/media/'+g.id+(g.id==='finals'?'/annotated':'/film')
 else put('Choose a video to begin.')
 $('attach').innerHTML='<label>'+(onMac?'Open MP4 locally':'Save full replay to your private Site')+'<input id="attachFile" type="file" accept="video/mp4"></label><small>Use the full match MP4 with the original timing.</small>'
 const fromMac=g.id==='finals'&&!onMac
 if(fromMac)$('attach').insertAdjacentHTML('afterbegin','<p><button id="syncFull" class="dark">Sync annotated replay from Mac</button></p>')
 if(fromMac)$('syncFull').onclick=()=>transfer(null)
 $('attachFile').onchange=e=>{if(e.target.files[0])transfer(e.target.files[0])}
 async function transfer(file){
  if(onMac){v.src=URL.createObjectURL(file);return}
  const back=app.querySelectorAll('[data-do^="exitfilm"]');const input=$('attachFile'),sync=$('syncFull')
  back.forEach(b=>b.disabled=true);input.disabled=true
  if(sync)sync.disabled=true
  try{
   if(!file){
    put('Reading annotated replay from Mac…')
    const r=await fetch(MAC+'/media/finals/annotated')
    if(!r.ok)throw Error('Open the updated Mac helper.')
    file=await r.blob()
   }
   await saveFilm(u,file,g,put);loadPrivate()
  }
  catch(err){put('Could not save film. '+err.message);input.value=''}
  finally{back.forEach(b=>b.disabled=false);input.disabled=false;if(sync)sync.disabled=false}
 }
}

async function go(a,x,y){
 if(a==='leave'||a==='preview'&&!guest){
  await post('/api/room',{op:a});location.replace('/');return
 }
 if(guest&&!['home','watch','exitfilm','match','season','player','close','export','csv','play','download','open','dismiss','hide','print','return'].includes(a))return
 if(a==='watch')return watch(games().find(z=>z.id===x),y)
 if(a==='exitfilm'||a==='home'){
  disposePlayer();busy=false;if(a==='exitfilm'){$('whole')?.pause();busy=false}
  history.replaceState(null,'',location.pathname)
  openGame(a==='home'?games()[0].id:x)
  window.scrollTo(0,0);return
 }

 if(editing)return editAction(a,x)
 if(a==='return'){busy=false;paint()}
 if(a==='dismiss'){notice='';paint()}
 if(a==='hide'){$('modal').close();paint()}
 if(a==='export'){
  const backup=guest||season?'':button(onMac&&cur().approved?'Export game with reels':'Back up stats','backup')
  modal('Export','<div class="exportChoices">'+button('Download CSV','csv')+button('Print','print')+backup+'</div>')
  return
 }
 if(['print','csv','backup'].includes(a)&&$('modal')?.open)$('modal').close()
 if(a==='print')window.print()
 if(a==='open')openGame(x)
 if(a==='match'||a==='season'){season=a==='season';period=0;person='';paint()}
 if(a==='player'||a==='close'){person=(person===x?'':x)||'';paint();$('profile')?.scrollIntoView({block:'nearest'})}
 if(a==='csv')csv()
 if(a==='backup')await bundle(cur())
 if(a==='import')importStats()
 if(a==='add')return modal('Add a game','<div class="tools">'+button('Analyze YouTube on Mac','ytScan','dark')+button('Stream and tag manually','youtube')+button('Video file on Mac','file')+'</div><p>Mac analysis saves a local video and creates suggested tags and reels. Stream only for manual review.</p>')
 if(a==='forget'&&streams.includes(cur())&&confirm('Remove this match and its tags from this browser? Any synced copy will remain.')){
  forgetStream(cur().id);openGame(games()[0].id);return
 }
 if(a==='ytScan'){
  await poll()
  if(!online||!model||!canImport){
   const issue=!online?'Start the Sideout Mac helper and allow browser access to it.':!canImport?'Update the Mac helper and install yt-dlp and ffmpeg.':'Start Ollama with qwen3-vl:8b-instruct on port 11546.'
   return modal('Mac analysis unavailable','<p>'+issue+'</p><div class="tools">'+button('Try again','ytScan','dark')+button('Stream and tag manually','youtube')+'</div>')
  }
  return add(true,true)
 }
 if(a==='youtube')return add(true)
 if(a==='file'||a==='connect'||a==='check'){await poll();if(online&&a!=='connect'){paint();add()}else{paint();connect()}}
 if(a==='more')$('players').insertAdjacentHTML('beforeend',playerForm({id:crypto.randomUUID().slice(0,8)}))
 if(a==='sync'){if(cur().youtubeId)return sync(cur());await poll();if(!here(cur()))return connect();await sync(cur())}
 if(a==='play'){
  const g=games().find(z=>z.id===x);if(guest&&!synced(g))return modal('Film','This clip is unavailable.');if(!synced(g)&&!here(g)){await poll();if(!here(g))return connect()}
  const p=g.players.find(v=>v.id===y),src=reel(g,y)
  modal(p.name+' · '+g.title,'<video id="reel" playsinline controls autoplay src="'+E(src)+'"></video><div class="tools">'+button('Download MP4','download:'+x+':'+y,'dark')+'</div><p id="videoStatus"></p>')
  $('reel').onerror=()=>{$('videoStatus').textContent='Reconnect the Mac helper or sync the game to play this reel.'}
 }
 if(a==='download'){let g=games().find(z=>z.id===x),res=await fetch(reel(g,y));if(!res.ok)throw Error('Video unavailable');download(g.players.find(p=>p.id===y).name+'.mp4',await res.blob())}
 if(['retry','stop','manual'].includes(a)){await post(MAC+'/'+a,{id:x||selected});await poll();paint()}
 if(a==='review')review()
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b)return;e.preventDefault();go(...b.dataset.do.split(':')).catch(err=>alert(err.message))})
async function refresh(){
 if(editing||busy||$('modal')?.open)return
 await poll()
 if(editing||busy||$('modal')?.open)return
 for(const id of auto){let g=local.find(z=>z.id===id);if(g?.status==='saved'){auto.delete(id);await sync(g)}}
 paint()
}
async function start(){
 if(!guest)try{const saved=JSON.parse(localStorage.getItem(streamKey)||'[]');if(Array.isArray(saved))streams=saved}catch{notice='Browser drafts unavailable.'}
 status=onMac?'Mac helper':'Match library';if(guest)cloud=[seed];paint()
 if(!onMac&&!guest){
  try{cloud=await get('/api/library')}catch{notice='Cloud library unavailable. The December finals are still available.'}
 }
 if(!guest&&(onMac||sessionStorage.getItem('mac')==='yes'))await poll()
 if(!busy&&!editing&&!$('modal')?.open){selected=games()[0].id;paint()}
 const params=new URLSearchParams(location.search),film=games().find(z=>z.id===params.get('film'))
 if(film?.approved&&!busy&&!editing)await watch(film,params.get('player')||'')
 setInterval(()=>{if(local.some(busyGame)||auto.size)refresh()},4000)
}
window.addEventListener('focus',()=>{if(online&&!editing&&!busy&&!$('modal')?.open)refresh()})
start()
})()
