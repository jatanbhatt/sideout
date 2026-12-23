# Sideout

A volleyball film room for reviewing match and season stats, grading touches and jumping from the player table to video. The web app runs on [ChatGPT Sites](https://sideout.jadekid512.chatgpt.site/). An optional Mac helper analyzes footage and makes highlight reels.

## Try it with fictional data

Use Node.js 22.13+ on the 22 LTS line, or Node.js 24 LTS. From this repository's root run the following commands.

```sh
npm test
npm run demo
```

Open [the local demo](http://127.0.0.1:4188) and try the match table, filters, player details and season summary. Stop the server with Control-C. This demo uses six fictional rallies. It runs without installation or sign-in and has no video files. Restart the demo after editing its source.

## Work on a change

1. Clone the private repository using your own GitHub account. Create a branch such as `git switch -c feature/serve-chart`.
2. Open that folder in Codex. Describe the change, use the demo for feedback and run the tests.
3. Push the branch and open a pull request into `main`. Include a screenshot with fictional data for layout changes.
4. Review and merge. The Site owner publishes the reviewed web changes using the [release guide](DEPLOYMENT.md). A merge leaves the live site unchanged.

A starting prompt for your own session follows.

> Work on this Sideout checkout. Ask me what I want to change, who should see it and what a successful result looks like. Wait for my answers. Use a feature branch and fictional data. Keep existing video links, role boundaries, calculations and phone layouts working. Run the relevant tests, show the changes and prepare a pull request. Leave production alone.

## Find the code

| Path | Purpose |
| --- | --- |
| `site/public/court.js` and `style.css` | Stats, player profiles, film controls and editing UI |
| `site/app/page.tsx` and `site/app/build/` | Sign-in and the public app builder |
| `site/app/api/` and `site/app/room-access.ts` | Match access, storage, video requests and permissions |
| `companion/` | Local video analysis, tagging and reel creation |
| `tests/` | Fictional sample and regression tests |
| `tools/` | Demo server and release preparation |

For the full framework build, run these from the root.

```sh
npm --prefix site ci
npm run typecheck
npm run build
```

The full app expects the existing private library and server configuration. A fresh install has neither. Use the demo for UI work. The repository contains a placeholder Site binding, no original footage, and no actual roster or match timing table. Keep personal data, local caches, exports, credentials and videos out of commits. Check the staged diff before pushing.

## Optional Mac helper

Use Python 3.12. Stop any other Sideout helper on port 18764 first. The helper reads the fictional roster by default. Test with footage you have permission to use.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r companion/requirements.txt
.venv/bin/python tests/companion_test.py
.venv/bin/python companion/scorer.py
```

Open [the helper](http://127.0.0.1:18764) to add a test clip. Manual review works without a model. Automatic suggestions require a local Ollama server at `127.0.0.1:11546` with `qwen3-vl:8b-instruct`. Check each draft against the video before approving. Reel rendering uses the macOS Arial Bold font. The helper stores new files under the ignored `companion/games/` directory. Do not sync test clips to the team Site.

## Review a YouTube match

Run `node tools/demo.mjs --owner` to try the owner controls with a fictional roster.
Choose **Add game → YouTube link**, paste an individual video URL, and enter
match details. Playlist parameters and start offsets are ignored. Start playback
before marking rallies and touches. Use YouTube's own speed controls.

The browser saves drafts and approved matches in local storage on this origin.
Anyone using that browser profile with owner access could see the video ID.
Use **Remove browser copy** to clear a local match. On the hosted site,
**Sync stats** sends approved tags and the video ID to the private owner library.
The demo rejects writes to the library. Team access remains Finals-only.

YouTube supplies playback and timestamps for manual review. Automatic tagging
and downloadable highlight generation still require the Mac video-file workflow.
