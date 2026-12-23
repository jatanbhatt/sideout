# Sideout

A volleyball film room for reviewing match and season stats, grading touches and jumping from the player table to video. The web app runs on [Vercel](https://sideout-film.vercel.app/) with private Blob storage. An optional Mac helper analyzes footage and makes highlight reels.

## Try it with fictional data

Use Node.js 22.13+ on the 22 LTS line, or Node.js 24 LTS. From this repository's root run the following commands.

```sh
npm --prefix site ci
npm test
npm run demo
```

Open [the local demo](http://127.0.0.1:4188) and try the match table, filters, player details and season summary. Stop the server with Control-C. This demo uses six fictional rallies. It runs without production credentials and has no video files. Restart the demo after editing its source.

## Work on a change

1. Clone the private repository using your own GitHub account. Create a branch such as `git switch -c feature/serve-chart`.
2. Open that folder in Codex. Describe the change, use the demo for feedback and run the tests.
3. Push the branch and open a pull request into `main`. Include a screenshot with fictional data for layout changes.
4. Have the owner review and merge. Vercel runs the tests and deploys successful builds of `main`. Check the deployment using the [release guide](DEPLOYMENT.md).

A starting prompt for your own session follows.

> Work on this Sideout checkout. Ask me what I want to change, who should see it and what a successful result looks like. Wait for my answers. Use a feature branch and fictional data. Keep existing video links, role boundaries, calculations and phone layouts working. Run the relevant tests, show the changes and prepare a pull request. Leave production alone.

## Find the code

| Path | Purpose |
| --- | --- |
| `site/public/court.js` and `style.css` | Stats, player profiles, film controls and editing UI |
| `site/app/page.tsx` and `site/app/build/` | Sign-in and the public app builder |
| `site/app/api/` and `site/app/room-access.ts` | Match access, storage, video requests and permissions |
| `companion/` | Local video analysis, tagging and reel creation |
| `site/tests/` and `tests/` | Fictional sample and regression tests |
| `tools/` | Demo server |

For the full framework build, run these from the root.

```sh
npm --prefix site ci
npm run typecheck
npm run build
```

The full app expects the existing private library and server configuration. A fresh install has neither. Use the demo for UI work. The repository contains fictional data. Real match data and videos live in private storage. Keep personal data, local caches, exports, credentials and videos out of commits. Check the staged diff before pushing.

## Optional Mac helper

Use Python 3.12. Stop any other Sideout helper on port 18764 first. The helper reads the fictional roster by default. Test with footage you have permission to use.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r companion/requirements.txt
.venv/bin/python tests/companion_test.py
.venv/bin/python companion/scorer.py
```

Open [the helper](http://127.0.0.1:18764) to add a test clip. Manual review works without a model. Automatic suggestions require a local Ollama server at `127.0.0.1:11546` with `qwen3-vl:8b-instruct`. Check each draft against the video before approving. Reel rendering uses the macOS Arial Bold font. The helper stores new files under the ignored `companion/games/` directory. Do not sync test clips to the team library.
