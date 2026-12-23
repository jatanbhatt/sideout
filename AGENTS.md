# Sideout contributor instructions

**For anyone with write access, marking a PR ready can publish it to [production](https://sideout-vb.vercel.app/) without another approval.** A PR opened ready, reopened ready or updated while ready can also ship. Read [DEPLOYMENT.md](DEPLOYMENT.md) before changing PR state.

1. Use the contributor's own GitHub identity. Branch from the current `origin/main` in `jatanbhatt/sideout`. Keep the PR in this repository and target `main`.
2. Use fictional match data. Keep footage, real stats, passwords, tokens, environment files and local project bindings out of commits. Use `npm run demo` for UI work.
3. Run `npm --prefix site ci` then `npm run build` with Node 24. For companion tests use Python 3.12 and the [README setup](README.md#optional-mac-helper). Run `npm --prefix ops/sideout-merge test` for merge service changes.
4. Default to a **draft** when asked to open a PR. If the PR is already ready, pushing a fix may release it. Keep work in draft until the user intends to ship. Resolve conflicts with the current `main` before marking ready.
5. When authorized to ship, mark the PR ready and check **Sideout CI → Web and companion tests**. A blocked Vercel preview is a separate status. Let the cloud service create the merge commit. Avoid pushing directly to `main`, changing commit authorship or running a manual Vercel deployment for a normal PR.
6. Confirm the PR merged, then check that the [production deployment](https://vercel.com/jatan6/sideout/deployments) for its merge SHA is Ready. Report checks, merge and deployment separately. If blocked, follow [the troubleshooting table](DEPLOYMENT.md#if-a-pr-stalls).

GitHub must confirm the PR author is a human with current write or admin access. This includes the owner. Forks and bots are excluded. Changes to `.github/workflows/ci.yml` need owner handling. [The merge service copy](ops/sideout-merge/README.md) is for inspection and testing. Only the owner deploys that project separately.
