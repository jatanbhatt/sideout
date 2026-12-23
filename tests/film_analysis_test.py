"""Local film review tools use only the repository's fictional match."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

TOOLS = Path(__file__).resolve().parents[1] / "tools" / "film-analysis"
sys.path.insert(0, str(TOOLS))

from bundle import javascript, stylesheet
from demo import sample
from mapping import draft
from scan import index
from sets import tagged_sets


class FilmReviewTests(unittest.TestCase):
    def setUp(self):
        data = sample()
        self.seed, self.film = data["seed"], data["film"]

    def test_attack_error_joins_both_views_once(self):
        rows = index(self.seed)
        self.assertEqual(len(rows), len({r["key"] for r in rows}))
        self.assertEqual(sum(r["k"] in ("k", "e", "h") for r in rows), 5)
        self.assertEqual([r["why"] for r in rows if r["why"]], ["serve", "attack"])
        self.assertEqual([r["why"] for r in rows if r["k"] == "e"], ["attack"])

    def test_setter_and_next_touch_come_from_the_tags(self):
        rows = list(tagged_sets(self.seed))
        self.assertEqual(len(rows), 5)
        self.assertEqual({r["setter"] for r in rows}, {"p1"})
        self.assertEqual({r["h"] for r in rows}, {"p2"})
        self.assertTrue(all(r["hit"] > r["at"] for r in rows))
        self.assertTrue(all(not r["segments"] for r in rows))
        self.seed["game"]["rallies"][0]["events"].pop()
        self.assertEqual(next(tagged_sets(self.seed))["h"], "")

    def test_motion_never_becomes_an_automatic_floor_contact(self):
        self.assertEqual(draft(dict(proposal=None, at=2))["zone"], "-")
        for xy, zone in [([0, -100], "A"), ([100, 100], "R"), ([101, 10], "-")]:
            record = dict(proposal=dict(xy=xy, at=2, pixel=[10, 15], path=0), paths=[[]])
            self.assertEqual(draft(record)["zone"], zone)
            self.assertEqual(draft(record)["kind"], "candidate")

    def test_host_keeps_control_of_streams_drafts_and_unaligned_video(self):
        # Without a local playback clock the bundle must exit before touching the DOM.
        for changes in ({'game': {'youtubeId': 'abc12345678', 'approved': True}},
                        {'game': {'approved': False}}, {'times': []}, {'times': [[1, 2, 3]]}):
            seed = {**self.seed, **changes}
            script = 'const window={SEED:' + json.dumps(seed) + '};' + javascript(self.film)
            subprocess.run(['node'], input=script, text=True, check=True)

    def test_browser_bundle_parses_with_and_without_overlays(self):
        for film in (self.film, {}):
            subprocess.run(["node", "--check"], input=javascript(film), text=True, check=True)
        self.assertIn("#playerBox", stylesheet())
        json.dumps(self.film, allow_nan=False)
