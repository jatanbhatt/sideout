import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const game=JSON.parse(read('tests/example.json'))
const labels=JSON.parse(read('app/api/room/labels.json'))
function load(owner=false) {
 const element={}
 const context={window:{SEED:{...labels,game:structuredClone(game),owner}},location:{origin:'https://example.org'},document:{getElementById:()=>element,addEventListener(){}}}
 const js=read('public/court.js')
 vm.runInNewContext(js.split('window.addEventListener')[0]+
  'cloud=[seed]; window.api={stats,filmRows,filmLinks,paint,seed,data,seasonTest(games){local=games;season=true;return data()}};})()',context)
 return {...context.window.api,element}
}
test('review suggests gaps and unclear contacts without changing the draft',()=>{
 const context={window:{SEED:{...labels,game}},location:{origin:'https://example.org'},document:{getElementById:()=>({})}}
 const js=read('public/court.js')
 vm.runInNewContext(js.split('document.addEventListener')[0]+'window.api={reviewItems,stillTimes};})()',context)
 const {reviewItems,stillTimes}=context.window.api
 const g={duration:30,rallies:[
  {t:1,events:[[3,'p1','s3'],[2,'?','p2']]},
  {t:7,w:'R',events:[[8,'?','u']]},
  {t:11,events:[[12,'p1','s2'],[13,'p2','u']]},
  {t:17,events:[[18,'p1','s1'],[23,'p2','d']]},
  {t:25,events:[[29.8,'p1','s3']]}
 ]}
 const before=structuredClone(g)
 assert.deepEqual(Array.from(reviewItems(g),x=>[x.i,x.time,x.reason]),[
  [0,2,'Unknown player'],[0,4,'Check after set'],[2,13,'Unclear action'],[3,19,'Check after set']
 ])
 assert.deepEqual(g,before)
 assert.equal(stillTimes(0,10)[0],0)
 assert.ok(stillTimes(10,10).every(t=>t>=0&&t<10))
})

test('hitting efficiency, set assists, passing grades and scoreboard',()=>{
 const {stats,filmRows}=load()
 const q=stats(game.rallies)
 assert.equal(q.att,5)
 assert.equal(q.hit,'.400')
 assert.equal(q.assists,3)
 assert.equal(q.pass.avg,'2.00')
 assert.equal(stats(game.rallies,'p1').hit,'—')
 assert.equal(filmRows(game).at(-1).after,'4–2')
})
test('the season excludes drafts, counts synced copies once and pools attempts',()=>{
 const {seasonTest}=load()
 const other={...game,id:'new',rallies:[game.rallies[0]]}
 const season=seasonTest([game,other,{...other,id:'draft',approved:false,status:'draft'}])
 assert.equal(season.rr.length,7)
 assert.equal(season.q.hit,'.500')
})
test('guest and owner layouts preserve role-specific controls and per-player film links',()=>{
 for(const owner of [false,true]){
  const {seed,element,paint}=load(owner)
  seed.reels=['p2']
  paint()
  const html=element.innerHTML
  assert.equal(html.includes('Mac connection'),owner)
  assert.equal(html.includes('Add game'),owner)
  assert(html.includes('Sideout home')&&html.includes('Build your own'))
  assert(html.includes('watch:finals:p2')&&html.includes('play:finals:p2'))
  assert(!html.includes('play:finals:p1'))
  assert(!/NaN|undefined/.test(html))
 }
})
