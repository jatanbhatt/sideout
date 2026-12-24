import {createHmac,timingSafeEqual} from 'node:crypto'
import {canPublish,repository,repoId,candidate,evaluate,identity} from '../lib/policy.mjs'

function reply(result,status=200) {
  return Response.json({result},{status,headers:{'Cache-Control':'no-store'}})
}

function github(token) {
  return async (path,body) => {
    const route=path==='/user'?path:'/repos/'+repository+path
    const response=await fetch('https://api.github.com'+route,{
      method:body?'PUT':'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500),
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
        'User-Agent':'Sideout-merge','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    })
    if (response.status===404 && path.startsWith('/collaborators/')) return null
    if (!response.ok) throw new Error('github '+response.status)
    return response.json()
  }
}

export default {
  async fetch(req) {
    if(req.method!=='POST') return reply('method',405)
    const key=process.env.SIDEOUT_HOOK_KEY
    const signature=req.headers.get('x-hub-signature-256')
    if (!key || key.length<48 || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return reply('denied',401)
    const raw=Buffer.from(await req.arrayBuffer())
    if(!timingSafeEqual(createHmac('sha256',key).update(raw).digest(),Buffer.from(signature.slice(7),'hex')))
      return reply('denied',401)
    let payload
    try { payload=JSON.parse(raw.toString('utf8')) } catch { return reply('invalid',400) }
    if (payload?.repository?.id !== repoId || payload.repository.full_name !== repository) return reply('ignored')
    const event=req.headers.get('x-github-event')
    const token=process.env.SIDEOUT_MERGE_TOKEN
    try {
      if (event==='ping') {
        if (!token) return reply('awaiting credential',503)
        const api=github(token)
        const [owner]=await Promise.all([identity(api),api('/pulls?state=open&per_page=1'),api('/actions/workflows/464737394'),api('/git/ref/heads/main')])
        if (!await canPublish(owner,api)) throw new Error('identity')
        return reply('ready')
      }
      if (event!=='workflow_run') return reply('ignored')
      const c=candidate(payload)
      if (!c) return reply('ignored')
      if (!token) return reply('awaiting credential',503)
      const result=await evaluate(c,github(token))
      console.info('Sideout PR',c.number,'run',c.id,result)
      return reply(result)
    } catch(error) {
      const reason=/^(github [0-9]{3}|identity|merge declined)$/.test(error.message)?error.message:'service unavailable'
      console.error('Sideout merge check',reason)
      return reply(reason,502)
    }
  }
}
