#!/usr/bin/env python3
# Build ac/XX.json: the type and registration of motor aircraft by transponder address (ICAO 24 bit), for "Other aircraft" on the map.
# Source: https://github.com/Mictronics/aircraft-database (Open Data Commons Attribution License), indexedDB_old.zip.
# One file per first two digits of the address, three for the many US ones (A..). In each: "type|class" -> for each of its
# aircraft the remaining digits of the address with the registration behind them, comma between. class: h helicopter or gyrocopter, j jet, p propeller, empty unknown.
# Owners are not taken over.
# Use: acdb.py aircrafts.json types.json ac
import json, os, sys
A = json.load(open(sys.argv[1])); T = json.load(open(sys.argv[2])); out = sys.argv[3]
def cls(t):
    d = (T.get(t) or {}).get('desc') or ''
    return 'h' if d[:1] in 'HGT' and d else 'j' if d[-1:] == 'J' else 'p' if d[-1:] in 'PTE' and d else ''
S = {}
for h, v in A.items():
    h = h.upper(); t = (v.get('t') or '').strip(); n = ' '.join((v.get('d') or '').replace('|', ' ').split()) or t
    if len(h) != 6 or not n: continue
    k = 3 if h[0] == 'A' else 2
    S.setdefault(h[:k], {}).setdefault(n + '|' + cls(t), []).append(h[k:] + (v.get('r') or '').strip().replace(',', ''))
os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
for k, m in S.items():
    json.dump({n: ','.join(sorted(v)) for n, v in sorted(m.items())}, open(os.path.join(out, k + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
json.dump(sorted(S), open(os.path.join(out, 'index.json'), 'w'), separators=(',', ':'))
print(len(S), 'files')
