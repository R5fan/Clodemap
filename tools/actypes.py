# Build webgl/types.json: devices that OGN's device database lists as something other than a glider
# (2 plane, 3 ultralight, 4 helicopter, 5 drone, 6 other), grouped by type. The WebGL map leaves them out unless
# "Other aircraft" is on, also when they come in by ADS-B, which carries no aircraft type.
import json,urllib.request,sys
d=json.loads(urllib.request.urlopen('https://ddb.glidernet.org/download/?j=1&t=1',timeout=60).read())['devices']
T={}
for x in d:
    try:at=int(x.get('aircraft_type') or 0)
    except ValueError:at=0
    if at>1:T.setdefault(str(at),[]).append(x['device_id'].upper())
json.dump({k:sorted(v) for k,v in sorted(T.items())},open(sys.argv[1] if len(sys.argv)>1 else 'types.json','w'),separators=(',',':'))
print({k:len(v) for k,v in T.items()})
