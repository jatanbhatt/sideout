"""Extract candidate paths for each tagged set, ready for visual review."""
import argparse
import json
from pathlib import Path

from scan import read, scan
from track import tracks


def tagged_sets(seed):
    rallies = [r for r in seed['game']['rallies'] if r['w'] != 'R']
    for no, rally in enumerate(rallies, 1):
        start, _, stop = seed['times'][no - 1]
        events = rally['events']
        for i, (at, setter, grade) in enumerate(events):
            if grade not in ('s1', 's2', 's3'):
                continue
            hit, target, result = min(stop, at + 1.2), '', ''
            if i + 1 < len(events) and events[i+1][0] - at < 2.6:
                hit, target, result = events[i+1]
            yield dict(n=no, at=at, setter=setter, h=target, grade=grade, hit=hit,
                       out=result, start=start, stop=stop, why='set', segments=[])


def analyze(seed, video):
    rows = list(tagged_sets(seed))
    scan(rows, video)
    for row in rows:
        # The preview expresses offsets as 30 fps frames, regardless of camera rate.
        row['candidates'] = [
            [[round(dt * 30), x, y] for dt, x, y in path]
            for path in tracks(row)
            if path[-1][0] > -.02 and path[0][0] < row['hit'] - row['at'] + .2
        ]
        del row['points']
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('seed')
    parser.add_argument('video')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.write_text(json.dumps(analyze(read(args.seed), args.video)))
