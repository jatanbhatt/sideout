# Sideout merge service

This is a credential-free copy of the code deployed independently to [sideout-merge](https://vercel.com/jatan6/sideout-merge). The [release guide](../../DEPLOYMENT.md) explains who can ship and why this service exists. The app's Vercel build excludes `ops/`. A push to this repository does **not** deploy the merge service.

| File | Responsibility |
| --- | --- |
| [api/merge.mjs](api/merge.mjs) | Verify the GitHub signature over the original body, handle pings and call the GitHub API |
| [lib/policy.mjs](lib/policy.mjs) | Check current GitHub write access, repository and user IDs, workflow, revisions, job results and PR state before requesting a merge |
| [tests/merge.test.mjs](tests/merge.test.mjs) | Exercise the decision logic with fixtures and a simulated GitHub API |

Run `npm --prefix ops/sideout-merge test` from the repo root with Node 24. The tests require no credentials. The service depends on the workflow ID, path, job name and step names in [Sideout CI](../../.github/workflows/ci.yml). Coordinate any changes to those with the owner.

## Owner operations

The [repository webhook](https://github.com/jatanbhatt/sideout/settings/hooks/728667046) sends `workflow_run` events as JSON over HTTPS to `https://sideout-merge.vercel.app/api/merge`. Disable that webhook to pause automatic merging. Eligibility follows GitHub access automatically, including the owner and future collaborators. Grant write access only to people trusted with production. The service checks each human PR author’s login and numeric ID against GitHub’s permission response immediately before merging. Read-only, revoked, unverified and bot accounts cannot auto-merge. Revoke the dedicated token in GitHub to remove the service's write access.

Store these **production secrets only in the isolated merge project**. Never copy values into the app, a PR, CI, logs or an agent prompt.

| Variable | Owner configuration |
| --- | --- |
| `SIDEOUT_MERGE_TOKEN` | Fine-grained token for `jatanbhatt/sideout` only. Contents read/write, Actions read and Pull requests read. The original token expires December 22, 2027. Rotate before expiry. |
| `SIDEOUT_HOOK_KEY` | Random webhook signing secret matching GitHub's webhook setting. Use at least 48 characters. Rotate both ends together. |

For a service update, the owner reviews the changes and copies the reviewed service files to the separate owner-controlled deployment directory. Keep the project unlinked from the shared Git repository. Verify `vercel whoami` and `vercel project inspect sideout-merge --scope jatan6` before deploying. Run the following **from the separate service directory**, including after rotating credentials.

```sh
npm test
vercel link --project sideout-merge --scope jatan6 --yes
vercel deploy --prod --scope jatan6
gh api --hostname github.com repos/jatanbhatt/sideout/hooks/728667046/pings -X POST
```

## Diagnostics

Check the latest GitHub delivery's event, response body and status. A signed ping returning `ready` verifies identity and permission lookup for the owner. It does not exercise the merge write. An actual release requires a merged PR and a successful production deployment for its merge SHA.

| Result | Meaning |
| --- | --- |
| `ignored` | Not a qualifying successful PR completion. Expected for pushes, manual dispatch and other events. |
| `ineligible` / `pull request changed` | Check the PR's author, repository, ready state, mergeability and source and base revisions. |
| `insufficient access` | Check the PR author’s current write or admin access and confirm the GitHub identity still matches. |
| `base changed` / `superseded` | Update the branch if needed and check the latest PR run. |
| `workflow changed` / `missing checks` | Inspect the workflow file and required job steps before proceeding. |
| `denied` / `awaiting credential` / `identity` / GitHub API error | Check the webhook signature settings, credential expiry, owner and repository permissions. Redeploy the service after any secret change. |
| `merged` | Check the resulting merge commit and the app's production deployment. |

The webhook does not poll. After correcting a transient issue, rerun the existing PR checks. A manual workflow dispatch is ignored by design.
