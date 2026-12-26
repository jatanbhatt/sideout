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

## Audit attack detection offline

Run from the repo root with companion dependencies installed. Use a scan cache and
a separately reviewed copy of the **same film**, with the same start time and
player IDs. Keep both files and the report outside version control.

```sh
.venv/bin/python companion/attack_audit.py private/segments.json private/reviewed.json --tolerance 0.5
```

This read-only command compares cached model output and the current rally
assembler against the same reference. No video decoding or model calls are
needed. It pairs all contacts chronologically within the tolerance in seconds,
maximizing the number of pairs and then minimizing timing differences. Each
contact can match once. Excluded reference rallies are omitted. Remove their
corresponding predictions before interpreting extra detections on trimmed data.

An attack is a kill, returned attack or attack error. Precision divides matched
attacks by predicted attacks. Recall divides them by reviewed attacks. A match
can still have the wrong outcome or player. Per-player counts use the reference
identity. Discrepancies list seconds, player ID and action for both sides, with
null for missing contacts. Inspect those moments before changing tags.

An incomplete reference measures agreement only. Extra predictions can be
genuine missed tags. Use fully reviewed matches held out from tuning to
estimate accuracy.

### Review uncertain attacks locally

The audit also accepts a reviewed .sideout export as its second argument.
Preview the queue from a scan folder containing game.json and segments.json.
Add --run to sample film.mp4 at 9 fps with the local vision model.

```sh
.venv/bin/python companion/attack_review.py private/scan
.venv/bin/python companion/attack_review.py private/scan --run --limit 4
.venv/bin/python companion/attack_review.py private/scan --run --at 42.5 91
```

The queue prioritizes unclear contacts after sets, gaps after sets and quick
attacks, using only scan events and court settings. A gap is an estimated
time to inspect. Short intervals alone never remove a contact. Windows stop
at set boundaries. Each JSON line describes one window and, with --run,
a suggestion with separate contact and outcome fields. An attack can have
an uncertain outcome. Other contacts have a null outcome. Check the film
before accepting any suggestion. Nothing is written to the game or scan.
Keep the output private. Inference defaults to four windows to bound cost.

A five to ten second gap from a free ball to a dig within a set also queues
a short window before the dig. Inspect the film to find the actual contact.
For a separate assisted benchmark, pass `--decisions private/decisions.json`
to attack_audit.py. Use a JSON array such as `[[12.3,"h"],[28,"e"]]`.
Only enter reviewed attacks (h returned, e error, k kill). A single unclear
contact within half a second keeps its time and player. An empty interval
gets a new anonymous contact. Conflicts stop the replay. The reviewed
metrics include human input and must be reported separately.
