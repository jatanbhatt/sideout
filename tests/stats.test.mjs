import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const game=JSON.parse(read('tests/example.json'))
const labels=JSON.parse(read('site/app/api/room/labels.json'))
function load(owner=false) {
 const element={}
 const context={window:{SEED:{...labels,game:structuredClone(game),owner}},location:{origin:'https://example.org'},document:{getElementById:()=>element,addEventListener(){}}}
 const js=read('site/public/court.js')
 vm.runInNewContext(js.split('window.addEventListener')[0]+
  'cloud=[seed]; window.api={stats,filmRows,filmLinks,paint,seed,data,seasonTest(games){local=games;season=true;return data()}};})()',context)
 return {...context.window.api,element}
}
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
