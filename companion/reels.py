from vision import *
from PIL import Image,ImageDraw,ImageFont
import tempfile,collections,math,shutil
def picks(game,pid):
 pool=[]
 for r in game['rallies']:
  if r['w']=='R':continue
  for t,p,a in r['events']:
   if p==pid and a not in ('u','f'):pool.append((t,a,r['s']))
 rank=['k','a','b','s3','p3','d','c','h','s2','p2','v','p1','s1','e','p0','x','s0']
 selected=[]
 for z in sorted(pool,key=lambda q:(q[1] not in ('k','a','b','s3','p3','d'),rank.index(q[1]))):
  if any(abs(y[0]-z[0])<4 for y in selected):continue
  if sum(y[1]==z[1] for y in selected)>=3:continue
  selected.append(z)
  if len(selected)==6:break
 for z in pool:
  if z[1] in ['x','p0','p1','e','s0','s1'] and all(abs(y[0]-z[0])>4 for y in selected):
   selected.append(z);break
 return sorted(selected),collections.Counter(x[1] for x in pool)
def stats(c):
 def grade(k):
  n=sum(c[k+str(i)] for i in range(4))
  return '—' if not n else '%.2f'%(sum(i*c[k+str(i)] for i in range(4))/n)
 return f"{c['k']} kills / {c['k']+c['e']+c['h']} swings     {c['d']} digs     {c['b']} blocks     {c['a']} aces     Pass {grade('p')}     Set {grade('s')}"
def coach(c):
 if c['x']>c['a']:return 'Serve ten to one lane. Track net misses separately from long serves.'
 if c['p3']+c['p1']+c['p0']+c['p2']>c['k']+c['h']+c['e'] and c['p0']+c['p1']:return 'Call the seam early. Track playable passes on ten mixed-depth serves.'
 if c['s3']+c['s2']+c['s1']>c['k']+c['d']:return 'Vary pass depth. Count how often the hitter gets a full approach.'
 if c['d']>c['k']+c['h']:return 'Read the hitter, then aim the dig high enough for a controlled set.'
 if c['e']+c['k']+c['h']:return 'Check the outside hand before takeoff. Track kills and errors by lane.'
 return 'Call the ball early and keep the next contact playable.'
def run(args):
 subprocess.run([FF,'-v','error','-y',*map(str,args)],check=True,stdout=subprocess.DEVNULL,timeout=200)
def render(game,src,folder):
 folder.mkdir(exist_ok=True)
 game['reels']=[]
 for player in game['players']:
  pid=player['id'];clips,c=picks(game,pid)
  if not clips:continue
  with tempfile.TemporaryDirectory(dir=folder) as temp:
   tmp=Path(temp);files=[]
   for idx,(t,code,s) in enumerate(clips):
    start=max(0,min(t-3,game['duration']-6.5));duration=min(6.5,game['duration']-start)
    header=Image.new('RGB',(1280,156),'#102839');d=ImageDraw.Draw(header)
    def text(x,y,line,size,maxw,color='white'):
     while size>=12:
      try:
       f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',size)
      except OSError:
       # GitHub's Linux runners do not have the macOS system fonts.
       f=ImageFont.load_default(size=size)
      if f.getlength(line)<maxw:break
      size-=1
     d.text((x,y),line,color,font=f,anchor='lm')
    label=actions[code]+(('  '+code[-1]+'/3') if code[0] in 'sp' else '')
    text(30,31,player['name']+'   /   '+label,35,852,'#8deace')
    text(900,31,('DRAFT   ' if not game.get('approved') else '')+f'Set {s}   ·   {int(t//60)}:{int(t%60):02d}',26,350)
    text(30,82,stats(c),28,1220)
    text(30,127,('Practice   /   '+coach(c) if idx==len(clips)-1 else game['title']+'   ·   '+game['date']+f'    /    {idx+1} of {len(clips)}'),24,1220,'#c2d6df')
    png=tmp/'title.png';header.save(png)
    path=tmp/f'{idx}.mp4'
    run(['-ss',start,'-t',duration,'-i',src,'-i',png,'-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-filter_complex','[0:v]fps=30,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,pad=1280:876:0:0[vid];[vid][1:v]overlay=0:720[out]','-map','[out]','-map','0:a:0' if game['audio'] else '2:a','-t',duration,'-c:v','libx264','-threads','5','-crf','21','-preset','veryfast','-maxrate','5M','-bufsize','7M','-pix_fmt','yuv420p','-c:a','aac','-ac','2','-ar','44100','-b:a','112k',path])
    files.append(f"file '{idx}.mp4'\n")
   (tmp/'list').write_text(''.join(files))
   run(['-f','concat','-safe','1','-i',tmp/'list','-c','copy','-movflags','+faststart',tmp/'combined.mp4'])
   (tmp/'combined.mp4').replace(folder/(pid+'.mp4'));game['reels'].append(pid)
def assemble(log,sets):
 rallies=[];cur=None;last=-100
 for t,p,a in sorted(log,key=lambda x:x[0]):
  s=1+sum(b<=t for b in sets)
  if cur and (t-last>6.5 or s!=cur['s']):cur=None
  if a in ('win','loss') and cur is None:continue
  if a in ('opp','v','a','x') and cur and cur['events']:cur=None
  if cur is None:
   cur=dict(t=t,s=s,w='?',serve='?',events=[])
   rallies.append(cur)
  if a in ('v','a','x'):cur['serve']='us'
  if a=='opp' or a.startswith('p'):cur['serve']='them'
  if a in actions:
   ev=cur['events']
   if ev and (t-ev[-1][0]<0.42 or (p!='?' and ev[-1][1]==p and t-ev[-1][0]<1.2)) and a!='b':continue
   ev.append([t,p,a])
  last=t
  if a in ('win','loss','a','k','e','b','p0','x','s0'):
   cur['w']='W' if a in ('win','a','k','b') else 'L';cur=None
 return rallies
