# Local film analysis

This opt-in experiment uses the existing match table and a single MP4 player for full-game review, stat clips, sets, court maps, coverage and hitting comparisons. It has no production entry point. The preview binds only to loopback and prints a private, random URL. Run these commands at the repository root with Node 24 and Python 3.12.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r companion/requirements.txt
.venv/bin/python tools/film-analysis/serve.py --open
```

The demo uses the fictional match in `site/tests/example.json`, a synthetic grid video and illustrative overlay paths. Open **Full game video → Sets → Consistency**, switch hitters or grades and press **F** to enlarge the film. The demo exercises sets, playback, the court map and stat clips. Coverage and hitting require separate annotations. The regular `npm run demo` still runs the original UI.

## Review locally prepared data

Only load trusted local files. Keep film, annotated JSON, exports and coordinates outside Git. This example uses the ignored `private/` directory.

```sh
.venv/bin/python tools/film-analysis/serve.py --match private/review.json --video private/annotated.mp4 --reels private/reels --open
```

- `review.json` contains `seed` and `film`. See `demo.py` for a minimal example. The seed contains one approved game, action labels and one `[start, pointEnd, stop]` triple in seconds per non-replay rally. The video must use the same cut. The optional reels directory contains MP4 files named by player first name.
- `film.sets` records the setter, subsequent target, action, timestamps and reviewed `segments`. Each segment is a list of `[frame offset from set tag, x, y]` at 30 fps on a 960 × 540 image. The player expects an 84 pixel score strip below the image. The preview leaves gaps between disconnected paths.
- Consistency groups use a single camera per set, one target, and tagged attacks with tracked paths. The similar-start filter compares the first tracked point within 0.3 seconds of the tag to a reference within 90 image pixels. Timing is the gap between tags. Camera coordinates are approximate and cannot measure physical height or depth.
- `film.spatial` contains the review queue with a reviewed mark on every row and optional unverified draft marks. The views share an attack error by event key. `film.spots`, `feet`, `offsets` and `bounces` describe optional coverage examples. `pairs` and `instruction` provide aligned hitting frames and coaching cues. Omit those groups if unavailable. Never include embedded frames in Git.
- Browser corrections and bookmarks are scoped to the local origin. Export corrections before closing the server. Stop with Control-C.

## Generate candidates

The offline scripts take an existing tagged seed, raw 16:9 film and, for zones, fixed camera calibration. They do not identify players or grade contacts.

```sh
.venv/bin/python tools/film-analysis/batch.py private/seed.json private/raw.mp4 private/angles.json private/draft
.venv/bin/python tools/film-analysis/sets.py private/seed.json private/raw.mp4 private/sets.json
```

Calibration maps each set number to four floor points in order from left net post to right post, then right near baseline corner to left near baseline corner. Use 960 × 540 pixel coordinates. Check every suggestion against the film. Copy only verified set paths into `segments`. A candidate turn can be a dig or block. Record verified marks separately in `review` and leave uncertain zones empty using `-`.

## Integration with the YouTube draft

[PR #1](https://github.com/jatanbhatt/sideout/pull/1) owns the imported recordings, streaming clock and manual tagging workflow. This tool reads the same player and event IDs after review. Keep YouTube iframe control, seeking and disposal in that existing clock when integrating the two. The prototype can draw overlays on local MP4 footage only. Streamed playback still needs separate timing and layout verification. Use one clock per source and skip frame-precise controls where seeking is approximate.

The server builds the experiment in memory with `bundle.py`. Reload after editing UI files. Run `.venv/bin/python -m unittest discover -s tests -p '*_test.py' -v` and `npm run build` before proposing changes.
