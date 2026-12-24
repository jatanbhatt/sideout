# Fast balls near the camera grow between frames and may merge with a jersey.
def falling(r):
 fps=r['fps']
 def points(i):
  if i<0 or i>=len(r['points']):return []
  return [(x,y) for x,y,c,w,h in r['points'][i] if 100<y<495 and max(w,h)>=12 and min(w,h)>=7 and c>.2]
 tracks=[]
 for j in range(2,len(r['points'])-1):
  for x,y in points(j):
   if y<309:continue
   for a,b in points(j-1):
    vx,vy=x-a,y-b
    if abs(vx)>32 or not 16<vy<62:continue
    path=[(j,x,y),(j-1,a,b)]
    for gap in range(2,15):
     k,px,py=path[-1];dt=k-(j-gap)
     if dt>2:break
     xhat=px-vx*dt;yhat=py-vy*.9*dt
     est=sorted(((u-xhat)**2+(v-yhat)**2,u,v) for u,v in points(j-gap) if v<py-6)
     if not est or est[0][0]>(7+.1*vy)**2:continue
     _,u,v=est[0]
     vx=.4*vx+.6*(px-u)/dt;vy=(py-v)/dt
     path.append((j-gap,u,v))
    if len(path)>=5 and path[-1][-1]<290 and y-path[-1][-1]>108:
     tracks.append([[round((r['first']+z)/fps-r['at'],3),u,v] for z,u,v in reversed(path)])
 out=[]
 for t in sorted(tracks,key=lambda t:-t[-1][2]):
  if any(abs(t[-1][0]-a[-1][0])<.22 for a in out):continue
  out.append(t)
 return out
