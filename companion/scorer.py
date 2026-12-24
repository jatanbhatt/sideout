import shutil
import youtube_source
from reels import *
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import os,sys,socket,threading,uuid,re,mimetypes,urllib.parse,hashlib,traceback
from concurrent.futures import ThreadPoolExecutor
SITE='https://sideout-vb.vercel.app'
PORT=18764
LOCAL='http://127.0.0.1:'+str(PORT)
APP=ROOT.parent/'site/public'
STORE=ROOT/'games';STORE.mkdir(exist_ok=True)
jobs=ThreadPoolExecutor(1)
lock=threading.RLock()
def write(path,obj):
 f=path.with_suffix('.tmp')
 f.write_text(json.dumps(obj,ensure_ascii=False));f.replace(path)
def read(path):return json.loads(path.read_text())
def save(g,msg=None):
 if msg:g['message']=msg
 with lock:write(STORE/g['id']/'game.json',g)
def state():
 with lock:return [read(x) for x in STORE.glob('*/game.json')]
def check(v):
 if not v:raise ValueError("Invalid game data")
def fields(data):
 rows=data['players'];check(0<len(rows)<=22)
 check(len({p['id'] for p in rows})==len(rows))
 check(len({p['name'].strip().lower() for p in rows})==len(rows))
 for p in rows:
  check(re.fullmatch('[a-zA-Z0-9_-]{1,24}',p['id']) and p['name'].strip())
  for x in ('role','look','name'):check(type(p[x]) is str and len(p[x])<=100)
 check(data['side'] in ('near','far') and len(data['title'])<=100 and len(data['date'])<=20)
 check(all(type(x) in [int,float] and 0<x<86400 for x in data['sets']))
def validate(g):
 ids={p['id'] for p in g['players']}|{'?'}
 for r in g['rallies']:
  check(r['w'] in ('W','L','?','R') and r['serve'] in ('us','them','?') and 0<=r['t']<=g['duration'] and 1<=r['s']<=15)
  r['events'].sort(key=lambda z:z[0])
  for t,p,a in r['events']:check(p in ids and a in actions and 0<=t<=g['duration'])
 g['rallies'].sort(key=lambda r:r['t'])
def convert(source,output):
 # Preserve the 30 fps timeline used by the scorer. Only skip conversion for
 # compatible constant-rate H.264 streams with square pixels and no rotation.
 base=[FF,'-v','error','-y','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,avi,mpegts,mpeg','-i',str(source),'-map','0:v:0','-map','0:a:0?']
 tail=['-c:a','aac','-movflags','+faststart',str(output)]
 if (source.parent/'youtube').exists() and shutil.which('ffprobe'):
  try:
   probe=subprocess.run(['ffprobe','-v','error','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm','-select_streams','v:0','-show_streams','-of','json',str(source)],capture_output=True,check=True,timeout=15)
   v=json.loads(probe.stdout)['streams'][0]
   if (v['codec_name']=='h264' and v['width']==1280 and v['height']==720 and
       v['avg_frame_rate']==v['r_frame_rate']=='30/1' and v['pix_fmt']=='yuv420p' and
       v.get('sample_aspect_ratio','1:1')=='1:1' and not v.get('side_data_list')):
    subprocess.run(base+['-c:v','copy']+tail,check=True,timeout=900)
    return
  except (OSError,subprocess.SubprocessError,KeyError,IndexError,ValueError):
   pass
 scaled=base+['-vf','scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30']
 if sys.platform=='darwin':
  try:
   subprocess.run(scaled+['-c:v','h264_videotoolbox','-allow_sw','0','-b:v','5M','-pix_fmt','yuv420p']+tail,check=True,timeout=10800,stderr=subprocess.DEVNULL)
   return
  except subprocess.SubprocessError:
   pass
 subprocess.run(scaled+['-c:v','libx264','-preset','veryfast','-threads','5','-crf','21','-pix_fmt','yuv420p']+tail,check=True,timeout=10800)

