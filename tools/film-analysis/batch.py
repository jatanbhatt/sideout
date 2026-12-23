"""Generate a review worksheet from a tagged Sideout game, raw film and camera calibration."""
from pathlib import Path
import argparse, csv, json
from mapping import analyze,read
def area(z):
 if z=='-':return ''
 i='ABCDEFGHIJKLMNOPQR'.index(z)
 return ['Far deep','Far middle','Far front','Near front','Near middle','Near deep'][i//3]+' '+['left','center','right'][i%3]
def worksheet(seed,rows,dest,source='draft'):
 players={p['id']:p['name'] for p in seed['game']['players']}
 with open(dest,'w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f)
  w.writerow(['Set','Rally','Event ID','Score before','Video seconds','Tagged player','Attack outcome','Lost point reason','Review status','Endpoint type','Approximate zone (camera view)','Notes'])
  for r in rows:
   m=r[source]
   name=players.get(r['p'],'')
   if source=='review' and 'attribution is uncertain' in m['note']:name+=' ?'
   w.writerow([r['s'],r['n'],r['key'],r['score'],m['t'],name,{'k':'Kill','e':'Error','h':'In play'}.get(r['k'],''),
      {'attack':'Attack error','serve':'Serve error','receive':'Reception error','open':'Other rally'}.get(r['why'],''),
      'Film review' if source=='review' else 'Unverified',m['kind'],area(m['zone']),m['note']])
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__)
 for a in ['seed','raw_video','calibration','output_folder']:ap.add_argument(a)
 a=ap.parse_args()
 out=Path(a.output_folder);out.mkdir(exist_ok=True,parents=True)
 seed=read(a.seed)
 rows=analyze(seed,a.raw_video,read(a.calibration))
 (out/'machine.json').write_text(json.dumps(rows,separators=(',',':')))
 worksheet(seed,rows,out/'draft.csv')
 print(len(rows),'events,',sum(bool(r['proposal']) for r in rows),'motion candidates. Check against film.')
