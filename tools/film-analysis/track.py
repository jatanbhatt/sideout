import math, functools

def tracks(r):
 fps=r['fps']
 seq=[[(j,x,y) for x,y,f,w,h in frame if f>.31 and min(w,h)>=6 and .47<w/h<2.15 and (max(w,h)<31 or y>275)] for j,frame in enumerate(r['points'])]
 def after(i,gap=3):
  for group in seq[i+1:i+1+gap]:yield from group
 @functools.cache
 def walk(a,b):
  i,x,y=a;j,u,v=b
  dx=(u-x)/(j-i);dy=(v-y)/(j-i)
  mag=math.hypot(dx,dy)
  best=0; chain=()
  for c in after(j,4):
   k,p,q=c
   dt=k-j
   err=math.hypot((p-u)/dt-dx,(q-v)/dt-dy-.33*dt)
   if err>2.4+mag*.18:continue
   if (p-u)*dx+(q-v)*dy<0:continue
   z,tail=walk(b,c)
   z+=1-.2*(dt-1)-.4*err/(2+mag*.19)
   if z>best:best,chain=z,(c,)+tail
  return best,chain
 choices=[]
 for frame in seq:
  for a in frame:
   for b in after(a[0]):
    speed=math.hypot(a[1]-b[1],a[2]-b[2])/(b[0]-a[0])
    if not 3<speed<44:continue
    score,w=walk(a,b)
    if len(w)<2:continue
    chain=(a,b)+w
    distance=sum(math.hypot(b[1]-a[1],b[2]-a[2]) for a,b in zip(chain,chain[1:]))
    if distance<48 or min(t[2] for t in chain)>230 or len(chain)<max(5,1+(chain[-1][0]-chain[0][0])*.46):continue
    choices.append((score+distance/65,chain))
 seen=set();out=[]
 for score,chain in sorted(choices,reverse=True):
  if len(set(chain)&seen)>=len(chain)*.35:continue
  seen.update(chain)
  out.append([[round((r['first']+j)/fps-r['at'],3),x,y] for j,x,y in chain])
 return sorted(out,key=lambda t:t[0][0])
