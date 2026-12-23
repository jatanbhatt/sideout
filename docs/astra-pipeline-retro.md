# Astra pipeline retrospective

Digma semifinal · December 22–23, 2026 · One 40-minute match

**Keep Astra experimental. Fix rally assembly before spending more tokens.** The benchmark ran 13.6× faster than the local model, and the scan resumed cleanly after an interruption. But Sideout discarded 10 of 24 suggested kills during rally assembly. We can investigate those losses using saved detections without running inference again.

## What we tested

We reused a 486 MiB, 720p, 30 fps recording from an authorized YouTube import. Digma stayed on the near side. The experimental Mac helper sampled three frames per second, grouped 12 frames per image and submitted up to six images per 24-second window to Astra via Codex. Each window ran independently. Sideout saved its detections, assembled rallies across windows and produced an unapproved draft.

The run covered 40:09 across 101 windows, including a partial final window. That works out to roughly 7,228 frames and 603 composite images. The source link, footage and private match data are intentionally omitted.

## Performance and usage

| Metric | Result | Evidence |
|---|---:|---|
| Local Qwen, 4:00–4:24 | 150.08 s | Sum of four six-second inference requests |
| Astra, same clip | 11.05 s | One timed run including frame preparation |
| Benchmark speedup | 13.6× | Ratio on this clip, with different batching |
| Astra tokens | 21,343 | CLI report for the standalone benchmark |
| Full-match Astra tokens | ~2.15 million | 21,343 × 101, treating the short last window as full |
| Active Astra processing | ~15–19 min | Extrapolated from the benchmark and resumed run |
| Local processing | ~4 h 11 min | Extrapolated from the same 24-second sample |

The scan stopped after 75 windows at 30:00. After the usage reset, the final 26 windows took about four minutes. The draft was ready at 10:03 Pacific on December 23. The active-time estimate excludes the overnight pause, original download and conversion. The run generated no player reels, so rendering time for a fully attributed match remains unknown.

The full scan used ephemeral CLI calls and retained detections without their usage reports. The benchmark used a slightly different response schema. Actual total tokens, cache hits, input/output split, failed attempts, dollar cost and subscription allowance consumed are unknown. At this rate, ten similar matches could require roughly 21.5 million tokens before retries. Treat this as a planning estimate only.

## What reached the draft

Astra returned 391 events. Of those, 44 were opponent serves and 36 were outcome markers. The other 311 were proposed team contacts. Six windows returned no events.

| Contact | Proposed | Retained |
|---|---:|---:|
| Sets | 78 | 67 |
| Digs | 40 | 38 |
| Kills | 24 | 14 |
| Attacks returned | 33 | 22 |
| Attack errors | 8 | 8 |
| Point blocks | 7 | 7 |
| Aces | 4 | 4 |
| Serves in play | 37 | 37 |
| Serve errors | 7 | 7 |
| Receptions | 45 | 45 |
| Free balls, covers and unclear outcomes | 28 | 22 |
| **Total** | **311** | **271** |

The draft contained 98 rallies with 40 predicted wins, 36 predicted losses and 22 unresolved outcomes. **77.6% is outcome coverage. Accuracy remains unmeasured.** No one independently scored the match for comparison. No later set starts were supplied, so the draft grouped the whole match into one set. All 271 retained contacts were unassigned because we cleared the demo shirt descriptions.

## Where the scoring changed

In [assemble](../companion/reels.py), the duplicate filter generally drops non-block contacts less than 0.42 seconds apart. It also drops contacts less than 1.2 seconds apart when player IDs match. All unidentified players share the ID `?`. At 2:59 the model suggested a set, then a kill at 3:00. Sideout kept the set and skipped the kill before it could close the rally. All ten discarded kill candidates followed sets within that 1.2-second interval.

We replayed the raw events in memory, assigning a distinct temporary ID to each unknown contact to isolate the same-player check. We left the saved draft unchanged.

| Metric | Saved draft | Diagnostic replay |
|---|---:|---:|
| Contacts | 271 | 309 |
| Kills | 14 | 24 |
| Rallies | 98 | 97 |
| Predicted wins / losses | 40 / 36 | 50 / 37 |
| Unresolved | 22 | 10 |
| Outcome coverage | 77.6% | 89.7% |

The replay recovered 38 candidates. Keeping terminal events also changed rally boundaries. Some recovered events could be duplicates. Review them against film before treating the revised totals as better predictions.

## Recommended follow-up work

1. **Scoring correctness.** Apply the same-player rule only to known identities. Add tests for an unknown set followed by a kill, a repeated known-player detection, a block and a rally crossing a window boundary. Compare both outputs against manually tagged footage. Verify set breaks separately.
2. **Instrumentation.** Persist model and prompt versions, per-window timing, input/cached/output token counts when available, retry reasons and filter decisions. Separate download, conversion, inference, assembly, rendering and idle time. Preserve resumable checkpoints and raw detections.
3. **Player identification.** Show representative stills of each candidate player across the match. Let the uploader name, merge or split candidates, add substitutes and leave uncertain identities open. Use several views of everyday shirts and changing lineups. Keep a manual correction path before building reels.
4. **Efficiency.** Compare court cropping, local dead-time detection, adaptive sampling and longer windows on the same annotated clips. Include short rallies, substitutions and breaks. Measure missed serves and touches alongside token savings. Test concurrency only after measuring usage limits and retries.

### Proposed targets for the next evaluation

Aim for under 750,000 tokens and ten active minutes per 40-minute match, over 95% outcome coverage, and over 90% correct player attribution on manually matched contacts. For contact detection, report both precision and recall against independently tagged footage, with a proposed goal above 90% for each. Agree on timestamp tolerance and action matching before scoring. These are targets, not demonstrated results.

Start with the cached semifinal. Review the ten missing kill candidates and a random sample of untouched rallies, then repeat on a second match before choosing a production backend.
