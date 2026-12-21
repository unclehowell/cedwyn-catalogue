#!/usr/bin/env python3
"""Shared catalogue+Kissed Frogs mirror search. Concept/entity, negativity gate, failed-lookup log.
Usage: search.py "Leckwith Parliament" [--negative-report]
Refresh: curl API pages -> catalogue-raw.json, run build_mirror.py (every pass)."""
import json,sys,os,re,datetime
CONCEPTS={'eminent domain':['compulsory purchase','laid before parliament','no petition','crichel down','compulsory acquisition','requisition'],
'parliament':['parliament','hansard','commons journal','house of commons','laid before'],
'commoner':['commoner','common rights','grazing','slice of land','sole commoner'],
'payment':['payment','paid','compensation','rent','£'],
'compulsory purchase':['compulsory purchase','cpo','eminent domain','laid before parliament']}
def expand(q):
 terms=[q.lower()]
 for k,v in CONCEPTS.items():
  if k in q.lower(): terms+=v
 terms+= [w for w in re.split(r'\W+',q.lower()) if len(w)>2]
 return list(dict.fromkeys(terms))
def main():
 q=' '.join(a for a in sys.argv[1:] if not a.startswith('--'))
 mirror=json.load(open(os.path.join(os.path.dirname(__file__),'mirror.json')))
 terms=expand(q); hits=[]
 for r in mirror['records']:
  text=' '.join(str(r.get(f) or '') for f in ('id','title','holder','summary','body')).lower()
  score=sum(3 if t in (r['title'] or '').lower() else 1 for t in terms if t in text)
  # require place/body anchor: first query word present
  anchors=[w for w in q.lower().split() if w not in ('eminent','domain')]
  if score and any(a in text for a in anchors): hits.append((score,r))
 hits.sort(key=lambda x:-x[0])
 print(f"SEARCHED catalogue={mirror['catalogue']} kissed-frogs={mirror['kissed_frogs']} total={mirror['count']} built={mirror['built']} terms={terms}")
 for s,r in hits[:20]: print(s,r['db'],r['id'],r['title'])
 if not hits:
  log=os.path.join(os.path.dirname(__file__),'failed-lookups.log')
  with open(log,'a') as f: f.write(f"{datetime.datetime.now(datetime.timezone.utc).isoformat()} FAILED {q!r} searched={mirror['count']} terms={terms}\n")
  print("NEGATIVITY GATE: no hits. Report must name searched databases/count above; lookup logged.")
  return 1
 return 0
if __name__=='__main__': sys.exit(main())
