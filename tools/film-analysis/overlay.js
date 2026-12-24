// Keep video and both SVG layers in the same 960 x 624 coordinate system.
// In the expanded view the viewport can crop off the lower score strip.
const boxFilm=$('#playerBox'), wide=$('#expand')
let idleTimer=0, fullscreenAction=null
function showDeck(){
 clearTimeout(idleTimer)
 boxFilm.classList.remove('idle')
 if(boxFilm.classList.contains('wide'))idleTimer=setTimeout(()=>{
  if(!boxFilm.querySelector('#deck:hover'))boxFilm.classList.add('idle')
 },2800)
}
function wideState(on){
 boxFilm.classList.toggle('wide',on)
 chart.classList.toggle('immersive',on)
 wide.setAttribute('aria-label',on?'Exit fullscreen':'Fullscreen with overlays')
 wide.title=on?'Exit fullscreen (F)':'Fullscreen with overlays (F)'
 wide.innerHTML=on?'Exit ↙':'<span>Fullscreen </span>⛶'
 showDeck()
}
async function expandVideo(){
 if(document.fullscreenElement){await document.exitFullscreen();return}
 if(boxFilm.classList.contains('wide')){wideState(false);return}
 wideState(true)
 try{await boxFilm.requestFullscreen?.()}catch{/* Keep the in-page expanded view on unsupported browsers. */}
}
document.addEventListener('fullscreenchange',()=>wideState(document.fullscreenElement===boxFilm))
chart.addEventListener('cancel',e=>{
 if(boxFilm.classList.contains('wide')){e.preventDefault();expandVideo()}
})
wide.onclick=expandVideo
wideState(false)
boxFilm.addEventListener('pointermove',showDeck)
boxFilm.addEventListener('pointerdown',showDeck)
boxFilm.addEventListener('focusin',showDeck)
$('#deck').addEventListener('pointerleave',showDeck)
chart.addEventListener('keydown',e=>{
 if(e.target.closest('input,select')||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key.toLowerCase()==='f'){e.preventDefault();expandVideo()}
 if(!boxFilm.classList.contains('wide'))return
 showDeck()
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.stopImmediatePropagation();e.preventDefault()
  fullscreenStep(e.key==='ArrowLeft'?-1:1)
 }
},true)
function fullscreenStep(step){
 if(fullscreenAction)return fullscreenAction(step)
 if(mode==='map'||mode==='lost'){
  const b=$(step<0?'#previousMap':step>0?'#nextMap':'#slowMap')
  if(b&&!$('.eventFilm').hidden){b.click();return}
 }
 $(step<0?'#prevPt':step>0?'#nextPt':'#repeatPt').click()
}
$('#widePrev').onclick=()=>fullscreenStep(-1)
$('#wideReplay').onclick=()=>fullscreenStep(0)
$('#wideNext').onclick=()=>fullscreenStep(1)
$('#wideScore').onclick=()=>{
 const score=boxFilm.classList.toggle('score')
 $('#wideScore').setAttribute('aria-pressed',score)
}
function wideTools(){
 $('#wideCompare').hidden=mode!=='setting'
 $('#wideCompare').setAttribute('aria-pressed',!!compareGroup)
 $('#wideReplay').textContent=mode==='setting'?'Slow set':['map','lost'].includes(mode)?'Slow replay':'Replay rally'
}
let compareGroup=null
const compareInk=$('#compareInk'),compareKey=$('#compareKey')
const pathColors={k:'#49ffb3',h:'#46ceff',e:'#ff788a'}
function clearGhosts(){
 compareInk.replaceChildren();compareKey.hidden=true;compareInk.dataset.anchor=''
}
function paintGhosts(s){
 const group=compareGroup?.rows
 if(!group?.includes(s)){
  if(compareInk.dataset.anchor)clearGhosts()
  return
 }
 if(compareInk.dataset.anchor===String(s.at))return
 compareInk.dataset.anchor=s.at
 const others=group.filter(z=>z!==s)
 compareInk.innerHTML=others.map(z=>{
  const color=pathColors[z.out],d=z.segments.map(a=>'M'+a.map(([,x,y])=>x+','+y).join(' L')).join(' ')
  return '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#092922" opacity=".62" stroke-width="5.5" d="'+d+'"/><path stroke="'+color+'" stroke-width="3.2" d="'+d+'"/></g>'
 }).join('')
 compareKey.hidden=!others.length
 compareKey.innerHTML='<span style="--tone:#ffe15e">Selected</span>'+Object.entries(pathColors).filter(([k])=>others.some(z=>z.out===k)).map(([k,c])=>'<span style="--tone:'+c+'">'+({k:'Kill',h:'Returned',e:'Error'}[k])+'</span>').join('')
}
function comparable(s){
 return s.h&&categories.att.includes(s.out)&&s.segments.length
}
function distribution(rows){
 const seconds=rows.map(z=>Math.round((z.hit-z.at)*10)/10).sort((a,b)=>a-b)
 const n=seconds.length
 if(!n)return ''
 const median=(seconds[Math.floor(n/2)]+seconds[Math.floor((n-1)/2)])/2
 const counts=Object.keys(pathColors).map(k=>rows.filter(z=>z.out===k).length)
 const value=v=>v.toFixed(2).replace(/0$/,'')
 return '<div class="timeSummary"><span><b>'+n+'</b> '+(n===1?'swing':'swings')+'</span><span><b>'+value(median)+' s</b> median</span><span><b>'+(n===1?'—':value(seconds[0])+'–'+value(seconds.at(-1))+' s')+'</b> range</span></div>'+
 '<div class="outcomeKey">'+counts.map((n,i)=>'<span><i></i>'+n+' '+(n===1?['kill','returned','error']:['kills','returned','errors'])[i]+'</span>').join('')+'</div>'
}
