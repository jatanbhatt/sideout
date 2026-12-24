"""Read-only local playback harness for Sideout. No directories or remote calls."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json, re, secrets, webbrowser

import argparse
from tempfile import TemporaryDirectory
from bundle import javascript, stylesheet

APP = Path(__file__).resolve().parents[2]
PUBLIC = APP / 'site/public'
BASE = '/' + secrets.token_urlsafe(20) + '/'

def page(current):
    base = (APP / 'companion/local.html').read_text().replace('Sideout · Mac','Sideout · Local review')
    base = base.replace('href="/','href="').replace('src="/','src="')
    switch = '<div class="trial"><div><span>Local preview</span><div>'
    for path, title in [('current','Current'),('review','Try film review')]:
        switch += '<a href="'+path+'"'+(' aria-current="page"' if (path=='current')==current else '')+'>'+title+'</a>'
    switch += '</div></div></div>'
    base = base.replace('<div id="app">','<link rel="icon" href="favicon.svg"><link rel="stylesheet" href="review.css">'+switch+'<div id="app">')
    return base.replace('</html>',('<script src="review.js"></script>' if not current else '')+'</html>')

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def common(self):
        self.send_header('Cache-Control','private, no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Content-Type-Options','nosniff')
    def reply(self,typ,data):
        data=data.encode()
        self.send_response(200)
        self.common()
        self.send_header('Content-Type',typ+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        if self.command=='GET': self.wfile.write(data)
    def movie(self,path):
        n=path.stat().st_size
        a,b=0,n-1
        part=self.headers.get('Range','')
        if part:
            m=re.fullmatch(r'bytes=(\d*)-(\d*)',part)
            if not m or not any(m.groups()): return self.send_error(416)
            if m[1]:
                a=int(m[1])
                if m[2]: b=min(b,int(m[2]))
            else: a=max(0,n-int(m[2]))
            if a>b:
                self.send_response(416)
                self.send_header('Content-Range',f'bytes */{n}')
                self.end_headers()
                return
        self.send_response(206 if part else 200)
        self.common()
        self.send_header('Content-Type','video/mp4')
        self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Length',str(b-a+1))
        if part: self.send_header('Content-Range',f'bytes {a}-{b}/{n}')
        self.end_headers()
        if self.command=='HEAD': return
        with path.open('rb') as src:
            src.seek(a)
            while a<=b:
                buf=src.read(min(256*1024,b-a+1))
                if not buf: break
                self.wfile.write(buf)
                a+=len(buf)
    def do_GET(self):
        try: self.route()
        except (BrokenPipeError, ConnectionResetError): pass
    do_HEAD=do_GET
    def route(self):
        u=urlsplit(self.path)
        if (self.headers.get('Host')!=HOST or not u.path.startswith(BASE) or
            self.headers.get('Sec-Fetch-Site','none') not in ('none','same-origin') and self.headers.get('Sec-Fetch-Mode')!='navigate'):
            return self.send_error(404)
        name=u.path[len(BASE):]
        q=parse_qs(u.query)
        if name in ('','current','review'): return self.reply('text/html',page(name=='current'))
        if name=='seed.js': return self.reply('text/javascript','window.SEED='+json.dumps(seed)+';')
        if name=='court.js':
            js=(PUBLIC/name).read_text().replace("'/api/library?", "'api/library?")
            return self.reply('text/javascript',js)
        if name=='review.js': return self.reply('text/javascript',javascript(film))
        if name=='review.css': return self.reply('text/css',stylesheet())
        if name in ('style.css','favicon.svg'):
            f=PUBLIC/name
            return self.reply({'.css':'text/css','.svg':'image/svg+xml','.js':'text/javascript'}[f.suffix],f.read_text())
        if name=='api/library' and q.get('id')==[seed['game']['id']]:
            f=media.get(q.get('player',[''])[0])
            if f:
                if 'info' in q: return self.reply('application/json',json.dumps({'bytes':f.stat().st_size}))
                return self.movie(f)
        self.send_error(404)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--match',type=Path,help='Trusted local review JSON')
    parser.add_argument('--video',type=Path,help='Annotated full match MP4')
    parser.add_argument('--reels',type=Path,help='Optional directory of player MP4s')
    parser.add_argument('--open',action='store_true')
    args=parser.parse_args()
    if bool(args.match)!=bool(args.video) or (args.reels and not args.match):
        parser.error('Provide --match and --video together.')
    temp=TemporaryDirectory()
    if args.match:
        data=json.loads(args.match.read_text())
        media={'full':args.video}
    else:
        from demo import sample,render
        data=sample()
        media={'full':Path(temp.name)/'sample.mp4'}
        render(media['full'],data['seed']['game']['duration'])
    seed,film=data['seed'],data['film']
    seed['owner']=False
    game=seed['game']
    if not media['full'].is_file() or not game.get('approved'):
        parser.error('Provide an approved local game and an existing MP4.')
    for player in game['players']:
        player.pop('look',None)
        if args.reels and re.fullmatch('[A-Za-z]+',player['name']):
            path=args.reels/(player['name']+'.mp4')
            if path.is_file():media[player['id']]=path
    game['reels']=[p for p in game['reels'] if p in media]
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    HOST='127.0.0.1:'+str(server.server_port)
    url='http://'+HOST+BASE
    print('Sideout local preview • '+url,flush=True)
    if args.open: webbrowser.open(url)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally:
        server.server_close()
        temp.cleanup()
