function matchMap(loss,first){
 const root=$('#labcontent')
 const storeKey=storage+'.zones.v1'
 const labels={candidate:"Candidate",floor:'Floor',touch:'Touch',block:'Block',area:'Estimated area',net:'Net',out:'Out',unknown:'Unclear'}
 const reasons={serve:'Serve error',attack:'Attack error',receive:'Reception error',open:'Other rally'}
 const band='ABCDEFGHIJKLMNOPQR'
 const zoneName=k=>band.includes(k)&&k.length===1?['Far deep','Far middle','Far front','Near front','Near middle','Near deep'][Math.floor(band.indexOf(k)/3)]+' '+['left','center','right'][band.indexOf(k)%3]:'No zone'
 const swings=r=>['k','h','e'].includes(r.k)
 const role=r=>loss?reasons[r.why]:({k:'Kill',h:'In play',e:'Attack error'})[r.k]
 const title=r=>loss&&r.why==='open'?'Other rally':(playerName(r.n,r.p))+' · '+role(r)
 let savedEdits={}
 try{savedEdits=JSON.parse(localStorage.getItem(storeKey)||'{}')||{}}catch{}
 const data=spatial.filter(r=>loss?r.why:swings(r)).map(r=>({...r,original:r.review,review:savedEdits[r.key]||r.review}))
 let automatic=false,zone='',pool=[],queue=[],active=0,slow=false
 const count=(arr,fn)=>arr.filter(fn).length
 const option=(v,t)=>'<option value="'+v+'">'+escape(t)+'</option>'
 root.innerHTML=`<div class="mapNav"><div><button data-lab="map" ${press(!loss)}>Swings · ${spatial.filter(swings).length}</button><button data-lab="lost" ${press(loss)}>Points lost · ${spatial.filter(x=>x.why).length}</button></div><div>
 <select id="personMap" aria-label="${loss?'Reason':'Hitter'}">${option('',loss?'All reasons':'All hitters')+(loss?Object.entries(reasons).map(([k,t])=>option(k,t+' · '+count(data,r=>r.why===k))):game.players.filter(p=>data.some(r=>r.p===p.id)).map(p=>option(p.id,p.name+' · '+count(data,r=>r.p===p.id)))).join('')}</select>
 <select id="setMap" aria-label="Filter by set"><option value="">All sets</option>${options(setOptions,'')}</select>
 <select id="kindMap" aria-label="Filter by location type">${option('','All locations')+option('floor','Floor only')+option('contacts','Touches & blocks')+option('area','Estimated areas')+option('unplaced','No zone')+(!loss?option('k','All kills')+option('e','Attack errors')+option('h','In play'):'')}</select></div></div>
 <div id="spatialStats"></div>
 <div class="atlas">
 <section class="board"><div class="edge">Opponent baseline</div><div id="heatGrid"></div><div class="edge">Our baseline</div>
 <div id="mapKey"></div><small id="mapHint"></small></section>
 <section class="eventFilm">
 <div class="labrow"><div><small id="mapMeta"></small><h3 id="mapTitle"></h3></div><button id="openRally">Full rally ↗</button></div>
 <div id="controlsMap"><button id="slowMap">▶ Slow replay</button><button id="pauseMap">At result</button><button id="minusMap" aria-label="Previous frame">−1</button><button id="plusMap" aria-label="Next frame">+1</button><button id="editMap">Edit</button></div>
 <div id="mapNote"></div>
 <form id="adjustMap" hidden><small>Pause on the result. Save a zone for this play in this browser.</small>
 <div><select aria-label="Correct location type" id="correctType">${Object.entries(labels).filter(([k])=>k!=="candidate").map(([k,s])=>option(k,s)).join('')}</select><select aria-label="Correct zone" id="correctZone">${option('-','No zone')+[...band].map(k=>option(k,zoneName(k))).join('')}</select>
 <button type="submit" class="dark">Save</button><button type="button" id="resetMark">Reset</button></div></form>
 <div class="labrow navFilm"><button id="previousMap">← Previous</button><b id="mapCount"></b><button id="nextMap">Next →</button></div></section>
 <section class="eventColumn"><div class="labrow"><b id="mapListName"></b><button id="allZones">Clear</button></div><div id="mapList"></div></section>
 </div><div class="mapFoot"><small>Camera view · Zones are approximate. Use Floor only to exclude touches, blocks and estimates.</small><button id="previewDraft">Show automatic draft</button><button id="downloadMap">Export plays</button></div>`
 const v=film,panel=$('#mapList'),edit=$('#adjustMap'),media=$('.eventFilm')
 $('#stageTools').append(media)
 activeMark=a=>data.find(r=>r.key===a.key)?.review||reviewedMark(a)
 const freeze=t=>goFilm(t+.003)
 $('#slowMap').onclick=()=>{
  const r=queue[active]
  goFilm(Math.max(r.start,Math.min(r.at,r.review.t)-1.25),true,.4,Math.min(r.review.t+.65,r.stop))
 }
 $('#pauseMap').onclick=()=>freeze(queue[active].review.t)
 for(const [id,n] of [['#minusMap',-1],['#plusMap',1]])$(id).onclick=()=>freeze((Math.round(v.currentTime*30)+n)/30)
 $('#openRally').onclick=()=>{const r=queue[active];fullReview([{r:rallies[r.n-1]}],'Rally '+r.n+' · '+title(r))}
 function pick(i,seek=true){
  if(!queue[i])return
  active=i;const r=queue[i],m=r.review,team=rallies[r.n-1]
  media.hidden=false;edit.hidden=true
  $('#mapMeta').textContent='Set '+r.s+'  ·  '+r.score+' → '+team.after+'  ·  Rally '+r.n+'  ·  '+time(m.t)
  $('#mapTitle').textContent=title(r)
  $('#mapNote').innerHTML='<b>'+escape(labels[m.kind]+' · '+zoneName(m.zone))+'</b> '+escape(m.note)
  $('#mapCount').textContent=(i+1)+' of '+queue.length
  $('#previousMap').disabled=!i;$('#nextMap').disabled=i===queue.length-1
  panel.querySelector('[aria-current]')?.removeAttribute('aria-current')
  const btn=panel.children[i];btn.setAttribute('aria-current','true')
  if(btn.offsetTop<panel.scrollTop||btn.offsetTop+btn.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=btn.offsetTop
  if(btn.offsetLeft<panel.scrollLeft||btn.offsetLeft+btn.offsetWidth>panel.scrollLeft+panel.clientWidth)panel.scrollLeft=btn.offsetLeft
  if(seek)freeze(m.t);board()
 }
 $('#previousMap').onclick=()=>pick(active-1);$('#nextMap').onclick=()=>pick(active+1)
 panel.onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)}
 $('#editMap').onclick=()=>{
  edit.hidden=!edit.hidden;v.pause()
  const m=queue[active].review
  $('#correctType').value=m.kind;$('#correctZone').value=m.zone
 }
 function storeEdit(revert){
  const r=queue[active],k=$('#correctType').value,z=$('#correctZone').value
  if(!revert&&((['net','unknown','out'].includes(k))!==(z==='-')))return alert('Use No zone for Net, Out or Unclear. Choose a zone for a floor contact, block, touch or estimated area.')
  if(!revert&&(v.currentTime<r.start||v.currentTime>r.stop))return alert('Choose a frame in this rally first.')
  if(revert)delete savedEdits[r.key]
  else savedEdits[r.key]={kind:k,zone:z,t:v.currentTime,note:'Edited on this device.'}
  try{localStorage.setItem(storeKey,JSON.stringify(savedEdits))}catch{return alert('Browser storage unavailable.')}
  corrections=savedEdits; r.review=savedEdits[r.key]||r.original
  zone='';refresh(r.key)
 }
 edit.onsubmit=e=>{e.preventDefault();storeEdit(false)}
 $('#resetMark').onclick=()=>storeEdit(true)
 function board(){
  const counts=[...band].map(k=>count(pool,r=>r.review.zone===k)),max=Math.max(1,...counts)
  $('#heatGrid').innerHTML=[...band].map((k,i)=>{
   const n=counts[i],dark=n/max>.58
   const bg=n?('color-mix(in srgb,'+(i<9?'#066448':'#ae4626')+' '+Math.round(18+82*n/max)+'%,#fff)'):'#edf1e9'
   return (i===9?'<div class="mapNet">NET</div>':'')+`<button class="cellMap" data-z="${k}" title="${zoneName(k)} · ${n}" aria-label="${zoneName(k)} · ${n}" ${n?'':'disabled'} style="background:${bg};color:${dark?'white':'#193e35'}" ${press(k===zone)}>${n||'·'}${k===queue[active]?.review.zone?'<i></i>':''}</button>`
  }).join('')
  $('#mapKey').textContent=zone?zoneName(zone):(automatic?'Draft · ':'')+count(pool,r=>r.review.zone!=='-')+' of '+pool.length+' mapped'
  $('#mapHint').textContent='Select a zone to filter. The dot marks the current play.'
 }
 function refresh(key,seek=true){
  const who=$('#personMap').value,period=$('#setMap').value,k=$('#kindMap').value
  const base=data.filter(r=>(!who||(loss?r.why:r.p)===who)&&(!period||r.s===+period))
  pool=base.filter(r=>!k||r.review.kind===k||k===r.k||k==='contacts'&&['touch','block'].includes(r.review.kind)||k==='unplaced'&&r.review.zone==='-')
  const summary=loss?Object.entries(reasons).map(([k,t])=>[count(base,r=>r.why===k),t==='Other rally'?'Other rallies':t+'s']):[['k','Kills'],['h','In play'],['e','Errors']].map(([k,t])=>[count(base,r=>r.k===k),t])
  $('#spatialStats').innerHTML=[[base.length,loss?'Points lost':'Swings'],...summary,automatic?[count(base,r=>r.proposal),'Candidates']:[count(base,r=>r.review.kind==='floor'),'Visible floor']].map(([n,t])=>'<span><b>'+n+'</b> '+t+'</span>').join('')
  queue=pool.filter(r=>!zone||r.review.zone===zone)
  $('#mapListName').textContent=queue.length+' plays'
  $('#allZones').hidden=!zone
  panel.innerHTML=queue.map((r,i)=>`<button data-i="${i}"><small>#${r.n} · ${time(r.review.t)} · ${labels[r.review.kind]}</small><b>${escape(title(r))}</b><small>${zoneName(r.review.zone)}</small></button>`).join('')
  if(queue.length)pick(Math.max(0,queue.findIndex(r=>r.key===key)),seek)
  else{v.pause();media.hidden=true;edit.hidden=true;panel.innerHTML='<p>No matching plays. Change the filters above.</p>';board()}
 }
 $('#heatGrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;zone=b.dataset.z===zone?'':b.dataset.z;refresh()}
 for(const id of ['#personMap','#setMap','#kindMap'])$(id).onchange=()=>{zone='';refresh()}
 $('#allZones').onclick=()=>{zone='';refresh()}
 $('#previewDraft').hidden=!data.some(r=>r.draft)
 $('#previewDraft').onclick=()=>{
  automatic=!automatic
  const key=queue[active]?.key
  for(const r of data)r.review=automatic?r.draft:(savedEdits[r.key]||r.original)
  $('#previewDraft').textContent=automatic?'Show reviewed map':'Show automatic draft'
  $('#labtitle').textContent=automatic?'Automatic draft · unverified':'Full game video'
  $('#downloadMap').hidden=$('#editMap').hidden=automatic
  $('#kindMap').value=''
  $('#kindMap').disabled=automatic
  $('.mapFoot small').textContent=automatic?'Motion only · These candidate locations have not been verified. No floor contact is assumed.':'Camera view · Zones are approximate. Use Floor only to exclude touches, blocks and estimates.'
  zone='';refresh(key)
 }
 $('#downloadMap').onclick=()=>{
  const body=[['Set','Rally','Score before','Video seconds','Tagged player','Tagged action','Point loss group','Location type','Camera zone','Notes'],...queue.map(r=>[r.s,r.n,r.score,r.review.t,playerName(r.n,r.p)||'',actions[r.k]||'Lost rally',reasons[r.why]||'',labels[r.review.kind],zoneName(r.review.zone),r.review.note])]
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff'+body.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download=loss?'Sideout-lost-points.csv':'Sideout-swings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 const nearest=data.length&&data.reduce((b,r)=>Math.abs(r.review.t-v.currentTime)<Math.abs(b.review.t-v.currentTime)?r:b)
 refresh(first?(loss?defaults.lost:defaults.map):nearest?.key,first)
 onFilmTick=(t,r)=>{
  if(edit.hidden&&!v.seeking){
   const i=queue.findLastIndex(z=>z.n===r.no&&t>=z.at-.3&&t<=z.review.t+.45)
   if(i>=0&&i!==active)pick(i,false)
  }
 }
}
