import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const game=JSON.parse(read('tests/example.json'))
const labels=JSON.parse(read('site/app/api/room/labels.json'))
function load(owner=false) {
 const element={}
 const context={crypto:globalThis.crypto,localStorage:{setItem(){}},URL,window:{SEED:{...labels,game:structuredClone(game),owner}},location:{origin:'https://example.org'},document:{getElementById:()=>element,addEventListener(){}}}
 const js=read('site/public/court.js')
 vm.runInNewContext(js.split('window.addEventListener')[0]+
  'cloud=[seed]; window.api={youtubeId,linkedGame,games,saveStream,forgetStream,stats,filmRows,filmLinks,paint,seed,data,seasonTest(games){local=games;season=true;return data()}};})()',context)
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
test('YouTube links isolate one match and reject lookalike hosts and playlist-only URLs',()=>{
 const {youtubeId}=load(true)
 for(const path of ['youtu.be/abcdefghijk?t=22','www.youtube.com/watch?v=abcdefghijk&list=PLexample&index=2','m.youtube.com/shorts/abcdefghijk']){
  assert.equal(youtubeId('https://'+path),'abcdefghijk')
 }
 for(const path of ['youtube.com.example/watch?v=abcdefghijk','youtube.com/playlist?list=PLexample','youtu.be/bad','youtube.com/watch?v=abcd%22efghijk']){
  assert.throws(()=>youtubeId('https://'+path))
 }
})
test('stream drafts deduplicate, stay out of season totals and can be removed',()=>{
 const {linkedGame,games,saveStream,forgetStream,seasonTest}=load(true)
 const match=linkedGame({date:'2026-12-01',players:game.players},'abcdefghijk')
 assert.equal(linkedGame({},'abcdefghijk'),match)
 assert.equal(games().length,2)
 assert.equal(seasonTest([]).gs.length,1)
 saveStream({...match,approved:true,status:'saved'})
 assert.equal(seasonTest([]).gs.length,2)
 forgetStream(match.id)
 assert.equal(games().length,1)
})
