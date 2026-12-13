#!/usr/bin/env python3
# Set the build stamp (Brussels time) in <dir>/index.html and write <dir>/build.json, which open pages poll for updates.
import re, subprocess, sys, json, os
d = sys.argv[1] if len(sys.argv) > 1 else '.'
p = os.path.join(d, 'index.html')
b = subprocess.check_output('TZ=Europe/Brussels date +%Y%m%d%H%M%S', shell=True).decode().strip()
s = open(p).read()
s = re.sub(r"const BUILD='\d+'", "const BUILD='" + b + "'", s)
open(p, 'w').write(s)
json.dump({'b': b}, open(os.path.join(d, 'build.json'), 'w'))
print(b)
