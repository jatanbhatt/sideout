from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import json
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'companion'))
from context_detection import classify, reconcile, detect, scan_interval


class ContactRulesTest(unittest.TestCase):
    def test_defense_depends_on_incoming_ball(self):
        for source, expected in [('serve','p2'), ('attack','d'), ('blocked_back','c')]:
            self.assertEqual(classify('d',source,'unknown','continues','adjusted'),expected)

    def test_direction_and_quality(self):
        self.assertEqual(classify('f','teammate','to_hitter','continues','limited'),'s1')
        self.assertEqual(classify('s2','teammate','scoring_shot','our_point','unknown'),'k')
        self.assertEqual(classify('h','teammate','controlled_return','continues','unknown'),'f')
        self.assertEqual(classify('b','attack','block','continues','unknown'),'u')
        self.assertEqual(classify('d','attack','block','our_point','unknown'),'b')

    def test_terminal_evidence(self):
        for code, win, loss, live in [('v','a','x','v'),('h','k','e','h')]:
            for end, expected in [('our_point',win),('their_point',loss),('continues',live),('unseen','u')]:
                self.assertEqual(classify(code,'unknown','unknown',end,'unknown'),expected)

    def test_boundaries_and_conflicts(self):
        events=[[1,'?','opp'],[2,'p','d'],[3,'q','s2'],[4,'?','u'],[5,'p','d']]
        self.assertEqual([e[2] for e in reconcile(events,[])],['opp','p2','s2','h','d'])
        self.assertEqual(reconcile(events,[1.5,3.5]),events)
        self.assertEqual(events[1][2],'d')
        self.assertEqual(reconcile([[1,'p','a'],[2,'?','loss']],[])[0][2],'u')
        self.assertEqual(reconcile(events[:2],[]),events[:2])

    @patch('context_detection.fetch')
    def test_vision_schema_and_grading(self, fetch):
        frames = np.zeros((6,32,64,3),dtype=np.uint8)
        observation = dict(frame=2,player='?',action='d',source='serve',
                           flight='unknown',end='continues',options='full')
        fetch.return_value = dict(response=json.dumps(dict(contacts=[observation])))
        self.assertEqual(detect(frames,[],'near'),[(2,'?','p3')])
        fields=fetch.call_args.args[1]['format']['properties']['contacts']['items']['properties']
        self.assertIn('source',fields)
        self.assertIn('s0',fields['action']['enum'])

    @patch('context_detection.detect')
    @patch('context_detection.sample')
    def test_overlap_and_swap(self, sample, detect):
        game=dict(duration=20, sets=[9], side='near', swap=True, players=[])
        sample.return_value=range(12)
        detect.side_effect=[[(0,'?','d'),(3,'?','s1')],[(0,'?','v'),(9,'?','h')]]
        self.assertEqual(scan_interval(game,'film',6,12),[[6,'?','s1'],[9,'?','v']])
        self.assertEqual([call.args[2] for call in detect.call_args_list],['near','far'])
        self.assertEqual([call.args[1:] for call in sample.call_args_list],[(5,4),(9,4)])
