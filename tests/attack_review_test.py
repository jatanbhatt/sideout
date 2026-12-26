from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import tempfile
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'companion'))
from attack_audit import read_reference
from attack_review import candidates, inspect_clip, window


class ReviewTest(unittest.TestCase):
    game = dict(duration=60, sets=[30], side='near', swap=True)

    def test_queue_without_reviewed_labels(self):
        events = [(2,'?','s1'), (3,'?','h'), (8,'?','s3'), (14,'?','s2'),
                  (15,'?','u'), (29.8,'?','s1'), (30.1,'?','u')]
        queue = list(candidates(self.game, reversed(events)))
        self.assertEqual([(x['t'],x['reason']) for x in queue],
                         [(15,'unclear_after_set'),(9,'gap_after_set'),(3,'quick_attack')])

    def test_boundaries(self):
        self.assertEqual(window(self.game,30), dict(t=30,side='far',start=30,end=32))
        self.assertEqual(window(self.game,29)['end'],30)
        for t in [-1,60,float('nan')]:
            with self.assertRaises(ValueError):
                window(self.game,t)

    @patch('attack_review.fetch')
    @patch('attack_review.sample')
    def test_contact_and_outcome(self, sample, fetch):
        sample.return_value = np.zeros((11,32,64,3),dtype=np.uint8)
        fetch.return_value = dict(response='{"contact":"set","outcome":"kill","evidence":"lift"}')
        self.assertIsNone(inspect_clip('film',1,'near',0,2)['outcome'])
        sample.assert_called_once_with('film',0,2,fps=9)
        self.assertEqual(len(fetch.call_args.args[1]['images']),2)
        fetch.return_value = dict(response='{"contact":"attack","outcome":"uncertain","evidence":"tip"}')
        self.assertEqual(inspect_clip('film',1,'near',0,2)['outcome'],'uncertain')
        fetch.return_value = dict(done_reason='length')
        with self.assertRaises(ValueError):
            inspect_clip('film',1,'near',0,2)

    def test_export(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'example.sideout'
            data = b'{"g":{"rallies":[]}}'
            path.write_bytes(b'%08d'%len(data)+data+b'video')
            self.assertEqual(read_reference(path),dict(rallies=[]))
            path.write_bytes(b'bad')
            with self.assertRaises(ValueError):
                read_reference(path)
