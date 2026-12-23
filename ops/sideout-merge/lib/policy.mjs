// Only GitHub's signed workflow completion event can reach the merge path.
export const repository = 'jatanbhatt/sideout'
export const repoId = 1507612073
export const ownerId = 28418458
export const michaelId = 372450968
const workflowId = 464737394
const workflowFile = '.github/workflows/ci.yml'
const validSha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value)
const validId = value => Number.isSafeInteger(value) && value > 0
const sameRepo = repo => repo?.id === repoId && repo.full_name === repository

export function candidate(payload) {
  const run = payload?.workflow_run
  if (payload?.action !== 'completed' || !sameRepo(payload.repository) ||
      run?.workflow_id !== workflowId || run.path !== workflowFile ||
      run.event !== 'pull_request' || run.status !== 'completed' || run.conclusion !== 'success' ||
      !validId(run.id) || !validId(run.run_attempt) || !validSha(run.head_sha) ||
      !sameRepo(run.head_repository) || run.pull_requests?.length !== 1) return null
  const [link] = run.pull_requests
  if (!validId(link?.number) || link.base?.ref !== 'main' || link.base.repo?.id !== repoId ||
      link.head?.repo?.id !== repoId || link.head.sha !== run.head_sha ||
      !validSha(link.base.sha)) return null
  return {number:link.number, base:link.base.sha, head:run.head_sha, id:run.id, attempt:run.run_attempt}
}

export function eligible(pr, c) {
  return pr?.number === c.number && pr.state === 'open' && pr.draft === false &&
    pr.merged === false && pr.user?.id === michaelId && pr.user.login === 'mgmmavely' &&
    sameRepo(pr.base?.repo) && sameRepo(pr.head?.repo) &&
    pr.base.ref === 'main' && pr.base.sha === c.base && pr.head.sha === c.head &&
    pr.head.ref !== 'main' && pr.mergeable === true &&
    ['clean','unstable'].includes(pr.mergeable_state)
}

export async function identity(api) {
  const [user,repo] = await Promise.all([api('/user'),api('')])
  if (user.id !== ownerId || user.login !== 'jatanbhatt' || !sameRepo(repo) ||
      repo.private !== true || repo.default_branch !== 'main' || !repo.allow_merge_commit)
    throw new Error('identity')
}

export async function evaluate(c, api) {
  const path = '/pulls/' + c.number
  const pr = await api(path)
  if (!eligible(pr,c)) return 'ineligible'
  const file = '/contents/' + workflowFile + '?ref='
  const [_,main,baseCI,headCI,runs,jobs] = await Promise.all([
    identity(api), api('/git/ref/heads/main'), api(file+c.base), api(file+c.head),
    api('/actions/workflows/'+workflowId+'/runs?event=pull_request&head_sha='+c.head+'&per_page=20'),
    api('/actions/runs/'+c.id+'/attempts/'+c.attempt+'/jobs')
  ])
  if (main.object?.sha !== c.base) return 'base changed'
  if (!validSha(baseCI.sha) || baseCI.sha !== headCI.sha) return 'workflow changed'
  const latest = runs.workflow_runs.find(run => run.pull_requests?.some(p=>p.number===c.number))
  if (latest?.id !== c.id || latest.run_attempt !== c.attempt ||
      latest.head_sha !== c.head || latest.conclusion !== 'success' || latest.status !== 'completed')
    return 'superseded'
  const job = jobs.jobs.find(j=>j.name==='Web and companion tests')
  if (job?.conclusion !== 'success' || !['Test stats and permissions, type-check and build','Test companion']
      .every(name=>job.steps?.some(s=>s.name===name && s.conclusion==='success'))) return 'missing checks'
  // Recheck after fetching CI, then require GitHub to match the tested tip atomically.
  if (!eligible(await api(path),c)) return 'pull request changed'
  const merged = await api(path+'/merge',{merge_method:'merge',sha:c.head})
  if (!merged.merged || !validSha(merged.sha)) throw new Error('merge declined')
  return 'merged'
}
