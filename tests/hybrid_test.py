import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'companion'))
from hybrid import combine, refine
from reels import assemble


class HybridTest(unittest.TestCase):
    def test_preserves_first_pass(self):
        base = [[1,'p','d'], [2,'q','u'], [3,'?','win']]
        secondary = [[1,'q','s2'], [2.2,'p','s1'], [4,'p','k']]
        self.assertEqual(combine(base, secondary, []),
                         [[1,'p','d'], [2,'q','s1'], [3,'?','win']])
        self.assertEqual(base[1][2],'u')

    def test_one_to_one_and_boundaries(self):
        base = [[1,'a','u'], [1.4,'b','d'], [4,'a','u']]
        self.assertEqual(combine(base, [[1.35,'?','d'],[4.2,'?','k']], [4.1]),base)
        self.assertEqual(combine(base, [[1,'?','opp'],[4.51,'?','k']], []),base)
        self.assertEqual(combine(base, [[1.1,'?','u']], []),base)

    def test_quick_anonymous_touches_survive(self):
        base = [[1,'?','s3'],[1.7,'?','u']]
        merged = combine(base, [[1.7,'?','k']], [])
        self.assertEqual(len(assemble(merged,[])[0]['events']),2)

    @patch('hybrid.scan_interval')
    def test_sparse_windows_cache_and_budget(self, scan):
        game = dict(duration=30,side='near',sets=[],players=[])
        base = [[2,'?','d'],[7,'?','u'],[8,'?','u'],[15,'?','u']]
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            scan.side_effect = [[], [[15,'?','h']], OSError()]
            self.assertEqual(refine(game,folder,base,1),base)
            self.assertEqual(scan.call_args.args[2:],(6,12))
            self.assertEqual(refine(game,folder,base,1)[-1][2],'h')
            self.assertEqual(refine(game,folder,base,1)[-1][2],'h')
            self.assertEqual(scan.call_count,2)
            game['side']='far'
            self.assertEqual(refine(game,folder,base,1),base)
            self.assertEqual(game['hybrid_failed'],[6])

    @patch('hybrid.scan_interval')
    def test_no_unnecessary_inference(self, scan):
        game = dict(duration=10,side='near',sets=[],players=[])
        with TemporaryDirectory() as tmp:
            folder=Path(tmp)
            refine(game,folder,[[1,'?','v']])
            (folder/'stop').touch()
            refine(game,folder,[[1,'?','u']])
            scan.assert_not_called()
