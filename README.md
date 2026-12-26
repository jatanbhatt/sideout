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

## Audit all team actions offline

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

Each stage has a `by_action` report for attack, pass, set, serve, dig, cover,
block (point blocks only) and free_ball. Unclear contacts are counted separately.
The original script names remain usable. The CLI now groups metrics under
`by_action`, so read `raw.by_action.attack` for the attack results.

Precision divides same-family matches by predictions. Recall divides them by
reviewed contacts in that family. A null rate means the denominator was zero.
A playable pass labeled on target counts as detected with a wrong outcome.
A pass labeled dig counts as a missed pass and an extra dig. An exact match
requires the same code. Attribution is tracked separately by reference player.
Compare discrepancies against the film before editing. Incomplete tags measure
agreement only. Validate accuracy on independently reviewed, held-out matches.

### Review clips by action

Use a folder with game.json and segments.json. Previewing the queue requires
no inference. Use the same time origin for the scan and reference.

```sh
.venv/bin/python companion/attack_review.py private/scan
.venv/bin/python companion/attack_review.py private/scan --family serve
.venv/bin/python companion/attack_review.py private/scan --reference private/reviewed.sideout --family pass
.venv/bin/python companion/attack_review.py private/scan --reference private/reviewed.json
```

The default queue flags unclear contacts, quick attacks and possible missing
touches around receptions, sets and defensive exchanges. These are prompts
to inspect the film. A gap can be legitimate. Windows stop at set boundaries.
With --family alone, inspect all predictions in a family. With --reference,
inspect missing, extra and differently labeled raw contacts. A cross-family
mismatch appears once in the combined queue and under either family when
filtered. Player-only mismatches remain in the audit.

Each JSON line describes one window. Optional --run samples film.mp4 at 9 fps
and asks the local model for a contact, grade or outcome and supporting
evidence. It defaults to four windows. No suggestion changes the saved game.

For assisted replay, pass `--decisions private/decisions.json` to attack_audit.py.
Use an array such as `[[12.3,"p2"],[14,"s3"],[15.5,"h"]]` with reviewed
codes from site/app/api/room/labels.json. A single unclear contact within
half a second keeps its time and player. An empty interval gets a new anonymous
contact. Conflicts with existing labels stop replay. Keep assisted metrics
separate and all match inputs and reports private.

### Experimental contextual detection

For a new local scan, set `SIDEOUT_CONTEXT_SCAN=1` when starting the
companion. This opts into local model inference and adds up to one second
on either side of each six-second window. Each window owns only its center
interval. A set change splits the input and resets side and rally context.
The detector requests incoming ball, outgoing flight, teammate options
and immediate outcome for each observed contact. Unseen endings can remain
unclear. The sequence pass never inserts a contact.

Experimental observations use context-segments.json separately from
segments.json. Keep the same setting while resuming. Use a separate test
game to protect manual edits. With either cache, the offline audit compares
raw and assembled predictions with sequence_raw and sequence_assembled
using the same reference. Replaying a cache measures sequence changes only.
Compare fresh scans to evaluate the visual classifier. This experiment
has no measured accuracy gain yet.

### Hybrid scan and offline replay

Set `SIDEOUT_HYBRID_SCAN=1` on the Mac companion to keep the standard scan
and revisit only six-second windows containing an observed unclear touch
(`u`). This takes precedence over full contextual scanning. Fresh first passes
can emit `u` in this mode. Existing segments are reused without regeneration.
At most four new windows are attempted per run. Each can include one second
of context on either side. A set boundary may split a window into two calls.
Completed windows are cached separately in hybrid-windows.json. A failed
second pass leaves the original labels intact.

The merger aligns all observed contacts once per set within half a second.
It changes only unclear action labels. Player IDs, timestamps, known grades
and rally markers stay intact. Missing contacts still require review.

For a model-free comparison, use two caches covering the same film interval
and a reference trimmed to that interval. Inspect the assembled and
hybrid_assembled stages side by side.

```sh
.venv/bin/python companion/attack_audit.py private/segments.json private/reviewed.json --secondary private/second.json
```
