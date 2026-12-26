"""Use a second scan only for observed, unclassified touches."""
from bisect import bisect_right
import json
import subprocess

from action_types import FAMILY
from context_detection import scan_interval


def align(reference, predictions, tolerance):
    """Match chronological contacts once each. Maximize matches, then minimize drift."""
    n = len(predictions)
    previous = [(0, 0)] * (n + 1)
    steps = []
    for time, _, _ in reference:
        row = [(0, 0)]
        moves = bytearray(n + 1)
        for j, (stamp, _, _) in enumerate(predictions, 1):
            best = previous[j]
            if row[-1] > best:
                best, moves[j] = row[-1], 1
            delta = abs(time - stamp)
            if delta <= tolerance:
                count, score = previous[j-1]
                candidate = count + 1, score - delta
                if candidate > best:
                    best, moves[j] = candidate, 2
            row.append(best)
        previous = row
        steps.append(moves)
    matches = {}
    i, j = len(reference), n
    while i and j:
        move = steps[i-1][j]
        if move == 2:
            matches[i-1] = j-1
        if move != 1:
            i -= 1
        if move:
            j -= 1
    return matches


def combine(primary, secondary, sets, tolerance=.5):
    """Preserve the original time, player and all non-unclear actions."""
    rows = sorted((list(e) for e in primary), key=lambda e: e[0])
    boundaries = sorted(sets)
    def group(events):
        result = {}
        for e in events:
            if e[2] in FAMILY or e[2] == 'u':
                result.setdefault(bisect_right(boundaries, e[0]), []).append(e)
        return result
    candidates = group(sorted(secondary, key=lambda e: e[0]))
    for index, base in group(rows).items():
        other = candidates.get(index, [])
        if not other or not any(e[2] == 'u' for e in base):
            continue
        # Align known touches too so a nearby teammate's contact is not reused.
        for i, j in align(base, other, tolerance).items():
            if base[i][2] == 'u' and other[j][2] in FAMILY:
                base[i][2] = other[j][2]
    return rows


def refine(game, folder, primary, limit=4):
    """Cache successful windows, including empty results. Bound inference per run."""
    cache = folder/'hybrid-windows.json'
    config = [game['duration'],game['side'],game.get('swap'),game['sets'],game['players']]
    data = json.loads(cache.read_text()) if cache.exists() else {}
    windows = data.get('windows', {}) if data.get('config') == config else {}
    starts = sorted({int(t//6)*6 for t, _, code in primary if code == 'u'})
    used = 0
    failed = []
    for start in starts:
        if str(start) in windows:
            continue
        if used >= limit or (folder/'stop').exists():
            break
        used += 1
        try:
            result = scan_interval(game, folder/'film.mp4', start, start+6)
        except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
            failed.append(start)
            continue
        windows[str(start)] = result
        tmp = cache.with_suffix('.tmp')
        tmp.write_text(json.dumps(dict(config=config, windows=windows)))
        tmp.replace(cache)
    game['hybrid_failed'] = failed
    secondary = [e for start in starts for e in windows.get(str(start), [])]
    return combine(primary, secondary, game['sets'])
