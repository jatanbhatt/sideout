from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'companion'))
from reels import assemble, picks

class RallyTest(unittest.TestCase):
    def test_quick_unknown_players_are_not_the_same_person(self):
        log=[(1,"?","p2"),(1.2,"?","p2"),(1.8,"?","s3"),(2.6,"?","k")]
        self.assertEqual([e[2] for e in assemble(log,[])[0]["events"]],["p2","s3","k"])
        self.assertEqual(len(assemble([(1,"a","d"),(1.8,"a","d")],[])[0]["events"]),1)

    def test_sequence(self):
        events=[(1,'b','p3'),(2,'a','s3'),(3,'b','k'),(11,'a','x')]
        rows=assemble(events,[])
        self.assertEqual([r['w'] for r in rows],['W','L'])
        self.assertEqual([r['serve'] for r in rows],['them','us'])
        _,counts=picks({'rallies':rows},'b')
        self.assertEqual(counts['k'],1)

if __name__=='__main__':unittest.main()
