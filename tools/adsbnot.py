# Build adsb-not.json: IDs that OGN's device database gives to a glider, but that are the transponder address of a jet, an
# airliner or a turboprop (seen: D-5241, an ASW 24, registered under the address of a Citation). An ADS-B position with such
# an ID is that other aircraft, never the glider: the map leaves it out. The glider's own FLARM positions still show.
# Needs ddb.json and types.json, and aircraft.csv.gz from https://github.com/wiedehopf/tar1090-db (branch csv).
import gzip,json,re,sys
FAST=re.compile(r'(A3\d\d|A3\dK|A35K|A19N|A2[01]N|BCS[13]|B7\d\d|B7[34789][A-Z0-9]\w?|B3[789]M|B3XM|C25[ABCM]|C5[01][0-9]|C5[56][0-9X]|C56X|C650|C68A|C680|C700|C750|LJ\d\d|CL[36]\w|CRJ\w|E1[3479]\w|E75\w|E29\d|E35L|E45X|E5[05]P|E545|E550|F2TH|F900|FA[1250678][0X]|F70|F100|GLF\w|GL[57]T|GLEX|GA[5-8]C|G280|AT[47]\w|DH8\w|H25\w|HDJT|SF50|SF34|PC24|PC12|BE20|B350|BE9L|TBM\d|P180|RJ\d\d|B46\d|MD\d\d|C17|C130|C30J|EUFI|A400)$')
D=json.load(open('ddb.json'))['d'];T=json.load(open('types.json'));ng={x for k in T for x in T[k]}
out=[]
for l in gzip.open(sys.argv[1],'rt',errors='replace'):
    p=l.rstrip('\n').split(';')
    if len(p)>2 and p[0] in D and p[0] not in ng and FAST.match(p[2]):out.append(p[0]);print(*p[:3],file=sys.stderr)
json.dump(sorted(out),open(sys.argv[2],'w'),separators=(',',':'));print(len(out))
