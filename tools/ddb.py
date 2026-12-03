# Build ddb.json: device id -> aircraft model, from the OGN DDB (identified devices only) plus FlarmNet.
import json,urllib.request,sys
def get(u): return urllib.request.urlopen(u,timeout=60).read()
M={}
for x in json.loads(get('https://ddb.glidernet.org/download/?j=1&t=1'))['devices']:
    if x.get('identified')=='Y' and x.get('aircraft_model','').strip(): M[x['device_id'].upper()]=x['aircraft_model'].strip()
n=len(M)
try:
    for x in json.loads(get('https://www.flarmnet.org/files/ddb.json'))['devices']:
        k=x['device_id'].upper();m=(x.get('aircraft_model') or '').strip()
        if m and k not in M: M[k]=m
except Exception as e: print('flarmnet skipped',e,file=sys.stderr)
mods=sorted(set(M.values()));ix={m:i for i,m in enumerate(mods)}
json.dump({'m':mods,'d':{k:ix[v] for k,v in sorted(M.items())}},open(sys.argv[1] if len(sys.argv)>1 else 'ddb.json','w'),separators=(',',':'))
print('ogn',n,'total',len(M),'models',len(mods))
