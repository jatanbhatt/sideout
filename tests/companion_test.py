from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'companion'))
from reels import assemble, picks

class RallyTest(unittest.TestCase):
    def test_sequence(self):
        events=[(1,'b','p3'),(2,'a','s3'),(3,'b','k'),(11,'a','x')]
        rows=assemble(events,[])
        self.assertEqual([r['w'] for r in rows],['W','L'])
        self.assertEqual([r['serve'] for r in rows],['them','us'])
        _,counts=picks({'rallies':rows},'b')
        self.assertEqual(counts['k'],1)

if __name__=='__main__':unittest.main()
