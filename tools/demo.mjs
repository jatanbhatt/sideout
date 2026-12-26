import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const game=JSON.parse(read('site/tests/example.json'))
const labels=JSON.parse(read('site/app/api/room/labels.json'))
const owner=process.argv.includes('--owner')
const pages={
 '/':['text/html',read('companion/local.html').replace('Sideout · Mac','Sideout · Demo')],
 '/style.css':['text/css',read('site/public/style.css')],
 '/favicon.svg':['image/svg+xml',read('site/public/favicon.svg')],
 '/court.js':['text/javascript',read('site/public/court.js')],
 '/seed.js':['text/javascript','window.SEED='+JSON.stringify({...labels,game,owner})+';'],
 '/api/library':['application/json',JSON.stringify([game])],
 '/api/room':['application/json','{}'],
 '/build':['text/html','<p>The app builder is part of the full web build. <a href="/">Back to demo</a></p>']
}
const server=createServer((req,res)=>{
 if(req.method!=='GET'){res.writeHead(405);res.end();return}
 const path=req.url.split('?')[0]
 const page=Object.hasOwn(pages,path)?pages[path]:null
 if(!page){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':page[0]+'; charset=utf-8','Cache-Control':'no-store'})
 res.end(page[1])
})
server.listen(4188,'127.0.0.1',()=>console.log('Sample stats at http://127.0.0.1:4188 · no private data or video'))
