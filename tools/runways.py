#!/usr/bin/env python3
"""openAIP airports -> runway direction and length for a site's airfields (sites/<site>.json, ref.afx).

Usage: runways.py <site.json> <home_lat> <home_lon> <dec> file.geojson [file ...]
Files: https://storage.openaip.net/openaip-system-exports/<cc>_apt.geojson (no key needed).
The site keeps its own list of airfields: ref.afi, or the short ref.af ([name, x, y, type, radio]). Each is matched by position (1.1 km); what
it has already stays, the rest is filled in. dec: magnetic variation when the site's directions are magnetic (Namibia: -12.5), otherwise 0.
"""
import json, math, sys
from airfields import SURF


def main():
    site, hla, hlo, dec = sys.argv[1], *map(float, sys.argv[2:5])
    K, P = math.cos(math.radians(hla)), []
    for fn in sys.argv[5:]:
        for a in json.load(open(fn))["features"]:
            lo, la = a["geometry"]["coordinates"][:2]
            P.append(((lo - hlo) * K * 111.2, -(la - hla) * 111.2, a["properties"]))
    d = json.load(open(site))
    R, out, got = d["ref"], [], 0
    src = R["afi"] if R.get("afi") else [dict({"n": f[0], "x": f[1], "y": f[2]}, **({"fq": f[4]} if f[4] else {})) for f in R["af"]]
    for f in src:
        o = dict(f)
        x, y, p = min(P, key=lambda q: math.hypot(q[0] - o["x"], q[1] - o["y"]))
        if math.hypot(x - o["x"], y - o["y"]) < 1.1:
            if p.get("elevation"):
                o.setdefault("el", p["elevation"]["value"])
            rw = sorted(p.get("runways") or [], key=lambda r: (not r.get("mainRunway"), -r["dimension"]["length"]["value"]))
            if "rl" in o:  # the runway the site's own length is about
                rw.sort(key=lambda r: abs(r["dimension"]["length"]["value"] - o["rl"]))
            if rw:
                r = rw[0]
                o.setdefault("rl", r["dimension"]["length"]["value"])
                if r["dimension"].get("width", {}).get("value"):
                    o.setdefault("w", r["dimension"]["width"]["value"])
                if r.get("trueHeading") is not None:
                    o.setdefault("rd", round(r["trueHeading"] - dec) % 180)
                m = (r.get("surface") or {}).get("mainComposite")
                if m in SURF:
                    o.setdefault("s", SURF[m])
                if m in (0, 1, 5):
                    o.setdefault("p", True)
        got += "rd" in o
        out.append(o)
    R["afx"] = out
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(out), "airfields,", got, "with a runway direction")


if __name__ == "__main__":
    main()
