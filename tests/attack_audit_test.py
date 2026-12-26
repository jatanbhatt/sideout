from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'companion'))
from attack_audit import align, audit, contacts


class AttackAuditTest(unittest.TestCase):
    def test_one_to_one_even_when_nearest_would_lose_a_match(self):
        ref = [(1,'a','h'), (1.4,'b','k')]
        self.assertEqual(align(ref, [(.6,'?','h'), (1.1,'?','h')], .5), {0:0, 1:1})
        self.assertEqual(align(ref, [(1.3,'?','h')], .5), {1:0})

    def test_detection_and_attribution_are_independent(self):
        ref = [(1,'a','k'), (2,'b','h'), (3,'a','k'), (4,'a','e')]
        pred = [(1,'?','e'), (2,'a','h'), (3,'a','u'), (5,'b','k')]
        report = audit(ref, pred)
        self.assertEqual(report['precision'], 2/3)
        self.assertEqual(report['recall'], .5)
        for field in ('missing','other_action','wrong_outcome','wrong_player','unknown_player'):
            self.assertEqual(report['totals'][field], 1)

    def test_empty_and_excluded(self):
        self.assertEqual(contacts([{'w':'R','events':[[1,'a','k']]}]), [])
        self.assertIsNone(audit([],[])['precision'])
        self.assertIsNone(audit([],[])['recall'])

    def test_discrepancies_include_extra_and_missing_attacks_in_order(self):
        report = audit([(3,'a','h'), (5,'a','k')], [(1,'a','e'), (5.1,'a','k')])
        self.assertEqual(report['discrepancies'], [
            {'reference': None, 'prediction': (1,'a','e')},
            {'reference': (3,'a','h'), 'prediction': None},
        ])
