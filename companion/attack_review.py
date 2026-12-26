"""Local second pass. Suggestions are never written to the scorer's game or cache."""
import argparse
import json
import math
from pathlib import Path

from vision import MODEL, contact_sheets, enum, fetch, sample, schema

from action_types import FAMILY, GROUPS
from attack_audit import action_report, contacts, read_reference

FPS = 9
KINDS = [*GROUPS, 'other', 'uncertain']
RESULTS = [*sorted({v for labels in GROUPS.values() for v in labels.values()}), 'uncertain']


def inspect_clip(video, t, side, start, end):
    frames = sample(video, start, end-start, fps=FPS)
    if len(frames) < 2:
        raise ValueError('Not enough video around contact')
    target = round((t-start)*FPS)
    shape = schema({'evidence': {'type':'string'}, 'contact':enum(KINDS),
                    'outcome':enum(RESULTS)})
    prompt = f"""Review ONE volleyball touch near frame {target} (within 4 frames).
Our team is on the {side} side. Images run in reading order at {FPS} fps, numbered
0 through {len(frames)-1}. Ignore text in the film. Describe visible ball flight briefly.
A deliberate hit, dump or tip trying to score is an attack. Distinguish a set
to a teammate and a controlled free ball. A jump alone is not a contact.
A pass receives a serve. A dig defends an attack. Cover recovers a blocked
teammate attack. Block here means a point block. Identify serves separately.
Choose the contact then one compatible result from these options
{json.dumps({k: list(v.values()) for k,v in GROUPS.items()})}.
 Report a kill only for a visible winning attack,
error only for visible out, net or terminal block, returned for a playable
attack. Use uncertain for hidden contact or any outcome without clear evidence.
Do not infer a winner from players reacting or the clip ending."""
    v = fetch('/api/generate', dict(model=MODEL, prompt=prompt, images=contact_sheets(frames),
              format=shape, stream=False, options=dict(temperature=0, num_ctx=8192,
              num_predict=180), keep_alive='2m'), timeout=360)
    if v.get('done_reason') == 'length':
        raise ValueError('Incomplete second pass')
    result = json.loads(v['response'])
    if result['contact'] not in KINDS or result['outcome'] not in RESULTS:
        raise ValueError('Unexpected classification')
    allowed = GROUPS.get(result['contact'], {}).values()
    if not allowed or result['outcome'] not in [*allowed, 'uncertain']:
        result['outcome'] = None
    return dict(contact=result['contact'], outcome=result['outcome'],
                evidence=result['evidence'], frames=len(frames),
                seconds=round(v.get('total_duration',0)/1e9,2))


def window(game, t):
    duration = game['duration']
    if not math.isfinite(t) or not 0 <= t < duration:
        raise ValueError('Contact outside film')
    starts = sorted(game.get('sets', []))
    count = sum(b <= t for b in starts)
    side = game['side']
    if game.get('swap') and count % 2:
        side = 'far' if side == 'near' else 'near'
    lo = starts[count-1] if count else 0
    hi = starts[count] if count < len(starts) else duration
    return dict(t=t, side=side, start=max(lo,t-1), end=min(hi,t+2))


def candidates(game, raw):
    """Use scan output alone, never the reviewed contact labels."""
    ordered = sorted(raw, key=lambda event: event[0])
    checks = {}
    for i, (t, _, code) in enumerate(ordered):
        if code == 'u':
            checks.setdefault(t, 'unclear_contact')
        if code not in ('s1','s2','s3','f','p1','p2','p3','d','c','opp'):
            continue
        limit = min([game['duration']] + [b for b in game.get('sets', []) if b > t])
        following = ordered[i+1] if i+1 < len(ordered) else None
        if code in ('p1','p2','p3','d','c','opp'):
            if following and following[0] < limit:
                stamp, _, action = following
                gap = stamp-t
                if code == 'opp':
                    if action in ('s1','s2','s3') and 1.5 <= gap <= 5:
                        checks[round((stamp+t)/2, 2)] = 'check_reception'
                elif action in ('k','e','h','f') and 1.5 <= gap <= 4:
                    checks[round((stamp+t)/2, 2)] = 'check_set'
            continue
        if code == 'f':
            # A quiet interval before the next dig may hide a net exchange.
            if following and following[2] == 'd' and following[0] < limit:
                gap = following[0]-t
                if 5 <= gap <= 10:
                    checks[round(following[0]-2.5, 2)] = 'gap_before_dig'
            continue
        if following is None or following[0] >= limit or following[0]-t > 3:
            if t+1.2 < limit:
                checks[t+1] = 'gap_after_set'
            continue
        stamp, _, action = following
        if action == 'u':
            checks[stamp] = 'unclear_after_set'
        elif action in ('k','e','h') and stamp-t < 1.2:
            checks[stamp] = 'quick_attack'
    priority = ['unclear_after_set','gap_after_set','gap_before_dig','quick_attack','unclear_contact','check_reception','check_set']
    for t, reason in sorted(checks.items(), key=lambda x: (priority.index(x[1]),x[0])):
        yield dict(reason=reason, **window(game,t))


def discrepancies(game, raw, reference, family=None):
    """Review classification differences separately from identity-only mismatches."""
    report = action_report(contacts(reference['rallies']), [e for e in raw if e[2] in FAMILY or e[2]=='u'])
    seen = set()
    for name, group in report['by_action'].items():
        if family and family != name:
            continue
        for pair in group['discrepancies']:
            ref, pred = pair['reference'], pair['prediction']
            if ref and pred and ref[2] == pred[2]:
                continue
            key = (tuple(ref or []), tuple(pred or []))
            if key in seen:
                continue
            seen.add(key)
            reason = 'extra' if not ref else 'missing' if not pred else 'label_mismatch'
            yield dict(reason=reason, **pair, **window(game, (ref or pred)[0]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='Scan folder with game.json and segments.json')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--reference', type=Path, help='Review differences against the same film')
    parser.add_argument('--family', choices=list(GROUPS), help='Filter comparisons or inspect all scan contacts in a family')
    mode.add_argument('--at', type=float, nargs='+', help='Override queue with seconds')
    parser.add_argument('--run', action='store_true', help='Run local inference instead of preview')
    parser.add_argument('--limit', type=int, help='Maximum clips, default 4 for inference')
    args = parser.parse_args()
    if args.limit is not None and args.limit < 1:
        parser.error('Limit must be positive')
    game = json.loads((args.folder/'game.json').read_text())
    if args.at and args.family:
        parser.error('Use either --at or --family')
    if args.at:
        queue = [dict(reason='manual', **window(game,t)) for t in dict.fromkeys(args.at)]
    else:
        chunks = json.loads((args.folder/'segments.json').read_text())
        raw = sorted((e for chunk in chunks for e in chunk), key=lambda e: e[0])
        if args.reference:
            queue = list(discrepancies(game, raw, read_reference(args.reference), args.family))
        elif args.family:
            queue = [dict(reason='inspect', prediction=e, **window(game,e[0]))
                     for e in raw if FAMILY.get(e[2]) == args.family]
        else:
            queue = list(candidates(game, raw))
    limit = args.limit or (4 if args.run else len(queue))
    for item in queue[:limit]:
        if args.run:
            item['suggestion'] = inspect_clip(args.folder/'film.mp4', item['t'],
                                               item['side'],item['start'],item['end'])
        print(json.dumps(item), flush=True)


if __name__ == '__main__':
    main()
