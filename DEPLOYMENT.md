# Sideout on Vercel

[Team film room](https://sideout-vb.vercel.app/) · [Vercel project](https://vercel.com/jatan6/sideout) · [Deployments](https://vercel.com/jatan6/sideout/deployments)

The Next.js project uses the `site` directory, the default Next.js build settings and a private Vercel Blob store. The optional Mac companion handles video analysis and reel creation. Watching synced film does not require a running Mac.

## Pull requests

[Sideout CI](https://github.com/jatanbhatt/sideout/actions/workflows/ci.yml) runs on pull requests into `main`, pushes to `main` and manual runs. It checks the web tests, Next.js production build and Python companion using fictional data on a GitHub-hosted runner. It needs no Vercel credentials. GitHub skips pull request runs while there are merge conflicts. Update your branch with `main`, resolve conflicts and push again.

Check **Web and companion tests** in the pull request. The Vercel preview status is separate and may be blocked for another contributor. GitHub permissions and branch rules control who can merge. On this unprotected branch the checks are advisory. The Vercel build independently runs the web tests before it publishes.

## Release

Vercel watches the private repository. A push or merge to `main` triggers a production build. Friends can submit pull requests on GitHub. On the [Hobby plan](https://vercel.com/docs/deployments/troubleshoot-project-collaboration), the deploying commit author must own the Vercel team. Have the owner review changes and create the merge commit using their linked GitHub account. Check the commit author and the Vercel deployment status, especially when a contributor authored the last commit.

Run these checks from the repository root with Node 24 and npm.

```sh
npm --prefix site ci
npm test
npm run typecheck
npm run build
```

Each Vercel build runs the stats and UI regression tests before compiling Next.js. A failed build leaves the previous deployment active. The companion test is separate. Follow the Python setup in the [README](README.md).

If the Git integration is unavailable, check out the reviewed main commit, make sure the tree is clean, and run the following from the repository root.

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
