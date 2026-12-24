# Sideout

A volleyball film room for reviewing match and season stats, grading touches and jumping from the player table to video. The web app runs on [Vercel](https://sideout-vb.vercel.app/) with private Blob storage. An optional Mac helper analyzes footage and makes highlight reels.

## Try it with fictional data

Use Node.js 22.13+ on the 22 LTS line, or Node.js 24 LTS. From this repository's root run the following commands.

```sh
npm --prefix site ci
npm test
npm run demo
```

Open [the local demo](http://127.0.0.1:4188) and try the match table, filters, player details and season summary. Stop the server with Control-C. This demo uses six fictional rallies. It runs without production credentials and has no video files. Restart the demo after editing its source.

## Work on a change

**Ready PRs from anyone with write access can go live automatically.** See [agent instructions](AGENTS.md) and [how releases work](DEPLOYMENT.md) before opening a PR.

1. Pull the latest `main` and create a branch in this repository, for example `git switch -c feature/serve-chart`.
2. Use the demo to try your changes. Run the web and companion checks below. Use fictional data in screenshots.
3. Push your branch and open a **draft** PR into `main`. Resolve any conflicts while it is still a draft.
4. When ready to publish, choose **Ready for review**. For same-repository PRs from human collaborators with write or admin access, passing Sideout CI can trigger a cloud merge and production deployment without another click. This includes the owner.

A starting prompt for your own session follows.

> Work on this Sideout checkout. Ask me what I want to change, who should see it and what a successful result looks like. Wait for my answers. Use a feature branch and fictional data. Keep existing video links, role boundaries, calculations and phone layouts working. Run the relevant tests, show the changes and prepare a draft pull request. Keep it in draft until I ask to ship.

## Find the code

| Path | Purpose |
| --- | --- |
| `site/public/court.js` and `style.css` | Stats, player profiles, film controls and editing UI |
| `site/app/page.tsx` and `site/app/build/` | Sign-in and the public app builder |
| `site/app/api/` and `site/app/room-access.ts` | Match access, storage, video requests and permissions |
| `companion/` | Local video analysis, tagging and reel creation |
| `site/tests/` and `tests/` | Fictional sample and regression tests |
| `tools/` | Demo server |
| [`ops/sideout-merge/`](ops/sideout-merge/README.md) | Reference source and tests for the independently deployed merge service |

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
.venv/bin/python -m unittest discover -s tests -p '*_test.py' -v
.venv/bin/python companion/scorer.py
```

Open [the helper](http://127.0.0.1:18764) to add a test clip. Manual review works without a model. Automatic suggestions require a local Ollama server at `127.0.0.1:11546` with `qwen3-vl:8b-instruct`. Check each draft against the video before approving. Reel rendering uses the macOS Arial Bold font. The helper stores new files under the ignored `companion/games/` directory. Do not sync test clips to the team library.

## Review a YouTube match

Run `node tools/demo.mjs --owner` to try the owner controls with a fictional roster.
Choose **Add game → Stream and tag manually**, paste an individual video URL, and enter
match details. Playlist parameters and start offsets are ignored. Start playback
before marking rallies and touches. Use YouTube's own speed controls.

The browser saves drafts and approved matches in local storage on this origin.
Anyone using that browser profile with owner access could see the video ID.
Use **Remove browser copy** to clear a local match. On the hosted site,
**Sync stats** sends approved tags and the video ID to the private owner library.
The demo rejects writes to the library. Team access remains Finals-only.

YouTube supplies playback and timestamps for manual review. For AI suggestions and downloadable reels, use the Mac workflow below.

### Analyze one authorized YouTube recording on the Mac

Install the Mac helper dependencies above plus current versions of yt-dlp and
FFmpeg on PATH (for example, `brew install yt-dlp ffmpeg`). Start the existing
Ollama model on port 11546 and restart the updated helper. Use the helper at
http://127.0.0.1:18764 or the owner workspace. Choose **Add game → Analyze
YouTube on Mac**. Use only recordings you have permission to download and
process. Check the lineup, shirt descriptions, starting side and set changes.
Supply a video link, even when selecting a match from a playlist.

The helper retrieves one accessible recording up to 720p, without browser
cookies or account credentials. Allow local disk space for the source, converted
film and reels. The source ID stays in the ignored game directory, and the
temporary input is removed after conversion. The converted film remains on
the Mac. A repeat submission opens the existing Mac match by video ID.
A manual browser draft is separate and its annotations do not migrate.
Review suggestions before approval. Approving from the hosted owner workspace
uses the same automatic stats and reel sync as file uploads. If the video is
unavailable, use your original file or Studio export.

Run `.venv/bin/python tests/youtube_test.py` on macOS to exercise the import,
queue, scanner and reel workflow with generated footage and simulated model
responses. The test does not contact YouTube or Ollama.
