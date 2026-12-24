function courtMap(first){
 const body=$('#labcontent')
 body.innerHTML=`<div class="labrow switchSide"><div id="sideChoice"></div><label>Show <select id="typeChoice" aria-label="Filter map"></select></label></div>
 <div class="mapGrid"><section class="mapLeft">
 <div id="courtGraphic"></div><div id="mapControls"></div>
 <div id="legend"></div><small id="sample"></small>
 </section><section class="mapRight">
 <div class="labrow"><div><small id="pointMeta"></small><h3 id="pointTitle"></h3></div><button id="seePoint">Full rally ↗</button></div>
 <div id="vidBtns"><button id="readPoint">At attack</button><button id="landPoint">At landing</button><button id="playPoint">▶ Slow replay</button></div>
 <div id="caption"></div><div class="advice"><b>Try at practice</b><span id="whatNext"></span></div><div id="compareSpot"></div>
 </section></div><div class="labrow"><b id="listHead"></b><small>Choose a play to inspect it</small></div><div id="spotList"></div>`
 $('#stageTools').append($('.mapRight'))
 const v=film
 if(!first){
  selected=spots.reduce((b,p)=>Math.abs(p.read-v.currentTime)<Math.abs(b.read-v.currentTime)?p:b)
  side=selected.type==='kill'?'far':'near';kind='all'
 }
 let slow=false
 const feet=reviewData.feet||{}
 const bounces=reviewData.bounces||{}
 function markFrame(){
  if(!v.isConnected)return
  const b=bounces[selected.no],d=Math.abs(v.currentTime-selected.read)
  let marks=''
  if(v.paused&&!v.seeking&&d<.03&&shape&&near()){
   marks=(feet[selected.no]||[]).map(([x,y],i)=>`<g transform="translate(${x} ${y+12})"><path d="M0 0V-11" stroke="#05362e" stroke-width="1.5"/><circle r="8.5" fill="#113e37" stroke="white" stroke-width="1"/><text y="3.3" text-anchor="middle" fill="white" font-size="10" font-weight="700">${i+1}</text></g>`).join('')
  }
  if(v.paused&&!v.seeking&&b&&Math.abs(v.currentTime-selected.end)<.03){
   marks=`<circle cx="${b[0]}" cy="${b[1]}" r="15" fill="none" stroke="#13342d" stroke-width="4"/><circle cx="${b[0]}" cy="${b[1]}" r="15" fill="none" stroke="#caff65" stroke-width="2"/>`
  }
  $('#onFilm').innerHTML=marks
 }
 onFilmTick=(t,r)=>{
  if(selected.no!==r.no){
   const here=subset().find(p=>p.no===r.no)
   if(here)choose(here,false,false)
  }
  markFrame()
 }
 function seek(t){goFilm(t+.009)}
 $('#readPoint').onclick=()=>seek(selected.read)
 $('#landPoint').onclick=()=>seek(selected.end)
 $('#playPoint').onclick=()=>goFilm(selected.read-1.2,true,.35,selected.end+.8)
 const near=()=>side==='near'
 const subset=()=>spots.filter(p=>(p.type!=='kill')===near()&&(kind==='all'||p.type===kind))
 function showShape(){
  markFrame()
  const s=selected,all=subset(),one=shape&&near()
  const pts=one?[s]:all
  const cx=n=>12+n*3.36
  const players=one?s.players.map(([x,y],i)=>`<g transform="translate(${cx(x)} ${cx(y)})"><circle r="12" fill="#113e37" stroke="white" stroke-width="2"/><text y="4" text-anchor="middle" fill="white" font-size="12" font-weight="700">${i+1}</text></g>`).join(''):''
  let arrow=''
  if(one&&adjust&&s.move){
   const [i,x,y]=s.move,[a,b]=s.players[i]
   arrow=`<path d="M${cx(a)} ${cx(b)} L${cx(x)} ${cx(y)}" stroke="#03453b" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#arr)"/><circle cx="${cx(x)}" cy="${cx(y)}" r="13" stroke="#03453b" stroke-width="2.6" stroke-dasharray="4 2" fill="#cfff80" fill-opacity=".45"/>`
  }
  const defs=Object.entries(types).map(([k,[,c]])=>`<radialGradient id="heat-${k}"><stop offset="0%" stop-color="${c}" stop-opacity=".6"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')
  const offsets=reviewData.offsets||{}
  const mark=(p,axis)=>cx(axis?p.y:p.x)+(one||!offsets[p.no]?0:offsets[p.no][axis])
  const net=near()?12:348
  const zone=near()?124:236
  const heat=pts.map(p=>`<circle cx="${cx(p.x)}" cy="${cx(p.y)}" r="${one?38:55}" fill="url(#heat-${p.type})"/>`).join('')
  const floorName=near()?'Our baseline':'Far baseline'
  const topLabel=near()?'NET':floorName.toUpperCase(),bottomLabel=near()?floorName.toUpperCase():'NET'
  $('#courtGraphic').innerHTML=`<div class="netTop">${topLabel}</div><div class="courtBox"><svg role="img" aria-label="Court as viewed from the camera. ${pts.length} marked plays" viewBox="0 0 360 360"><defs>${defs}<clipPath id="floor"><rect x="12" y="12" width="336" height="336"/></clipPath><marker id="arr" refX="6" refY="3" orient="auto" markerWidth="6" markerHeight="6"><path d="M0 0L6 3 0 6Z" fill="#03453b"/></marker></defs>
  <rect x="12" y="12" width="336" height="336" fill="#ecd9b7"/><rect x="12" y="${near()?12:236}" width="336" height="112" fill="#f3e8ce"/>
  <g clip-path="url(#floor)">${heat}</g>
  <path d="M124 12V348M236 12V348M12 ${360-zone}H348" stroke="white" stroke-dasharray="5 5" stroke-opacity=".92"/>
  <rect x="12" y="12" width="336" height="336" fill="none" stroke="white" stroke-width="2"/>
  <path d="M12 ${zone}H348" stroke="white" stroke-width="2.6"/><path d="M6 ${net}H354" stroke="#15372f" stroke-width="4"/>
  ${arrow}${players}</svg>${pts.map(p=>`<button class="pin ${p.type}" data-spot="${spots.indexOf(p)}" style="--point:${types[p.type][1]};left:${mark(p,0)/3.6}%;top:${mark(p,1)/3.6}%" ${press(s===p)} title="Rally ${p.no} · ${p.title}" aria-label="Rally ${p.no} · ${p.title}">${p.no}</button>`).join('')}</div><div class="courtFoot">${bottomLabel}</div>`
  $('#mapControls').innerHTML=near()?`<button id="layout" ${press(one)}>Positions</button><button id="demoMove" ${press(one&&adjust)} ${s.move?'':'disabled'}>Try a shift</button>`:''
  if(near()){
   $('#layout').onclick=()=>{shape=!shape;adjust=false;if(shape)seek(s.read);showShape()}
   $('#demoMove').onclick=()=>{shape=true;adjust=!adjust;seek(s.read);showShape()}
  }
  $('#legend').innerHTML=one?`<span>Dark circles · ${s.players.length} visible positions at the read</span><span>Colored marker · Rally ${s.no}</span>${adjust?'<span>Dashed arrow · Suggested move</span>':''}`:
   [...new Set(pts.map(p=>p.type))].map(k=>`<span><i style="background:${types[k][1]}"></i>${types[k][0]} · ${pts.filter(p=>p.type===k).length}</span>`).join('')
  $('#sample').textContent=one?'Match the numbers to the paused video. They mark estimated positions, not jersey numbers.':
   near()?'Selected plays only. “Floor” marks a visible bounce. Other points mark estimated recovery or contact areas.':'Only visible landing areas are shown. Depth is approximate. Block-outs and obscured bounces are excluded.'
 }
 function choose(p,scroll=false,move=true){
  if(!p)return
  selected=p;adjust=false
  if(!subset().includes(p)){side=p.type==='kill'?'far':'near';kind='all'}
  const all=subset()
  $('#sideChoice').innerHTML=`<button data-side="near" ${press(near())}>Our defense</button><button data-side="far" ${press(!near())}>Our attacks</button>`
  for(const b of body.querySelectorAll('[data-side]'))b.disabled=!spots.some(z=>(z.type!=='kill')===(b.dataset.side==='near'))
  $('#typeChoice').parentElement.hidden=!near()
  $('#typeChoice').innerHTML=['all','floor','short','touch','dig'].filter(k=>k==='all'||spots.some(x=>x.type===k)).map(k=>`<option value="${k}" ${kind===k?'selected':''}>${k==='all'?'All plays':k==='floor'?'Visible landings':types[k][0]}</option>`).join('')
  $('#listHead').textContent=all.length+' marked plays'
  $('#spotList').innerHTML=all.map(z=>`<button data-spot="${spots.indexOf(z)}" ${press(z===p)}><small>S${z.r.s} · #${z.no} · ${time(Math.round(z.end))}</small>${z.title}</button>`).join('')
  $('#pointMeta').textContent='Set '+p.r.s+' · '+p.r.before+' → '+p.r.after+'  /  Rally '+p.no+'  /  '+time(Math.round(p.end))
  $('#pointTitle').textContent=p.title
  $('#caption').textContent=p.note
  $('#whatNext').textContent=p.tip
  $('#readPoint').textContent=p.type==='dig'?'Before dig':'At attack'
  $('#landPoint').textContent='At '+types[p.type][2].toLowerCase()
  const other=spots.find(z=>z.no===p.compare)
  $('#compareSpot').innerHTML=p.hitter&&pairs[p.hitter]?`<button id="seeForm">${names[p.hitter]}’s hitting lab ↗</button>`:!other?"":`<button id="otherPlay">Compare #${p.compare} · ${spots.find(z=>z.no===p.compare).title} →</button>`
  if($('#seeForm'))$('#seeForm').onclick=()=>{who=p.hitter;startLab('hitting')}
  else if(other)$('#otherPlay').onclick=()=>choose(spots.find(z=>z.no===p.compare),true)
  $('#seePoint').onclick=()=>fullReview([{r:p.r}],'Rally '+p.no+' · '+p.title)
  showShape();if(move&&(!initial||first))seek(p.read)
  if(scroll)chart.scrollTo({top:0,behavior:'instant'})
 }
 $('#typeChoice').onchange=e=>{kind=e.target.value;shape=false;choose(subset()[0])}
 body.onclick=e=>{
  const b=e.target.closest('button')
  if(b?.dataset.side){side=b.dataset.side;kind='all';shape=false;choose(subset()[0])}
  if(b?.dataset.spot)choose(spots[+b.dataset.spot],!!b.closest('#spotList'))
 }
 let initial=true;choose(selected);initial=false
}
function hitting(){
 const body=$('#labcontent'),d=pairs[who],tips=instruction[who]
 const swings=events.filter(e=>e.id===who&&matches(e,'att'))
 let frame=0,handle=0
 body.innerHTML=`<div class="labrow who"><div>${Object.keys(instruction).map(k=>`<button data-who="${k}" ${press(who===k)}>${names[k]}</button>`).join('')}</div><button id="swings">All ${swings.length} swings ↗</button></div>
 <div class="labrow typeLine"><h3>${tips[0]}</h3><label><input id="traces" type="checkbox" checked> Show paths</label></div>
 <section id="swingCompare">${d.clips.map((clip,j)=>`<article><div class="labrow"><b>${clip.out}</b><small>S${clip.s} · ${clip.score} · ${time(clip.f/30)}</small></div>
 <button class="loadSwing" data-contact="${clip.f}">▶ Watch in game</button><div class="swingScreen"><img id="swing${j}" alt="${names[who]} · ${clip.out}"><svg viewBox="0 0 200 150" id="trace${j}" aria-hidden="true"></svg></div><p>${d.words[j]}</p></article>`).join('')}</section>
 <div class="labrow trackNotes"><small>Mint follows the upper body · Gold follows the visible ball</small><b id="phase"></b></div>
 <input type="range" min="-30" max="30" value="0" id="frame" aria-label="Frames from contact">
 <div class="labrow playBoth"><div><button id="syncPlay">▶ Play both</button><button id="backFrame" aria-label="Previous frame">−1</button><button id="aheadFrame" aria-label="Next frame">+1</button><select id="syncSpeed" aria-label="Speed"><option value=".25">¼×</option><option selected value=".5">½×</option><option value="1">1×</option></select></div>
 <div>${['Approach','Contact','Recovery'].map((s,i)=>`<button data-phase="${i}">${s}</button>`).join('')}</div></div>
 <div class="advice"><b id="cueName"></b><span id="formCue"></span></div>
 <div class="drill"><b>Practice</b> ${d.words[3]}</div>
 <small class="labLimit">Contact is aligned by hand at 30 fps. Paths follow visible points in each camera view. The clips have different sets and blocks, so use them to test one cue at a time.</small>`
 const imgs=d.clips.map(p=>p.frames.map(f=>'data:image/webp;base64,'+f))
 function path(points,color){
  const pts=[]
  for(let i=0;i<points.length;i++){
   const [f,x,y]=points[i]
   if(f<=frame)pts.push([x,y])
   else{
    if(i){const [prev,a,b]=points[i-1],w=(frame-prev)/(f-prev);pts.push([a+w*(x-a),b+w*(y-b)])}
    break
   }
  }
  if(!pts.length)return ''
  const [x,y]=pts.at(-1)
  return `<g stroke="${color}" stroke-width="1.25" stroke-linejoin="round" fill="none"><polyline points="${pts.join(' ')}"/>${frame<=points.at(-1)[0]?`<circle cx="${x}" cy="${y}" r="${color==='#ffcf54'?4:7}"/>`:''}</g>`
 }
 function render(f){
  frame=Math.max(-30,Math.min(30,f))
  $('#frame').value=frame
  const phase=frame< -4?0:frame>4?2:1
  $('#phase').textContent=frame===0?'Contact':(frame>0?'+':'')+(frame/30).toFixed(2)+' s'
  body.querySelectorAll('[data-phase]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===phase)))
  $('#cueName').textContent=['Approach','Contact','Recovery'][phase]+' cue'
  $('#formCue').textContent=tips[phase+1]
  d.clips.forEach((p,j)=>{
   $('#swing'+j).src=imgs[j][frame+30]
   $('#trace'+j).innerHTML=$('#traces').checked?path(p.m[0],'#67ffc0')+path(p.m[1],'#ffcf54'):''
  })
 }
 const play=$('#syncPlay')
 function stop(){cancelAnimationFrame(handle);handle=0;play.textContent='▶ Play both'}
 stopLab=stop
 function jumpFrame(f){stop();render(f)}
 play.onclick=()=>{
  if(handle)return stop()
  let last=performance.now(),cursor=frame===30||frame===0?-30:frame
  play.textContent='Ⅱ Pause'
  function tick(t){
   cursor+=Math.max(0,t-last)*.03*Number($('#syncSpeed').value);last=t
   if(Math.floor(cursor)!==frame)render(Math.floor(cursor))
   if(cursor>=30)stop();else handle=requestAnimationFrame(tick)
  }
  handle=requestAnimationFrame(tick)
 }
 $('#traces').onchange=()=>render(frame)
 $('#swings').onclick=()=>fullReview(swings,names[who]+' · Swings')
 $('#frame').oninput=e=>jumpFrame(+e.target.value)
 $('#backFrame').onclick=()=>jumpFrame(frame-1)
 $('#aheadFrame').onclick=()=>jumpFrame(frame+1)
 body.onclick=e=>{
  const b=e.target.closest('button')
  if(b?.dataset.contact){stop();goFilm(+b.dataset.contact/30-1.4,true,.5,+b.dataset.contact/30+1.1)}
  if(b?.dataset.phase)jumpFrame([-18,0,12][+b.dataset.phase])
  if(b?.dataset.who){who=b.dataset.who;stop();hitting()}
 }
 render(0)
}

window.addEventListener('hashchange',checkHash)
checkHash()
