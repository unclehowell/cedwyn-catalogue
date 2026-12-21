import json,re,os,html,datetime,glob
raw=json.load(open(os.path.expanduser('~/workspace/catalogue-mirror-search/catalogue-raw.json')))
recs=[]
for r in raw:
 recs.append({'id':r['id'],'db':'catalogue','kind':r.get('kind'),'title':r.get('title'),'date':r.get('date_display'),'holder':r.get('holder'),'summary':r.get('summary'),'body':r.get('body'),'page':r.get('page')})
kfbase=os.path.expanduser('~/workspace/housekeeping/cedwyn-kissed-frogs/public')
for d in sorted(glob.glob(kfbase+'/kf-*')):
 p=os.path.join(d,'index.html')
 if not os.path.exists(p): continue
 t=open(p,errors='ignore').read()
 t=re.sub(r'<script.*?</script>|<style.*?</style>',' ',t,flags=re.S)
 t=html.unescape(re.sub(r'<[^>]+>',' ',t)); t=re.sub(r'\s+',' ',t).strip()
 slug=os.path.basename(d); kid=slug.split('-')[0].upper()+'-'+slug.split('-')[1]
 recs.append({'id':kid,'db':'kissed-frogs','kind':'quarantine','title':t[:160],'date':None,'holder':'Kissed Frogs','summary':t[:2000],'body':t,'page':'/kissed-frogs/'+slug+'/'})
out={'built':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'https://bucklerfamily.estate/api/catalogue + cedwyn-kissed-frogs repo','count':len(recs),'catalogue':sum(1 for r in recs if r['db']=='catalogue'),'kissed_frogs':sum(1 for r in recs if r['db']=='kissed-frogs'),'records':recs}
json.dump(out,open(os.path.expanduser('~/workspace/catalogue-mirror-search/mirror.json'),'w'))
print(out['count'],out['catalogue'],out['kissed_frogs'],os.path.getsize(os.path.expanduser('~/workspace/catalogue-mirror-search/mirror.json')))
