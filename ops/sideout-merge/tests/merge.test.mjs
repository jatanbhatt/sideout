import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {candidate,eligible,evaluate} from '../lib/policy.mjs'
import service from '../api/merge.mjs'

const repo={id:1507612073,full_name:'jatanbhatt/sideout',private:true,allow_merge_commit:true,default_branch:'main'}
const sha='a'.repeat(40), base='b'.repeat(40), file='c'.repeat(40)
const pr={state:'open',draft:false,number:21,mergeable:true,mergeable_state:'unstable',merged:false,
 user:{id:372450968,login:'mgmmavely',type:'User'},base:{repo,ref:'main',sha:base},head:{repo,ref:'feature',sha}}
const run={id:100,run_attempt:1,workflow_id:464737394,path:'.github/workflows/ci.yml',head_sha:sha,
 head_repository:repo,event:'pull_request',status:'completed',conclusion:'success',pull_requests:[pr]}
const payload={workflow_run:run,action:'completed',repository:repo}
const c=candidate(payload)
const steps=['Test stats and permissions, type-check and build','Test companion'].map(name=>({name,conclusion:'success'}))
function stub(options={}){
 const writes=[]
 const author=options.pr?.user??pr.user
 let reads=0
 const api=async(path,body)=>{
  if(body){
   writes.push([path,body])
   return {merged:true,sha:'d'.repeat(40)}
  }
  if(path==='')return repo
  if(path==='/user')return {id:28418458,login:'jatanbhatt',...options.user}
  if(path==='/pulls/21')return {...pr,...options.pr,...(reads++?options.last:{})}
  if(path==='/collaborators/'+author.login+'/permission'){
   if(options.lookupError)throw Error('github 403')
   return 'access' in options?options.access:{permission:'write',user:author}
  }
  if(path==='/git/ref/heads/main')return {object:{sha:options.base??base}}
  if(path.startsWith('/contents/'))return {sha:path.endsWith(sha)?(options.file??file):file}
  if(path.startsWith('/actions/workflows/'))return {workflow_runs:[{...run,...options.run}]}
  if(path.endsWith('/attempts/1/jobs'))return {jobs:[{name:'Web and companion tests',conclusion:'success',steps:options.steps??steps}]}
  throw Error('unexpected route')
 }
 return {api,writes}
}
test('only successful Sideout PR workflow completions qualify',()=>{
 assert.equal(c.head,sha)
 for(const change of [{id:0},{workflow_id:4},{status:'queued'},{conclusion:'failure'},{event:'push'},
    {event:'workflow_dispatch'},{head_sha:base},{head_repository:{id:2}},{pull_requests:[]}]){
   assert.equal(candidate({...payload,workflow_run:{...run,...change}}),null)
 }
})
test('human author, same repo, main, ready and mergeable',()=>{
 assert.ok(eligible(pr,c))
 for(const change of [{user:null},{user:{...pr.user,type:'Bot'}},{user:{...pr.user,login:'../admin'}},{draft:true},{state:'closed'},{merged:true},
  {head:{...pr.head,repo:{id:3}}},{base:{...pr.base,ref:'dev'}},{mergeable:false},
  {mergeable_state:'dirty'},{mergeable_state:'blocked'}]) assert.equal(eligible({...pr,...change},c),false)
})
test('one real merge method tied to the exact passing commit, even with blocked preview',async()=>{
 const {api,writes}=stub()
 assert.equal(await evaluate(c,api),'merged')
 assert.deepEqual(writes,[['/pulls/21/merge',{merge_method:'merge',sha}]])
})
test('no write on changed branch, draft, stale run, modified CI or skipped tests',async()=>{
 for(const option of [{base:sha},{last:{draft:true}},{last:{head:{...pr.head,sha:file}}},
  {pr:{merged:true}},{file:base},{steps:steps.slice(0,1)},{run:{run_attempt:2}},{run:{conclusion:'cancelled'}}]){
  const {api,writes}=stub(option)
  assert.notEqual(await evaluate(c,api),'merged')
  assert.equal(writes.length,0)
 }
})
test('wrong owner cannot merge',async()=>{
 const {api,writes}=stub({user:{id:1}})
 await assert.rejects(evaluate(c,api),/identity/)
 assert.equal(writes.length,0)
})
test('unsigned or modified requests fail, pushes are ignored',async()=>{
 process.env.SIDEOUT_HOOK_KEY='x'.repeat(64)
 delete process.env.SIDEOUT_MERGE_TOKEN
 const body=JSON.stringify({...payload,workflow_run:{...run,event:'push'}})
 const signature='sha256='+createHmac('sha256',process.env.SIDEOUT_HOOK_KEY).update(body).digest('hex')
 const send=(data,sig)=>service.fetch(new Request('https://example.org/api/merge',{method:'POST',body:data,
 headers:{'x-github-event':'workflow_run','x-hub-signature-256':sig}}))
 assert.equal((await send(body,'')).status,401)
 assert.equal((await send(body+' ',signature)).status,401)
 assert.equal((await (await send(body,signature)).json()).result,'ignored')
})

test('a new writer and the owner can merge without an allowlist update',async()=>{
 for(const [user,permission] of [
  [{type:'User',id:303,login:'new-teammate'},'write'],
  [{type:'User',id:28418458,login:'jatanbhatt'},'admin']
 ]){
  const {api,writes}=stub({pr:{user},access:{user,permission}})
  assert.equal(await evaluate(c,api),'merged')
  assert.equal(writes.length,1)
 }
})
test('no merge for missing, downgraded or mismatched GitHub permissions',async()=>{
 const user=pr.user
 for(const access of [null,{},...['read','none','triage','unknown'].map(permission=>({user,permission})),
    {permission:'write',user:{...user,id:9}},{permission:'admin',user:{...user,login:'other'}},
    {permission:'write',user:{...user,type:'Bot'}}]){
  const {api,writes}=stub({access})
  assert.equal(await evaluate(c,api),'insufficient access')
  assert.equal(writes.length,0)
 }
})
test('permission errors and a change of author prevent the merge',async()=>{
 const failed=stub({lookupError:true})
 await assert.rejects(evaluate(c,failed.api),/github 403/)
 assert.equal(failed.writes.length,0)
 const changed=stub({last:{user:{...pr.user,id:33}}})
 assert.equal(await evaluate(c,changed.api),'pull request changed')
 assert.equal(changed.writes.length,0)
})