def process(g,kind):
 key=g['id'];folder=STORE/key;film=folder/'film.mp4';pending=folder/'source'
 try:
  if not film.exists():
   if not pending.exists() and (folder/'youtube').exists():
    save(g,'Importing YouTube recording')
    youtube_source.stage((folder/'youtube').read_text(),pending)
   save(g,'Preparing video')
   convert(pending,folder/'processing.mp4')
   (folder/'processing.mp4').replace(film)
  cap=cv.VideoCapture(str(film));g['duration']=round(cap.get(7)/30,3);cap.release()
  check(g['duration']>.3)
  g['audio']='Audio:' in subprocess.run([FF,'-hide_banner','-i',film],capture_output=True,text=True).stderr
  if pending.exists():pending.unlink()
  if kind=='scan':
   if not ready():raise RuntimeError('Model unavailable. Restart the Mac helper or switch to manual review.')
   d=g['duration'];cache=folder/'segments.json'
   chunks=read(cache) if cache.exists() else []
   g['status']='scan'
   while len(chunks)*6<d-.1:
    if (folder/'stop').exists():break
    start=len(chunks)*6
    g['progress']=round(100*start/d);save(g,f"Reading film · {int(start//60)}:{int(start%60):02d} of {int(d//60)}:{int(d%60):02d}")
    frames=sample(film,start,min(6,d-start))
    side=g['side']
    if g.get('swap') and sum(t<=start for t in g['sets'])%2:side='far' if side=='near' else 'near'
    events=[]
    if len(frames)>=2:
     for retry in range(2):
      try:
       pred=analyze(frames,g['players'],side)
       for e in pred:
        t=round(start+e['frame']/3,2)
        if 0<=e['frame']<len(frames) and t<d:events.append([t,e['player'],e['action']])
       break
      except (ValueError,KeyError):
       if retry:g.setdefault('skipped',[]).append(start)
    chunks.append(events);write(cache,chunks)
    g['rallies']=assemble(sum(chunks,[]),g['sets'])
   g['incomplete']=len(chunks)*6<d-.1
  validate(g)
  g['status']='render';save(g,'Building player reels')
  render(g,film,folder/'reels')
  g['version']=uuid.uuid4().hex[:10];g['status']='saved' if g.get('approved') else 'draft'
  save(g,'Saved' if g.get('approved') else 'Review draft')
 except Exception as e:
  traceback.print_exc();g['status']='error';g['approved']=False
  save(g,str(e)[:180] if isinstance(e,(ValueError,RuntimeError)) else 'Processing interrupted. Check that the recording plays, then retry or open manual review.')
