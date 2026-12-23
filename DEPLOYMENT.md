# Sideout on Vercel

[Team film room](https://sideout-vb.vercel.app/) · [Vercel project](https://vercel.com/jatan6/sideout) · [Deployments](https://vercel.com/jatan6/sideout/deployments)

The Next.js project uses the `site` directory, the default Next.js build settings and a private Vercel Blob store. The optional Mac companion handles video analysis and reel creation. Watching synced film does not require a running Mac.

## How collaborators ship a change

**Ready means eligible to publish.** Open a draft PR from a branch in `jatanbhatt/sideout` to `main`. Keep it in draft while iterating. When the change is ready for the team, mark it **Ready for review**. No separate approval from Jatan is required for an eligible PR. Opening or reopening a ready PR or pushing to it also starts this process.

1. [Sideout CI](.github/workflows/ci.yml) runs the Next.js build, web tests and Python companion tests on GitHub. Check [Web and companion tests](https://github.com/jatanbhatt/sideout/actions/workflows/ci.yml). A Vercel preview can be blocked even when this job passes.
2. GitHub sends a signed `workflow_run` event to the separate [sideout-merge project](https://vercel.com/jatan6/sideout-merge). Only a successful **pull request** run can trigger a merge. A manual run or a push to `main` cannot trigger one.
3. The service checks the human PR author, repository, target, draft status and mergeability. It compares the tested revisions with the current PR and `main`, checks that the workflow file matches `main`, and verifies the latest run and required test steps. Immediately before requesting a merge of the tested commit, it rechecks the PR and [looks up the author’s current repository permission](https://docs.github.com/en/rest/collaborators/collaborators#get-repository-permissions-for-a-user). The GitHub user ID and login must match the PR author, with write or admin access. If GitHub cannot confirm access, the PR stays open.
4. GitHub creates a **merge commit** under the authorized owner account, `jatanbhatt`. The contributor's original commits keep their attribution. Vercel watches `main` and starts the production build automatically. No Mac or manual deploy command is needed.
5. Confirm the merge SHA on GitHub and find that SHA in [Vercel deployments](https://vercel.com/jatan6/sideout/deployments). Wait for **Ready** and check the [team URL](https://sideout-vb.vercel.app/). A green PR check alone does not verify release.

The `main` GitHub Actions run and Vercel production build run independently. Vercel runs the web tests again before publishing. The automatic merge policy applies to the service only. It does not enforce branch protection against direct pushes or manual merges.

## Why the two projects exist

- **GitHub Free.** [Native auto-merge](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/automatically-merging-a-pull-request) on a private repository requires a paid GitHub plan. This setup keeps the repository private and uses the existing CI results.
- **Vercel Hobby.** [Private repository deployments](https://vercel.com/docs/deployments/troubleshoot-project-collaboration) depend on the deploying commit author matching the team owner. An owner-authorized merge commit lets the normal Git integration deploy the change. A bot-authored commit or a merge by another contributor can leave production unchanged.
- **Credential isolation.** The app deploys from `site/`. The webhook service runs in a separate project without a Git connection. Neither the app nor PR jobs receive its owner credential. Merging edits to [the service source in this repo](ops/sideout-merge/README.md) does not update the live policy. Jatan reviews and deploys that service separately.
- **Trust.** A ready PR can change code that has access to the production team library. Granting write access also enables automatic releases for that person, including future collaborators. Removing write access ends eligibility without a service redeploy. The owner qualifies too. Bots, forks and pending invitations do not qualify. Keep sensitive changes in draft while arranging any additional review.

## If a PR stalls

| What you see | What to do |
| --- | --- |
| Draft, conflicts or no PR run | Resolve conflicts with current `main` and push. [GitHub skips PR runs with conflicts](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request). Drafts can pass CI without merging. |
| Blocked Vercel preview | Check the independent **Sideout CI** job. If it failed, fix its first failing step. A blocked preview alone does not prevent an eligible merge. |
| Green CI but no merge | Check author, same-repo branch, ready state, latest commit, current base and unchanged `.github/workflows/ci.yml`. If `main` advanced, update the branch and push. For a transient failure, rerun the PR's existing checks. |
| Workflow edits, fork or ineligible author | Ask Jatan to handle the merge. Keep the original contributor attribution. |
| Still waiting | The owner can inspect [webhook deliveries](https://github.com/jatanbhatt/sideout/settings/hooks/728667046) and the [service response](ops/sideout-merge/README.md#diagnostics). HTTP 200 can mean the event was ignored. |
| Merged but site unchanged | Check the merge SHA, author and production build logs. A failed build leaves the previous deployment live. |

## Local checks and owner fallback

Run these checks from the repository root with Node 24 and npm.

```sh
npm --prefix site ci
npm test
npm run typecheck
npm run build
```

Each Vercel build runs the stats and UI regression tests before compiling Next.js. A failed build leaves the previous deployment active. The companion test is separate. Follow the Python setup in the [README](README.md).

For the app only, if the Git integration is unavailable, the owner can check out the reviewed main commit, make sure the tree is clean, and run the following from the repository root.

```sh
vercel whoami
vercel link --project sideout --scope jatan6 --yes
vercel deploy --prod --scope jatan6
```

After releasing, open the team URL in a private browser. Check that the password gate appears, that the team can seek in the full game and play highlights, and that signing out locks the stats again. Check the owner library separately. To roll back code, select the previous working deployment in the Vercel dashboard and choose Instant Rollback. A code rollback leaves uploaded files and credentials unchanged.

## Private data

Only production has access to the team library. Unconfigured previews show the sign-in page. Use the fictional local demo when working on the stats screens.

| Production variable | Purpose |
| --- | --- |
| `SIDEOUT_TEAM_PASSWORD` | Shared read-only access to the finals |
| `SIDEOUT_OWNER_PASSWORD` | Separate owner password of at least 20 characters |
| `SIDEOUT_COOKIE_KEY` | Random signing key, at least 48 characters |
| `BLOB_READ_WRITE_TOKEN` | Supplied by the private Blob store integration |

Manage secrets in the project settings. Redeploy after a change. Changing a password invalidates that role’s existing sessions. Rotating the signing key signs everyone out. Only grant repository write access to people you trust with production changes. Review code that reads credentials or serves private data before merging.

The initial match lives at `games/finals.json` with its rally times. Player reels use `reels/{gameId}/{version}/{playerId}.mp4`. The annotated game uses `reels/finals/annotated1/full.mp4`. The owner can import reviewed games and upload video directly to Blob. Additional matches stay in the owner library until team access is explicitly extended. Replacing a game can leave older versions in storage. Keep offline backups and check storage and transfer usage before adding games.

The owner can use **Mac connection** on the team URL or export a reviewed game from the local helper and choose **Import game**. The helper accepts both the production address and the earlier sideout-film.vercel.app link. If the domain changes, update the origin in `companion/scorer.py` and local links in `site/public/court.js`, then restart the helper.

The earlier ChatGPT Sites source is preserved in the `sites-v12` tag. Its library and deployments are independent.
