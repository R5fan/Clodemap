#!/usr/bin/env python3
"""OpenAir airspace files -> the "as" list of a Glidar site file (sites/<site>.json, ref.as).

Usage: openair.py <site.json> <home_lat> <home_lon> <keep_km> <centre_lat> <centre_lon> file.txt [file.txt ...]

Each airspace becomes {"n": "<name> <freq> <class> <lower>–<upper>", "c": <class or type>, "p": [x, y, ...]} with x, y in km
from the home field (x east, y south), as the map expects. Only airspaces with a point within keep_km of the centre are kept.
Extended OpenAir (AY type lines) is understood: R, P, Q, RMZ, TMZ, CTR and GSEC take the place of the class.
"""
import json, math, re, sys

TYPES = {"R", "P", "Q", "RMZ", "TMZ", "CTR", "GSEC", "W"}


def coord(t):
    # 44:38:20 N 001:04:15 E  (also 44:38.5 N, decimals in seconds)
    m = re.findall(r"(\d+):(\d+)(?::(\d+(?:\.\d+)?))?(?:\.(\d+))?\s*([NSEW])", t.upper())
    if len(m) < 2:
        raise ValueError(t)
    out = []
    for d, mi, se, frac, h in m[:2]:
        v = int(d) + (float(mi + ("." + frac if frac else "")) if not se else int(mi)) / 60 + (float(se) / 3600 if se else 0)
        out.append(-v if h in "SW" else v)
    return out[0], out[1]


def arc(c, r_nm, a0, a1, cw):
    # points along a circle arc around c (lat, lon), radius in NM, bearings in degrees
    la0, lo0 = c
    k = math.cos(math.radians(la0))
    r = r_nm * 1.852 / 111.2
    if cw:
        while a1 <= a0:
            a1 += 360
    else:
        while a1 >= a0:
            a1 -= 360
    n = max(4, int(abs(a1 - a0) / 5))
    return [(la0 + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), lo0 + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)) / k)
            for i in range(n + 1)]


def bearing(c, p):
    k = math.cos(math.radians(c[0]))
    return math.degrees(math.atan2((p[1] - c[1]) * k, p[0] - c[0])) % 360


def dist_nm(c, p):
    k = math.cos(math.radians(c[0]))
    return math.hypot((p[1] - c[1]) * k, p[0] - c[0]) * 111.2 / 1.852


def parse(path):
    out, cur, ctr, cw = [], None, None, True
    for raw in open(path, encoding="utf-8", errors="replace"):
        line = raw.split("*", 1)[0].strip() if not raw.lstrip().startswith("*") else ""
        if not line:
            continue
        key, _, val = line.partition(" ")
        val = val.strip()
        if key == "AC":
            if cur and len(cur["pts"]) >= 3:
                out.append(cur)
            cur, ctr, cw = {"ac": val, "ay": "", "an": "", "al": "", "ah": "", "af": "", "pts": []}, None, True
        elif cur is None:
            continue
        elif key in ("AY", "AN", "AL", "AH", "AF"):
            cur[key.lower()] = val
        elif key == "V":
            k2, _, v2 = val.partition("=")
            if k2.strip() == "X":
                ctr = coord(v2)
            elif k2.strip() == "D":
                cw = v2.strip() != "-"
        elif key == "DP":
            cur["pts"].append(coord(val))
        elif key == "DC" and ctr:
            cur["pts"] += arc(ctr, float(val), 0, 360, True)
        elif key == "DB" and ctr:
            a, b = val.split(",", 1)
            p0, p1 = coord(a), coord(b)
            cur["pts"] += arc(ctr, (dist_nm(ctr, p0) + dist_nm(ctr, p1)) / 2, bearing(ctr, p0), bearing(ctr, p1), cw)
        elif key == "DA" and ctr:
            r, a0, a1 = (float(x) for x in val.split(","))
            cur["pts"] += arc(ctr, r, a0, a1, cw)
    if cur and len(cur["pts"]) >= 3:
        out.append(cur)
    return out


def main():
    site, hla, hlo, keep, cla, clo = sys.argv[1], *map(float, sys.argv[2:7])
    files = sys.argv[7:]
    K = math.cos(math.radians(hla))
    A = []
    for f in files:
        for z in parse(f):
            if not any(math.hypot((lo - clo) * math.cos(math.radians(cla)), la - cla) * 111.2 < keep for la, lo in z["pts"]):
                continue
            ay = z["ay"].upper()
            c = ay if ay in TYPES else (z["ac"].upper() if z["ac"].upper() not in ("UNC", "") else (ay or "UNC"))
            nm = z["an"]
            if z["af"] and z["af"] not in nm:
                nm += " " + z["af"]
            p = []
            for la, lo in z["pts"]:
                x, y = round((lo - hlo) * K * 111.2, 2), round(-(la - hla) * 111.2, 2)
                if len(p) >= 2 and abs(p[-2] - x) < .05 and abs(p[-1] - y) < .05:
                    continue
                p += [x, y]
            if p[:2] != p[-2:]:
                p += p[:2]
            A.append({"n": f"{nm} {c} {z['al'] or 'GND'}–{z['ah'] or 'UNL'}", "c": c, "p": p})
    try:
        d = json.load(open(site))
    except FileNotFoundError:
        d = {"ref": {}}
    d.setdefault("ref", {})["as"] = A
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(A), "airspaces")


if __name__ == "__main__":
    main()
