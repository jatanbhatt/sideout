from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'companion'))
from action_types import FAMILY, GROUPS
from attack_audit import actions, action_report, reviewed_scan
from attack_review import candidates, discrepancies


class ActionTest(unittest.TestCase):
    game = dict(duration=60, side='near')

    def test_every_scored_label(self):
        self.assertEqual(set(FAMILY), set(actions)-{'u'})
        events = [[i,'a',code] for i, code in enumerate(FAMILY)]
        report = action_report(events,events)
        for name, codes in GROUPS.items():
            group = report['by_action'][name]
            self.assertEqual(group['totals']['exact'],len(codes))
            self.assertEqual(group['precision'],1)
            self.assertEqual(group['recall'],1)
        self.assertEqual(reviewed_scan([],[[t,c] for t,_,c in events]),
                         [[t,'?',c] for t,_,c in events])

    def test_grades_and_cross_family_contact(self):
        ref = [[2,'a','p3'],[3,'b','s1'],[4,'a','u']]
        pred = [[2,'?','p1'],[3,'b','d'],[4,'?','u']]
        report = action_report(ref,pred)
        groups = report['by_action']
        self.assertEqual(report['unclear_predictions'],1)
        self.assertEqual(groups['pass']['players']['a']['wrong_outcome'],1)
        self.assertEqual(groups['pass']['recall'],1)
        self.assertEqual(groups['set']['totals']['other_action'],1)
        self.assertEqual(groups['dig']['precision'],0)
        self.assertIsNone(groups['dig']['recall'])
        game = dict(rallies=[dict(w='?',events=ref)])
        self.assertEqual(len(list(discrepancies(self.game,pred,game))),2)
        for family in ['dig','set']:
            self.assertEqual([x['t'] for x in discrepancies(self.game,pred,game,family)],[3])

    def test_check_reception_and_set(self):
        raw = [[1,'?','opp'],[4,'?','s1'],[5,'?','h'],[8,'?','d'],[10,'?','h']]
        checks = {x['reason']:x['t'] for x in candidates(self.game,raw)}
        self.assertEqual(checks['check_reception'],2.5)
        self.assertEqual(checks['check_set'],9)
