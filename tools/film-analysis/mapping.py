"""Reproducible full-match review. Match-specific decisions are separate from motion inference."""
import json, argparse, math
from pathlib import Path
import cv2 as cv, numpy as np
from scan import index,scan,read
from track import tracks
from near import falling

def project(setup,x,y):
 # Map only points on the floor. Coordinates in percent from our left sideline, depth signed from net.
 h=cv.getPerspectiveTransform(np.float32(setup),np.float32([[0,0],[100,0],[100,100],[0,100]]))
 return cv.perspectiveTransform(np.float32([[[x,y]]]),h)[0,0].round().astype(int).tolist()
def infer(r,corners):
 fps=r['fps']; w=r['why']; near=w in ('open','receive')
 if not corners or w=='serve':return None
 choices=[]
 for j,tr in enumerate(r['paths']):
  if len(tr)<5:continue
  a=np.array(tr);ts,x,y=a.T; t=ts[-1]
  if t<(-1 if near else .06) or t>(1.8 if near else 1.55):continue
  if not near and ts[0]>.58:continue
  if max(y)-min(y)<48 or y[-1]<200 or y[-1]<max(y)-6:continue
  # Remove discontinuities and tracks with implausibly sparse evidence.
  if np.max(np.hypot(np.diff(x),np.diff(y))/np.diff(ts))>1650:continue
  if len(a)<(t-ts[0])*fps*.52:continue
  sl=a[-min(5,len(a)):]
  vx,vy=(sl[-1,1:]-sl[0,1:])/(sl[-1,0]-sl[0,0])
  if vy<115:continue
  xx,yy=x[-1],y[-1]
  rebound=None
  for z in r['paths']:
   dt=z[0][0]-t
   if -.012<=dt<=.22 and z[0][2]-z[min(len(z)-1,5)][2]>10 and abs(z[0][1]-xx-dt*vx)<38 and abs(z[0][2]-yy)<35:
    rebound=z;break
  # Intersect incoming and outgoing vertical velocities when both segments are visible.
  if rebound:
   (t2,x2,y2),(t3,x3,y3)=rebound[0],rebound[min(4,len(rebound)-1)]
   up=(y2-y3)/(t3-t2)
   dt=max(0,min(t2-t,(y2-yy+up*(t2-t))/(vy+up)))
   xx+=vx*dt;yy+=vy*dt;t+=dt
  xy=project(corners,xx,yy+(11 if near else 6))
  if not (-12<=xy[0]<=112 and abs(xy[1])<=120):continue
  if near and xy[1]<-8:continue
  if not near and r['k']!='e' and xy[1]>8:continue
  if near and yy>=309:rank=99
  else:rank=0
  rank+=(10 if rebound else 0)+min(len(tr),18)*.38+min(160,y[-1]-y.min())/25
  choices.append((rank,dict(path=j,at=round(r['at']+t,3),pixel=[round(xx),round(yy)],xy=xy,turn=bool(rebound))))
 return max(choices,key=lambda p:p[0])[1] if choices else None
def draft(r):
 # Map provisional endpoints only inside the calibrated rectangle.
 p=r['proposal']
 if not p:
  return dict(kind='unknown',zone='-',t=r['at'],note='No automatic location. Review the clip.')
 x,y=p['xy']
 z='-'
 if 0<=x<=100 and -100<=y<=100:
  z='ABCDEFGHIJKLMNOPQR'[3*min(5,int((100+y)*.03))+min(2,int(x*.03))]
 return dict(kind='candidate',zone=z,t=p['at'],pixel=p['pixel'],path=r['paths'][p['path']],
             note='Unverified motion. A block or dig can look like a bounce.' if z!='-' else 'Unverified motion outside the calibrated area.')
def analyze(seed,video,cal,cache=None):
 rows=index(seed)
 if cache and cache.exists():
  old=read(cache)
  assert [(r['key'],r['at']) for r in old]==[(r['key'],r['at']) for r in rows]
  rows=old
 else:
  scan(rows,video)
  for r in rows:r['paths']=tracks(r)+falling(r);del r['points']
  if cache:cache.write_text(json.dumps(rows))
 for r in rows:
  r['proposal']=infer(r,cal.get(str(r['s'])))
  r['draft']=draft(r)
 return rows
if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('seed');p.add_argument('video');p.add_argument('calibration');p.add_argument('output')
 args=p.parse_args()
 rows=analyze(read(args.seed),args.video,read(args.calibration))
 Path(args.output).write_text(json.dumps(rows,separators=(',',':')))
 print(len(rows),'review windows,',sum(bool(r['proposal']) for r in rows),'floor candidates. Check each against film before use.')
