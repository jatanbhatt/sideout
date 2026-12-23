const chart=document.createElement('dialog')
chart.id='lab'
chart.setAttribute('aria-labelledby','labtitle')
document.body.append(chart)
const types={floor:['Floor','#a03417','Landing'],short:['Short chase','#834812','Recovery'],touch:['Seam / touch','#824982','Touch'],dig:['Dig','#006554','Dig'],kill:['Kill','#056653','Landing']}
const jump=h=>history.replaceState(null,'',location.pathname+location.search+(h?'#'+h:''))
const press=yes=>'aria-pressed="'+!!yes+'"'
let stopLab=()=>{},who=defaults.hitter||Object.keys(pairs)[0],side='near',kind='all',selected=spots[0],shape=false,adjust=false
const tabs=document.createElement('div')
tabs.className='labLinks'
tabs.innerHTML='<button data-lab="game">'+playIcon+' Full game video</button>'
function connectLab(){
 const nav=$('#app nav .pages')
 if(!nav||!localMatchActive()){
  if(tabs.isConnected)tabs.remove()
  return
 }
 if(!tabs.isConnected)nav.after(tabs)
}
new MutationObserver(connectLab).observe($('#app'),{childList:true,subtree:true})
connectLab()
const modes={game:'Full game',setting:'Sets',map:'Court map',court:'Coverage',hitting:'Hitting lab'}
const options=(arr,val)=>arr.map(([k,n])=>'<option value="'+k+'" '+(k==val?'selected':'')+'>'+escape(n)+'</option>').join('')
if(!setData.length)delete modes.setting
if(!spots.length)delete modes.court
if(!Object.keys(pairs).length)delete modes.hitting
if(!spatial.length)delete modes.map
chart.innerHTML=`<div class="studioHead"><div><small>${escape(game.title)}</small><h2 id="labtitle">Full game video</h2></div>
<div id="modeTabs">${Object.entries(modes).map(([k,n])=>'<button data-lab="'+k+'">'+n+'</button>').join('')}</div><button id="done" aria-label="Close and return to stats">✕</button></div>
<div class="studio"><div id="primary"><div id="playerBox">
<div id="filmFrame"><div id="picture"><video id="mainVideo" muted playsinline preload="metadata" aria-label="Full match"></video>
<svg viewBox="0 0 960 624" id="compareInk" aria-hidden="true"></svg><svg viewBox="0 0 960 624" id="pathInk"></svg><svg viewBox="0 0 480 312" id="onFilm"></svg>
<div id="tvTag" hidden></div><div id="compareKey" hidden></div></div></div>
<div id="deck"><div id="wideTools"><button id="widePrev" aria-label="Previous play">←</button><button id="wideReplay">Replay rally</button><button id="wideNext" aria-label="Next play">→</button><button id="wideCompare">Consistency</button><button id="wideScore" aria-pressed="false">Score strip</button></div><input type="range" id="timeline" min="0" max="${game.duration}" step=".01" value="0" aria-label="Game time">
<div class="deckRow"><button id="startPause" aria-label="Play">▶</button><button id="skipBack" title="Back 5 seconds">−5s</button><span id="timeRead">0:00 / ${time(game.duration)}</span>
<button id="volume">Unmute</button><select id="speed" aria-label="Playback speed">${options([.25,.4,.5,.75,1,1.25,1.5,2].map(x=>[x,x+'×']),1)}</select>
<button id="trails" aria-pressed="true" title="Show or hide tracking and play labels">Overlays</button><button id="expand" aria-label="Toggle fullscreen">⛶</button></div></div></div>
<div class="underBar"><div><button id="prevPt" title="Previous rally">←</button><button id="repeatPt">Replay rally</button><button id="nextPt" title="Next rally">→</button></div>
<b id="nowPoint"></b><button id="pin"></button></div><div id="stageTools"></div></div>
<div id="labcontent"></div></div>`
const film=$('#mainVideo'),line=$('#timeline'),ink=$('#pathInk'),tag=$('#tvTag')
let mode='',onFilmTick=()=>{},cutoff=Infinity,paintId=0,lastPoint=null,showPaths=true,speed=1,overlayKey='',pending=false
function pointAt(t){return rallies.findLast(r=>r.lo<=t)||rallies[0]}
function setTimes(s){
 const a=s.segments
 return [s.at+(a[0]?.[0]?.[0]??0)/30,s.at+(a.at(-1)?.at(-1)?.[0]??Math.round((s.hit-s.at)*30))/30]
}
function trail(points,t,c,unit=1){
 let pts=[]
 for(const [dt,x,y] of points){
  if(dt*unit>t+.019)break
  pts.push([x,y])
 }
 if(pts.length<2)return ''
 const [x,y]=pts.at(-1), [x0,y0]=pts[0]
 return '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline stroke="#00221da8" stroke-width="7" points="'+pts.join(' ')+'"/><polyline stroke="'+c+'" stroke-width="4" points="'+pts.join(' ')+'"/><circle cx="'+x0+'" cy="'+y0+'" r="5" fill="'+c+'"/><circle cx="'+x+'" cy="'+y+'" r="10" stroke="'+c+'" stroke-width="3"/></g>'
}
function drawPaths(t,r){
 if(!showPaths)return
 const s=setData.find(a=>a.n===r.no&&t>=Math.min(a.at-.24,setTimes(a)[0])&&t<=Math.max(a.hit,setTimes(a)[1])+.72)
 paintGhosts(s)
 let text='',svg='',tone='mint'
 const e=r.events.findLast(z=>t>=z[0]-.08&&t<=z[0]+1.05)
 if(e)text=playerName(r.no,e[1])+' · '+label(e[2])
 if(s){
  const [start,end]=setTimes(s)
  tone='gold'
  svg+=s.segments.map(a=>trail(a,t-s.at,'#ffe15e',1/30)).join('')
  text=setterName(s)+' · '+label(s.grade)+(s.h?' → '+names[s.h]:'')
  if(t>Math.max(end,s.hit)+.09&&s.out)text+=' · '+label(s.out)
 }
 if(!compareGroup?.rows.includes(s))for(const a of spatial){
  if(a.n!==r.no||t<a.at-.25||t>a.stop)continue
  const z=activeMark(a)
  if(!z||t>z.t+.46)continue
  if(z.path?.length&&t<=a.at+z.path.at(-1)[0]+.36)svg+=trail(z.path,t-a.at,'#63ffd4')
  if(z.pixel&&Math.abs(t-z.t)<.07)svg+='<circle cx="'+z.pixel[0]+'" cy="'+z.pixel[1]+'" r="25" fill="none" stroke="#caff70" stroke-width="4"/>'
 }
 if(ink.childElementCount||svg)ink.innerHTML=svg
 if(overlayKey!==text+tone){tag.hidden=!text;tag.textContent=text;tag.className=tone;overlayKey=text+tone}
}
function reviewedMark(a){return corrections[a.key]||a.review}
let corrections={}
try{corrections=JSON.parse(localStorage.getItem(storage+'.zones.v1'))||{}}catch{}
let activeMark=reviewedMark
function refreshPin(){
 const r=pointAt(film.currentTime),yes=saved.has(r.no)
 $('#pin').innerHTML=bookmark+(yes?'Saved':'Save')
 $('#pin').setAttribute('aria-pressed',yes)
 refreshSaved()
}
function updateFilm(){
 if(!chart.open)return
 const t=film.currentTime,r=pointAt(t)
 if(r!==lastPoint){
  $('#nowPoint').textContent='Set '+r.s+' · Rally '+r.no+' · '+r.before
  $('#prevPt').disabled=r.no===1;$('#nextPt').disabled=r.no===rallies.length
  refreshPin();lastPoint=r
 }
 if(!pending)line.value=t
 line.style.setProperty('--progress',(100*t/line.max)+'%')
 $('#timeRead').textContent=time(t)+' / '+time(film.duration||game.duration)
 drawPaths(t,r)
 onFilmTick(t,r)
 if(!film.paused&&!film.seeking&&t>=cutoff){film.pause();cutoff=Infinity}
}
function runPaint(){
 cancelAnimationFrame(paintId)
 updateFilm()
 if(!film.paused&&chart.open)paintId=requestAnimationFrame(runPaint)
}
function goFilm(t,play=false,rate=speed,end=Infinity){
 cutoff=end
 if(!play)film.pause()
 film.playbackRate=rate
 film.currentTime=Math.max(0,t)
 if(play)film.play().catch(()=>{})
 updateFilm()
}
const goRally=r=>{if(r)goFilm(r.lo,true)}
function togglePlay(){
 if(film.paused){cutoff=Infinity;film.playbackRate=speed;film.play().catch(()=>{})}
 else film.pause()
}
film.onplay=()=>{$('#startPause').textContent='Ⅱ';$('#startPause').setAttribute('aria-label','Pause');runPaint()}
film.onpause=()=>{$('#startPause').textContent='▶';$('#startPause').setAttribute('aria-label','Play');runPaint()}
film.onloadedmetadata=()=>{line.max=film.duration;updateFilm()}
film.onseeked=updateFilm
film.onerror=()=>{$('#nowPoint').textContent='Video unavailable. Reopen the local preview.'}
$('#startPause').onclick=$('#picture').onclick=togglePlay
$('#skipBack').onclick=()=>goFilm(film.currentTime-5,!film.paused)
$('#volume').onclick=()=>{film.muted=!film.muted;$('#volume').textContent=film.muted?'Unmute':'Mute'}
$('#speed').onchange=e=>{film.playbackRate=speed=+e.target.value}

