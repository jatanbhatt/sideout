"""Fictional timing and overlay fixtures. No network or team data."""
import json
import subprocess
from pathlib import Path

from scan import index

ROOT = Path(__file__).resolve().parents[2]


def sample():
    game = json.loads((ROOT / 'site/tests/example.json').read_text())
    labels = json.loads((ROOT / 'site/app/api/room/labels.json').read_text())
    times, sets = [], []
    for no, rally in enumerate(game['rallies'], 1):
        events = rally['events']
        finish = events[-1][0] + 1
        times.append([max(0, rally['t'] - 2), finish, finish + 2])
        for (at, setter, grade), (hit, target, outcome) in zip(events, events[1:]):
            if grade not in ('s1', 's2', 's3'):
                continue
            frames = round((hit-at)*30)
            arc = []
            for frame in range(frames+1):
                u = frame / frames
                arc.append([frame, round(625-300*u), round(210-(420+no*26)*u*(1-u))])
            sets.append(dict(n=no, at=at, setter=setter, h=target, grade=grade,
                             hit=hit, out=outcome, segments=[arc]))
    seed = dict(game=game, owner=False, actions=labels['actions'], times=times)
    spatial = index(seed)
    for row in spatial:
        zone = {'k':'D', 'h':'E', 'e':'K'}.get(row['k'], '-')
        row['review'] = dict(kind='area' if zone != '-' else 'net', zone=zone,
                             note='Illustrative location in fictional data.', t=row['at']+.4)
    return dict(seed=seed, film=dict(sets=sets, spatial=spatial))


def render(path, duration):
    # A seekable placeholder lets contributors test playback without sharing film.
    from imageio_ffmpeg import get_ffmpeg_exe
    scene = ('color=c=0x14392f:size=960x624:rate=30,'
             'drawgrid=w=120:h=90:color=0x225144,'
             'drawbox=x=0:y=540:w=960:h=84:color=0x092a24:t=fill,'
             'drawbox=x=0:y=540:w=960:h=2:color=0x8bcba1:t=fill')
    subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-f', 'lavfi', '-i', scene,
                    '-t', str(duration), '-an', '-vcodec', 'libx264', '-g', '30',
                    '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', str(path)], check=True)