class Service(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def cors(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('Access-Control-Allow-Origin',self.headers.get('Origin',LOCAL))
  self.send_header('Access-Control-Allow-Private-Network','true')
  self.send_header('Access-Control-Allow-Headers','Content-Type, X-Sideout, X-Match')
  self.send_header('Access-Control-Allow-Methods','GET,POST,OPTIONS')
  self.send_header('Vary','Origin')
  self.send_header('X-Content-Type-Options','nosniff')
 def json(self,x,status=200):
  b=json.dumps(x).encode();self.send_response(status);self.cors();self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def stream(self,file):
  n=file.stat().st_size;rg=re.fullmatch('bytes=(\\d+)-(\\d*)',self.headers.get('Range',''))
  start,end=0,n-1
  if rg:start=int(rg[1]);end=min(end,int(rg[2] or end))
  if start>end:return self.send_error(416)
  self.send_response(206 if rg else 200);self.cors()
  if rg:self.send_header('Content-Range',f'bytes {start}-{end}/{n}')
  self.send_header('Content-Type',mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
  self.send_header('Content-Length',str(end-start+1));self.send_header('Accept-Ranges','bytes');self.end_headers()
  with file.open('rb') as f:
   f.seek(start)
   while start<=end:
    b=f.read(min(1024*512,end-start+1))
    if not b:break
    self.wfile.write(b);start+=len(b)
 def handle_api(self):
  if self.headers.get('Host')!='127.0.0.1:'+str(PORT) or self.headers.get('Origin',LOCAL) not in (LOCAL,SITE,'https://sideout-film.vercel.app','http://127.0.0.1:5173','http://localhost:5173'):return self.send_error(403)
  url=self.path.split('?')[0]
  if self.command=='OPTIONS':return self.json({})
  if self.command=='GET':
   if url=='/api/local':return self.json(dict(games=state(),model=ready(),youtube=youtube_source.available()))
   if url=='/':return self.stream(ROOT/'local.html')
   if url=='/seed.js':
    b=('window.SEED='+json.dumps(read_seed())+';').encode()
    self.send_response(200);self.cors();self.send_header('Content-Type','application/javascript');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
   if url in ['/court.js','/style.css','/favicon.svg']:return self.stream(APP/url[1:])
   a=re.fullmatch('/media/([a-f0-9]{16}|finals)/([A-Za-z0-9_-]{1,24})',url)
   if a:
    k,p=a.groups()
    if k=='finals' and p=='annotated':file=OUT/'Full-game-mobile.mp4'
    elif k=='finals':file=OUT/'Finals.mp4' if p=='film' else OUT/'Reels'/(names[p]+'.mp4')
    else:file=STORE/k/'film.mp4' if p=='film' else STORE/k/'reels'/(p+'.mp4')
    return self.stream(file)
   return self.send_error(404)
  check(self.headers.get('X-Sideout')=='1')
  n=int(self.headers['Content-Length'])
  if url=='/youtube':
   check(0<n<=65536)
   data=json.loads(self.rfile.read(n));fields(data)
   check(data.get('authorized') is True)
   k=youtube_source.source_key(data.get('videoId'))
   target=STORE/k
   with lock:
    if (target/'game.json').exists():return self.json(read(target/'game.json'))
    if not youtube_source.available():return self.json({'error':'Install yt-dlp and ffmpeg on the Mac.'},400)
    if not ready():return self.json({'error':'Start the vision model on the Mac before importing.'},400)
    target.mkdir(exist_ok=True)
    (target/'youtube').write_text(data['videoId'])
    g={x:data[x] for x in ['title','date','side','swap','sets','players']}
    g.update(id=k,status='queued',message='Waiting for YouTube import',rallies=[],reels=[],approved=False)
    save(g);jobs.submit(process,g,'scan')
   return self.json(g)
  if url=='/upload':
   check(100<n<25*1024**3)
   data=json.loads(urllib.parse.unquote(self.headers['X-Match']));fields(data)
   temp=STORE/(uuid.uuid4().hex+'.part')
   h=hashlib.sha256()
   try:
    with temp.open('wb') as f:
     while n:
      b=self.rfile.read(min(2**20,n));check(b);n-=len(b);h.update(b);f.write(b)
    k=h.hexdigest()[:16];target=STORE/k
    with lock:
     if (target/'game.json').exists():return self.json(read(target/'game.json'))
     if k in seedHashes:return self.json({'id':'finals'})
     target.mkdir(exist_ok=True);temp.replace(target/'source')
     g={x:data[x] for x in ['title','date','side','swap','sets','players']}
     g.update(id=k,status='queued',message='Waiting for analysis',rallies=[],reels=[],approved=False)
     save(g);jobs.submit(process,g,'manual' if data.get('manual') else 'scan')
    return self.json(g)
   finally:temp.unlink(missing_ok=True)
  check(n<=5*1024**2)
  data=json.loads(self.rfile.read(n));k=data['id'];check(re.fullmatch('[a-f0-9]{16}',k));target=STORE/k
  with lock:
   g=read(target/'game.json')
   if url=='/stop':
    (target/'stop').touch();return self.json({})
   check(g['status'] in ['draft','saved','error'])
   mode='manual'
   if url=='/retry':
    mode='scan';(target/'stop').unlink(missing_ok=True)
   elif url=='/edit':
    check(data.get('version')==g.get('version'))
    g['rallies']=data['rallies'];validate(g);g['approved']=bool(data.get('approved'))
   elif url!='/manual':return self.send_error(404)
   g['status']='queued';save(g,'Updating film');jobs.submit(process,g,mode)
  self.json(g)
 def call(self):
  try:self.handle_api()
  except (BrokenPipeError,ConnectionResetError):pass
  except Exception as e:
   traceback.print_exc();self.json({'error':str(e)[:150] or 'Check game data'},400)
 do_OPTIONS=do_POST=do_GET=call
if __name__=='__main__':
 seedHashes=read(ROOT/'hashes.json') if (ROOT/'hashes.json').exists() else []
 server=ThreadingHTTPServer(('127.0.0.1',PORT),Service)
 for g in state():
  if g['status'] in ('scan','queued','render'):
   g['status']='error';save(g,'Interrupted. Retry analysis to resume.')
 print(LOCAL,flush=True)
 server.serve_forever()
