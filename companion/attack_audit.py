"""Read-only replay of cached contacts against a reviewed match."""
import argparse
import json
from collections import Counter
from pathlib import Path

from reels import actions, assemble
from context_detection import reconcile

from action_types import FAMILY, GROUPS

ATTACK = GROUPS['attack']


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


def contacts(rallies):
    return sorted((e for r in rallies if r['w'] != 'R' for e in r['events']),
                  key=lambda e: e[0])


def group_report(reference, predictions, matched, codes):
    counts = Counter(reviewed=0, detected=0, exact=0, predicted=sum(e[2] in codes for e in predictions))
    players = {}
    for i, (_, player, code) in enumerate(reference):
        if code not in codes:
            continue
        line = players.setdefault(player, Counter())
        line['reviewed'] += 1
        if i not in matched:
            line['missing'] += 1
            continue
        _, who, what = predictions[matched[i]]
        if what not in codes:
            line['other_action'] += 1
            continue
        line['detected'] += 1
        if what != code:
            line['wrong_outcome'] += 1
        else:
            line['exact'] += 1
        if player != '?':
            if who == '?':
                line['unknown_player'] += 1
            elif who != player:
                line['wrong_player'] += 1
            else:
                line['correct_player'] += 1
    for line in players.values():
        counts.update(line)
    # Keep unmatched predictions visible. They may be missing reference tags.
    discrepancies = []
    for i, event in enumerate(reference):
        candidate = predictions[matched[i]] if i in matched else None
        if event[2] in codes or (candidate and candidate[2] in codes):
            if not candidate or event[2] != candidate[2] or (
                    event[1] != '?' and event[1] != candidate[1]):
                discrepancies.append(dict(reference=event, prediction=candidate))
    used = set(matched.values())
    for j, event in enumerate(predictions):
        if j not in used and event[2] in codes:
            discrepancies.append(dict(reference=None, prediction=event))
    discrepancies.sort(key=lambda pair: (pair['reference'] or pair['prediction'])[0])
    return dict(totals=counts, players=players, discrepancies=discrepancies,
                precision=counts['detected']/counts['predicted'] if counts['predicted'] else None,
                recall=counts['detected']/counts['reviewed'] if counts['reviewed'] else None)


def action_report(reference, predictions, tolerance=.5):
    # Align once across all actions so a nearby wrong label cannot be reused.
    matched = align(reference, predictions, tolerance)
    groups = {name: group_report(reference, predictions, matched, codes)
              for name, codes in GROUPS.items()}
    return dict(by_action=groups,
                unclear_reference=sum(e[2] == 'u' for e in reference),
                unclear_predictions=sum(e[2] == 'u' for e in predictions))


def audit(reference, predictions, tolerance=.5):
    """Compatibility for existing attack-only replay scripts."""
    return group_report(reference, predictions, align(reference, predictions, tolerance), ATTACK)


def read_reference(path):
    if path.suffix != '.sideout':
        return json.loads(path.read_text())
    with path.open('rb') as f:
        header = f.read(8)
        if len(header) != 8 or not header.isdigit() or not 0 < int(header) <= 3000000:
            raise ValueError('Invalid Sideout header')
        return json.loads(f.read(int(header)))['g']


def reviewed_scan(raw, decisions):
    """Apply explicit film review to a copy. Never infer an outcome from a gap."""
    rows = list(raw)
    for stamp, code in decisions:
        if (type(stamp) not in (int, float) or not 0 <= stamp < float('inf')
                or not isinstance(code, str) or code not in FAMILY):
            raise ValueError('Expected seconds and a reviewed action code')
        near = [i for i, event in enumerate(rows) if abs(event[0]-stamp) <= .5]
        if not near:
            rows.append([stamp, '?', code])
        elif len(near) == 1 and rows[near[0]][2] == 'u':
            time, player, _ = rows[near[0]]
            rows[near[0]] = [time, player, code]
        else:
            raise ValueError(f'Conflicting contact near {stamp}')
    return sorted(rows, key=lambda event: event[0])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('segments', type=Path)
    parser.add_argument('reviewed', type=Path)
    parser.add_argument('--tolerance', type=float, default=.5)
    parser.add_argument('--decisions', type=Path, help='JSON list of [seconds, action code] pairs')
    args = parser.parse_args()
    if not 0 <= args.tolerance <= 2:
        parser.error('Use a tolerance from 0 to 2 seconds.')
    game = read_reference(args.reviewed)
    raw = sorted((e for chunk in json.loads(args.segments.read_text()) for e in chunk),
                 key=lambda e: e[0])
    ref = contacts(game['rallies'])
    stages = {'raw': [e for e in raw if e[2] in actions],
              'assembled': contacts(assemble(raw, game['sets']))}
    contextual = reconcile(raw, game['sets'])
    stages['sequence_raw'] = [e for e in contextual if e[2] in actions]
    stages['sequence_assembled'] = contacts(assemble(contextual, game['sets']))
    if args.decisions:
        revised = reviewed_scan(raw, json.loads(args.decisions.read_text()))
        stages['reviewed_raw'] = [e for e in revised if e[2] in actions]
        stages['reviewed_assembled'] = contacts(assemble(revised, game['sets']))
    print(json.dumps({key: action_report(ref, rows, args.tolerance) for key, rows in stages.items()},
                     indent=2))


if __name__ == '__main__':
    main()
