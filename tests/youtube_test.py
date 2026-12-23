"""No network, team IDs or model required."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'companion'))
import scorer
import youtube_source as source


class SourceTests(unittest.TestCase):
    def test_id_is_not_a_url_or_path(self):
        for value in [None, '../file.mp4', 'abcdefghi12&list=x', 'https://example.org']:
            with self.assertRaises(ValueError):
                source.source_key(value)
        self.assertRegex(source.source_key('abcdefghijk'), '^[0-9a-f]{16}$')

    def test_endpoint(self):
        import json
        import threading
        from http.client import HTTPConnection
        server = scorer.ThreadingHTTPServer(('127.0.0.1', 0), scorer.Service)
        port = server.server_port
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        def post(game):
            client = HTTPConnection('127.0.0.1',port,timeout=5)
            client.request('POST','/youtube',json.dumps(game),{'X-Sideout':'1'})
            response = client.getresponse()
            value = json.loads(response.read())
            client.close()
            return response.status, value
        game = dict(videoId='abcdefghijk',authorized=True,title='Example',date='2026-12-17',
                    players=[dict(name='Alex',role='Setter',look='Blue',id='p1')],
                    side='near',swap=False,sets=[])
        with tempfile.TemporaryDirectory() as tmp, patch.object(scorer,'STORE',Path(tmp)), \
             patch.object(scorer,'PORT',port), patch.object(source,'available',return_value=True), \
             patch.object(scorer,'ready',return_value=False) as model, patch.object(scorer.jobs,'submit') as job:
            self.assertEqual(post(game)[0],400)
            job.assert_not_called()
            model.return_value=True
            status, result=post(game)
            self.assertEqual(status,200)
            self.assertNotIn('videoId', result)
            self.assertEqual(post(game)[1]['id'], result['id'])
            job.assert_called_once_with(scorer.process,result,'scan')

    def test_stage(self):
        def fetch(args, **kwargs):
            self.assertIn('--no-playlist', args)
            self.assertIn('--ignore-config', args)
            self.assertEqual(args[-1], 'https://www.youtube.com/watch?v=abcdefghijk')
            Path(args[args.index('-o') + 1].replace('%(ext)s', 'mkv')).write_bytes(b'x'*1024)

        with tempfile.TemporaryDirectory() as tmp, patch.object(source, 'available', return_value=True):
            target = Path(tmp) / 'source'
            with patch.object(subprocess, 'run', side_effect=subprocess.TimeoutExpired('cmd', 5)):
                with self.assertRaises(RuntimeError):
                    source.stage('abcdefghijk', target)
            self.assertFalse(target.exists())
            with patch.object(subprocess, 'run', side_effect=fetch):
                source.stage('abcdefghijk', target)
            self.assertEqual(target.stat().st_size, 1024)

    def test_scan_review_and_render(self):
        def fixture(video_id, dest):
            subprocess.run([scorer.FF, '-v','error','-f','lavfi','-i',
                            'color=blue:s=320x180:r=30:d=8','-c:v','libx264',
                            '-f','mp4',str(dest)], check=True)

        with tempfile.TemporaryDirectory() as tmp, patch.object(scorer, 'STORE', Path(tmp)):
            game = dict(id=source.source_key('abcdefghijk'), players=[dict(id='p1',name='Alex')],
                        sets=[], swap=False, side='near', approved=False, rallies=[], reels=[])
            folder = Path(tmp)/game['id']
            folder.mkdir()
            (folder/'youtube').write_text('abcdefghijk')
            prediction = [dict(frame=6,player='p1',action='k')]
            with patch.object(source, 'stage', side_effect=fixture) as fetch, \
                 patch.object(scorer, 'ready', return_value=True), \
                 patch.object(scorer, 'analyze', side_effect=[prediction, []]) as model:
                scorer.process(game, 'scan')
                self.assertEqual(game['status'], 'draft', game.get('message'))
                self.assertEqual(model.call_count, 2)
                self.assertEqual(game['rallies'][0]['events'][0], [2.0,'p1','k'])
                game['approved'] = True
                scorer.process(game, 'manual')
                self.assertEqual(game['status'], 'saved')
                self.assertEqual(game['reels'], ['p1'])
                self.assertTrue((folder/'reels/p1.mp4').stat().st_size)
                fetch.assert_called_once()


if __name__ == '__main__':
    unittest.main()