$('#trails').onclick=e=>{
 showPaths=!showPaths;e.currentTarget.setAttribute('aria-pressed',showPaths)
 $('#picture').classList.toggle('clean',!showPaths);updateFilm()
}
line.oninput=()=>{pending=true;goFilm(+line.value,!film.paused);pending=false}
$('#prevPt').onclick=()=>goRally(rallies[pointAt(film.currentTime).no-2])
$('#nextPt').onclick=()=>goRally(rallies[pointAt(film.currentTime).no])
$('#repeatPt').onclick=()=>goRally(pointAt(film.currentTime))
$('#pin').onclick=()=>{
 const no=pointAt(film.currentTime).no
 if(saved.has(no))saved.delete(no);else saved.add(no)
 try{localStorage.setItem(storage,JSON.stringify([...saved]))}catch{persistent=false}
 refreshPin()
}
chart.addEventListener('keydown',e=>{
 if(e.target.closest('input,select,button'))return
 if(e.key===' '){e.preventDefault();togglePlay()}
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();goFilm(film.currentTime+(e.key==='ArrowLeft'?-5:5),!film.paused)}
})
function resetMode(){
 compareGroup=null;fullscreenAction=null;clearGhosts()
 stopLab();stopLab=()=>{};onFilmTick=()=>{};activeMark=reviewedMark
 cutoff=Infinity;film.playbackRate=speed
 $('#onFilm').innerHTML='';$('#stageTools').replaceChildren()
 const pane=$('#labcontent')
 pane.onclick=null;pane.replaceChildren();pane.scrollTop=0
}
function startLab(which,config={}){
 if(!localMatchActive())return
 const first=!chart.open
 resetMode();mode=which;chart.dataset.mode=mode;wideTools();$('#labtitle').textContent='Full game video'
 jump(which==='clips'?'game':which)
 if(!film.hasAttribute('src'))film.src='api/library?id='+encodeURIComponent(game.id)+'&player=full'
 if(first)chart.showModal()
 chart.scrollTop=0
 $('#modeTabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lab===({lost:'map',clips:'game'}[which]||which)))
 if(which==='game'||which==='clips')gameMode(config)
 if(which==='setting')settingMode(first)
 if(which==='court')courtMap(first)
 if(which==='hitting')hitting()
 if(which==='map'||which==='lost')matchMap(which==='lost',first)
 updateFilm()
}
$('#done').onclick=()=>chart.close()
chart.onclose=()=>{wideState(false);film.pause();resetMode();jump('')}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-lab],[data-do^="watch:"]')
 if(!b||!localMatchActive())return
 // A different game's player (including streamed video) retains its own clock.
 if(!b.dataset.lab&&(b.dataset.do.split(':')[1]!==game.id||game.youtubeId))return
 e.preventDefault();e.stopImmediatePropagation()
 if(b.dataset.lab)startLab(b.dataset.lab)
 else startLab('game',{player:b.dataset.do.split(':')[2]||''})
},true)
function fullReview(entries,title){
 if(entries.length===1&&!entries[0].k){startLab('game');goRally(entries[0].r)}
 else review(title,entries)
}
function checkHash(){
 const h=location.hash.slice(1)
 if(!localMatchActive())return
 if(h==='consistency'&&modes.setting){startLab('setting');$('#consistency').click();return}
 if(Object.hasOwn(modes,h)||(h==='lost'&&modes.map))startLab(h)
 else if(chart.open)chart.close()
}
function markList(panel,i){
 const btn=panel.children[i]
 if(!btn||btn.hasAttribute('aria-current'))return
 panel.querySelector('[aria-current]')?.removeAttribute('aria-current')
 btn.setAttribute('aria-current','true')
 if(btn.offsetTop<panel.scrollTop||btn.offsetTop+btn.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=Math.max(0,btn.offsetTop-panel.clientHeight*.22)
}
function gameMode({player='',list,title}){
 const pane=$('#labcontent'),clip=!!list
 let pool=[],active=-1
 const skills=[['','All skills'],['att','Swings'],['set','Sets'],['pass','Passes'],['serve','Serves'],['d','Digs'],['b','Blocks'],['c','Covers'],['err','Errors']]
 pane.innerHTML=`<div class="labrow"><h3>${clip?escape(title):'Rallies'}</h3><small id="qty"></small></div>
 <div class="choose">${clip?'<select id="grades" aria-label="Clip grade">'+options([['','All actions'],...[...new Set(list.map(z=>z.k).filter(Boolean))].map(k=>[k,label(k)])],'')+'</select><button data-lab="game">All rallies</button>':'<select id="focusPlayer" aria-label="Player">'+options([['','All players'],...Object.entries(names)],player)+'</select><select id="focusSkill" aria-label="Skill">'+options(skills,'')+'</select><select id="focusSet" aria-label="Set">'+options([['','All sets'],...setOptions],'')+'</select>'}</div>
 <div class="labrow"><label><input type="checkbox" id="trim" ${clip?'checked':''}>${clip?'Autoplay next':'Skip breaks'}</label><button id="loop" aria-pressed="false">Loop rally</button></div>
 <div class="filmList" id="queue"></div>`
 const box=$('#queue'),loop=$('#loop')
 $('#stageTools').innerHTML='<div class="labrow"><b id="touchHeading"></b><small>Jump to contact</small></div><div id="touchStrip"></div>'
 let shownRally=null
 function touches(r,t){
  const strip=$('#touchStrip')
  if(shownRally!==r){
   shownRally=r
   $('#touchHeading').textContent='Rally '+r.no+' · '+r.before+' → '+r.after
   strip.innerHTML=r.events.map(([at,p,k],i)=>'<button data-contact="'+i+'"><b>'+escape(playerName(r.no,p))+'</b><small>'+label(k)+'</small></button>').join('')||'<small>No tagged contacts.</small>'
   strip.onclick=e=>{const b=e.target.closest('button');if(b)goFilm(Math.max(r.lo,r.events[+b.dataset.contact][0]-.65),true)}
  }
  const index=r.events.findLastIndex(z=>z[0]<=t+.06&&z[0]>t-1.3)
  const current=strip.querySelector('[aria-current]')
  if(current!==strip.children[index]){
   current?.removeAttribute('aria-current')
   const next=strip.children[index]
   if(next){next.setAttribute('aria-current','true');if(next.offsetLeft<strip.scrollLeft||next.offsetLeft+next.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=next.offsetLeft}
  }
 }
 loop.onclick=()=>loop.setAttribute('aria-pressed',loop.getAttribute('aria-pressed')!=='true')
 const select=i=>{if(pool[i]){active=i;const e=pool[i];markList(box,i);goFilm(e.k?Math.max(e.r.lo,e.t-2.5):e.r.lo,true)}}
 function draw(){
  const p=$('#focusPlayer')?.value,k=$('#focusSkill')?.value,s=+$('#focusSet')?.value
  pool=clip?list.filter(e=>!$('#grades').value||e.k===$('#grades').value):
   (p||k?events.filter(e=>(!p||e.id===p)&&(!k||matches(e,k))):rallies.map(r=>({r}))).filter(e=>!s||e.r.s===s)
  $('#qty').textContent=pool.length+(pool[0]?.k?' plays':' rallies')
  box.innerHTML=pool.map(({r,t,id,k},i)=>`<button data-index="${i}"><i class="${r.w}">${r.w}</i><span><b>${k?escape(playerName(r.no,id))+' · '+label(k):'Rally '+r.no+' &nbsp; '+r.before+' → '+r.after}</b><small>Set ${r.s} · ${k?'Rally '+r.no:r.events.slice(-3).map(e=>escape(names[e[1]])).join(' → ')||'No tagged contact'}</small></span><small>${time(t??r.lo)}</small></button>`).join('')||'<p>No plays in this selection.</p>'
  active=-1
  if(clip||p||k||s)select(0)
  else updateFilm()
 }
 box.onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.index)}
 pane.querySelectorAll('select').forEach(b=>b.onchange=draw)
 onFilmTick=(t,r)=>{
  touches(r,t)
  if(!pool.length||film.seeking)return
  let row=pool[active]
  if(row&&t>=row.r.hi-.04&&!film.paused&&t<row.r.hi+.5){
   if(loop.getAttribute('aria-pressed')==='true'){goRally(row.r);return}
   if($('#trim').checked){if(active+1<pool.length)select(active+1);else film.pause();return}
  }
  const j=pool.findLastIndex(e=>e.r===r&&(e.t??r.lo)<=t+.12)
  const i=j<0?pool.findIndex(e=>e.r===r):j
  if(i>=0&&(!clip||row?.r!==r||active<0)){active=i;markList(box,i)}
 }
 draw()
}
function settingMode(first){
 const pane=$('#labcontent'),tools=$('#stageTools')
 const hitters=[...new Set(setData.map(s=>s.h).filter(Boolean))]
 pane.innerHTML=`<div class="labrow"><h3>Sets</h3><small id="setQty"></small></div>
 <div class="setSwitch"><button id="singleSets" aria-pressed="true">Individual</button><button id="consistency" aria-pressed="false">Consistency</button></div>
 <div class="choose"><select id="target" aria-label="Next player">${options([['','All targets'],...hitters.map(h=>[h,names[h]]),['?','Unclear']],'')}</select><select id="grade" aria-label="Set rating">${options([['','All grades'],['s3','3 · In rhythm'],['s2','2 · Adjusted'],['s1','1 · Recovery']],'')}</select></div>
 <div id="grouping" class="choose" hidden><select id="camera" aria-label="Camera view">${options(setOptions,'')}</select><label title="Tracked starts within 90 pixels of the reference on the original 960 pixel image, observed within 0.3 seconds of the release tag"><input id="similar" type="checkbox" checked> Similar starts</label></div>
 <div id="compareStats" hidden></div><div id="setTotals"></div><div class="filmList" id="setList"></div>`
 const list=$('#setList')
 let pool=[],index=-1
 const describe=s=>escape(setterName(s)+(s.h?' → '+names[s.h]:' · No tagged target'))
 function focus(i,seek=false){
  if(!pool[i])return
  index=i
  const s=pool[i],r=rallies[s.n-1],a=s.segments, [start,end]=setTimes(s)
  const peak=a.length===1&&a[0].length>10?a[0].reduce((best,p)=>p[2]<best[2]?p:best):null
  const apex=peak&&peak[0]>a[0][0][0]+2&&peak[0]<a[0].at(-1)[0]-2&&peak[2]>9
  const hit=categories.att.includes(s.out)
  markList(list,i)
  tools.innerHTML=`<div class="labrow"><b>${describe(s)} · ${label(s.grade)}</b><small>Rally ${r.no} · ${time(s.at)}</small></div>
  <div class="setTools"><button id="slowSet">▶ Slow set</button><button id="releaseSet">Release</button>${apex?'<button id="peakSet">Peak</button>':''}<button id="endSet">${hit?'Swing':'Result'}</button><button id="backSet">−1 frame</button><button id="fwdSet">+1</button></div>
  <small>${!a.length?'No reliable ball path. Use the replay to review the play.':a.length>1?'Gold marks tracked sections. The gap is unobserved.':apex?'Gold follows the visible set. Compare the hitter’s last two steps with the peak.':'Gold marks the visible portion of the set.'} ${hit?'Approx. '+(s.hit-s.at).toFixed(1)+' s between tags.':''}</small>`
  $('#slowSet').onclick=()=>goFilm(Math.max(r.lo,Math.min(s.at,start)-.85),true,.4,Math.max(end,s.hit)+.52)
  $('#releaseSet').onclick=()=>goFilm(s.at+.003)
  if(apex)$('#peakSet').onclick=()=>goFilm(s.at+peak[0]/30+.003)
  $('#endSet').onclick=()=>goFilm((hit&&a.length&&Math.abs(end-s.hit)<.28?end:s.hit)+.003)
  for(const [id,n] of [['#backSet',-1],['#fwdSet',1]])$(id).onclick=()=>goFilm((Math.round(film.currentTime*30)+n)/30+.003)
  if(seek)goFilm((hit&&a.length&&Math.abs(end-s.hit)<.28?end:Math.max(s.hit,end))+.003)
 }
 let anchor=null
 const toggle=$('#consistency'),angle=$('#camera'),similar=$('#similar'),summary=$('#compareStats')
 function syncComparison(){
  const on=!!compareGroup
  $('#setTotals').hidden=on
  $('#grouping').hidden=summary.hidden=!on
  toggle.setAttribute('aria-pressed',on);$('#singleSets').setAttribute('aria-pressed',!on)
  $('#target').options[0].disabled=on
  $('#target').querySelector('option[value="?"]').disabled=on
  wideTools()
  clearGhosts()
 }
 function rebuild(open=false,selectFirst=false){
  const h=$('#target').value,g=$('#grade').value
  const matches=z=>(!g||z.grade===g)&&(!h||(z.h||'?')===h)
  pool=setData.filter(matches)
  if(compareGroup){
   const candidates=pool.filter(z=>comparable(z)&&rallies[z.n-1].s===+angle.value)
   const early=z=>Math.abs(z.segments[0][0][0])<=9
   if(!candidates.includes(anchor))anchor=candidates.find(early)||candidates[0]
   similar.disabled=!anchor||!early(anchor)
   const close=similar.checked&&!similar.disabled
   pool=close?candidates.filter(z=>{
    const [,x,y]=z.segments[0][0], [,a,b]=anchor.segments[0][0]
    return early(z)&&Math.hypot(x-a,y-b)<=90
   }):candidates
   compareGroup.rows=pool
   summary.innerHTML=distribution(pool)+'<small>'+(pool.length<2?'Choose another set or widen the filters to compare paths. ':
     'Gold follows the selected set. Other lines show the next swing’s outcome. ')+
     (close?'Starts within 90 px of rally #'+anchor.n+' in this view. ':similar.disabled&&anchor?'Release was obscured, so all starts are shown. ':'')+
     'Times use set and swing tags. Gaps mark missing footage or tracking.</small>'
  }
  syncComparison()
  $('#setQty').textContent=pool.length+(pool.length===1?' set':' sets')
  $('#setTotals').innerHTML=['s3','s2','s1'].map((k,i)=>'<span><b>'+pool.filter(s=>s.grade===k).length+'</b> '+['In rhythm','Adjusted','Recovery'][i]+'</span>').join('')
  list.innerHTML=pool.map((s,i)=>`<button data-i="${i}"><i class="${s.grade}">${s.grade[1]}/3</i><span><b>${describe(s)}</b><small>#${s.n} · ${s.out?label(s.out):'No next tag'}${compareGroup?' · '+(s.hit-s.at).toFixed(1)+' s':''}</small></span><small>${time(s.at)}</small></button>`).join('')||'<p>No matching sets. Try another target or grade.</p>'
  tools.replaceChildren();index=-1
  if(!pool.length){updateFilm();return}
  const nearest=pool.reduce((b,z,i)=>Math.abs(z.at-film.currentTime)<Math.abs(pool[b].at-film.currentTime)?i:b,0)
  const i=selectFirst?0:open?(defaults.setterIndex??0):nearest
  focus(i,open||selectFirst||!!compareGroup)
  updateFilm()
 }
 function changeView(on){
  if(on===!!compareGroup)return
  if(on){
   anchor=pool[index]
   if(!anchor||!comparable(anchor))anchor=pool.find(comparable)||setData.find(comparable)
   if(!anchor)return
   $('#target').value=anchor.h;$('#grade').value=pool.includes(anchor)?$('#grade').value:''
   angle.value=rallies[anchor.n-1].s
   compareGroup={rows:[]}
   if(!showPaths)$('#trails').click()
   similar.checked=true
  }else compareGroup=null
  jump(on?"consistency":"setting")
  rebuild()
 }
 toggle.onclick=()=>changeView(true)
 $('#singleSets').onclick=()=>changeView(false)
 $('#wideCompare').onclick=()=>changeView(!compareGroup)
 list.onclick=e=>{const b=e.target.closest('button');if(b)focus(+b.dataset.i,true)}
 $('#target').onchange=$('#grade').onchange=angle.onchange=e=>{
  if(compareGroup&&e.target!==angle&&$('#target').value){
   const g=$('#grade').value
   const available=setData.filter(s=>comparable(s)&&s.h===$('#target').value&&(!g||g===s.grade))
   if(available.length&&!available.some(z=>rallies[z.n-1].s===+angle.value))angle.value=rallies[available[0].n-1].s
  }
  rebuild(false,true)
 }
 similar.onchange=()=>rebuild()
 fullscreenAction=step=>{
  if(!pool.length)return
  if(!step)return $('#slowSet').click()
  focus((index+step+pool.length)%pool.length,true)
 }
 onFilmTick=(t,r)=>{
  const i=pool.findLastIndex(s=>s.n===r.no&&t>=s.at-.86&&t<=s.hit+.75)
  if(i>=0&&i!==index)focus(i)
 }
 rebuild(first)
}
