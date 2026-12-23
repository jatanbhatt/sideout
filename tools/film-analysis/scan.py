"""Build a spatial review queue from a tagged match and video. No uploads or credentials."""
from pathlib import Path
import cv2 as cv, numpy as np, json, argparse, math
def read(p):
 s=Path(p).read_text().strip().removeprefix('window.SEED=').rstrip(';')
 return json.loads(s)
def index(seed):
 rows=[]; score={}
 for i,r in enumerate([r for r in seed['game']['rallies'] if r['w']!='R']):
  n=i+1; s=r['s']; before=score.setdefault(s,[0,0])
  ev=r['events']; a,b,c=seed['times'][i]
  def base(t,j,k,p,why):
   return dict(n=n,s=s,at=t,key=str(n)+'-'+str(j),p=p,k=k,why=why,score='–'.join(map(str,before)),start=a,stop=c)
  for j,(t,p,k) in enumerate(ev):
   if k in ('k','e','h'):
    rows.append(base(t,j,k,p,''))
  if r['w']=='L':
   t,p,k=ev[-1] if ev else (b-1,None,'')
   if k=='e':rows[-1]['why']='attack'
   elif k=='x':rows.append(base(t,'end',k,p,'serve'))
   elif k=='p0':rows.append(base(t,'end',k,p,'receive'))
   else:rows.append(base(max(a,b-1.5),'end','loss',None,'open'))
  if r['w'] in ('W','L'):before[r['w']=='L']+=1
 return rows
def candidates(seq):
 # Isolated two-sided motion. Work in a 960 x 540 frame so both angles share thresholds.
 imgs=[cv.cvtColor(z,cv.COLOR_BGR2GRAY) for z in seq]
 out=[]
 for i,im in enumerate(imgs):
  if i<2 or i+2>=len(imgs):out.append([]);continue
  d=cv.min(cv.absdiff(im,imgs[i-2]),cv.absdiff(im,imgs[i+2]))
  mask=cv.threshold(d,30,255,cv.THRESH_BINARY)[1]
  mask=cv.morphologyEx(mask,cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
  contours=cv.findContours(mask,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]
  pts=[]
  for con in contours:
   x,y,w,h=cv.boundingRect(con)
   if min(w,h)<5 or max(w,h)>44 or y>480 or max(h/w,w/h)>2.3:continue
   area=cv.contourArea(con)
   if area<23 or area/(w*h)<.29:continue
   circ=4*math.pi*area/(cv.arcLength(con,True)**2+1)
   pts.append((x+w/2,y+h/2,round(circ,2),w,h))
  out.append(pts)
 return out
def scan(rows,path):
 v=cv.VideoCapture(str(path));fps=v.get(cv.CAP_PROP_FPS);assert v.isOpened() and fps>=20
 for i,r in enumerate(rows):
  t=r['at']; start=round(max(t-(1.65 if r['why']=='open' else .72),r['start'])*fps)
  end=round(min(r['stop'],t+(2 if r['why']=='open' else 1.7))*fps)
  if r['why']=='set':
   start=round(max(t-.6,r['start'])*fps)
   end=round(min(r['hit']+.67,r['stop'])*fps)
  v.set(1,start); frames=[]
  for _ in range(start,end+1):
   ok,z=v.read()
   if not ok:break
   frames.append(cv.resize(z,(960,540),interpolation=cv.INTER_AREA))
  r['first']=start;r['fps']=fps;r['points']=candidates(frames)
 v.release()
if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('seed');ap.add_argument('film');ap.add_argument('output')
 a=ap.parse_args()
 rows=index(read(a.seed));scan(rows,a.film);Path(a.output).write_text(json.dumps(rows,separators=(',',':')))
 print(len(rows),'unique event windows')
