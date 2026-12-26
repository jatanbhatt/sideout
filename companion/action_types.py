"""Scored team contacts. Opponent serves and rally markers are context only."""
GROUPS = {
    'attack': {'k': 'kill', 'h': 'returned', 'e': 'error'},
    'pass': {'p0': 'reception_error', 'p1': 'limited', 'p2': 'playable', 'p3': 'on_target'},
    'set': {'s0': 'fault', 's1': 'recovery', 's2': 'adjusted', 's3': 'in_rhythm'},
    'serve': {'a': 'ace', 'v': 'in_play', 'x': 'serve_error'},
    'dig': {'d': 'dig'},
    'cover': {'c': 'cover'},
    'block': {'b': 'point_block'},
    'free_ball': {'f': 'control'},
}
FAMILY = {code: name for name, labels in GROUPS.items() for code in labels}
