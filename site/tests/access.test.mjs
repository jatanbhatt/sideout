import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {access,checkPassword,configured,forTeam,grant,validPost} from '../app/room-access.ts'

const secret=()=>randomBytes(32).toString('hex')
const request=cookie=>new Request('https://example.org/api/room',{headers:{cookie}})
const session=role=>grant(role)['Set-Cookie'].split(';')[0]
const env=process.env
// A dedicated test process uses dummy values only. Never read production data.
env.SIDEOUT_COOKIE_KEY=secret()
env.SIDEOUT_TEAM_PASSWORD=secret()
env.SIDEOUT_OWNER_PASSWORD=secret()
env.BLOB_READ_WRITE_TOKEN='test-only'

test('missing storage or shared owner credentials lock the room',()=>{
 assert.equal(configured(),true)
 const cookie=session('team')
 delete env.BLOB_READ_WRITE_TOKEN
 assert.equal(access(request(cookie)),null)
 env.BLOB_READ_WRITE_TOKEN='test-only'
 env.SIDEOUT_OWNER_PASSWORD=env.SIDEOUT_TEAM_PASSWORD
 assert.equal(checkPassword(env.SIDEOUT_TEAM_PASSWORD),null)
 env.SIDEOUT_OWNER_PASSWORD=secret()
})
test('a team login cannot become an owner and password changes invalidate old sessions',()=>{
 const team=session('team'),owner=session('owner')
 assert.equal(access(request(team)),'team')
 assert.equal(access(request(team.replace('=team.','=owner.'))),null)
 assert.equal(access(request(owner)),'owner')
 env.SIDEOUT_TEAM_PASSWORD=secret()
 assert.equal(access(request(team)),null)
 assert.equal(access(request(owner)),'owner')
})
test('the team view removes player descriptions and internal fields',()=>{
 const g=forTeam({players:[{id:'a',name:'A',role:'Setter',look:'shirt'}],internal:'private'})
 assert.deepEqual(g.players,[{id:'a',name:'A',role:'Setter'}])
 assert(!Object.hasOwn(g,'internal'))
})
test('room actions require same-site JSON with the app header',()=>{
 const headers={'X-Sideout':'1','Content-Type':'application/json'}
 const post=()=>validPost(new Request('https://example.org/api/room',{method:'POST',headers}))
 assert.equal(post(),true)
 headers['Sec-Fetch-Site']='cross-site'
 assert.equal(post(),false)
 delete headers['Sec-Fetch-Site']
 delete headers['X-Sideout']
 assert.equal(post(),false)
})
