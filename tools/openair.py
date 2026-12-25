#!/usr/bin/env python3
"""OpenAir airspace files -> the "as" list of a Glidar site file (sites/<site>.json, ref.as).

Usage: openair.py <site.json> <home_lat> <home_lon> <keep_km> <centre_lat> <centre_lon> file [file ...]

Files are OpenAir (.txt) or openAIP's public country exports (.geojson, from
https://storage.openaip.net/openaip-system-exports/<cc>_asp.geojson, no key needed). For Canada and the US only what a VFR glider needs
is taken: class E and the class B layer over Canada from 12,500 ft up are left out, control zones keep their class (B, C, D).

Each airspace becomes {"n": "<name> <freq> <class> <lower>–<upper>", "c": <class or type>, "p": [x, y, ...]} with x, y in km
from the home field (x east, y south), as the map expects. Only airspaces with a point within keep_km of the centre are kept.
Extended OpenAir (AY type lines) is understood: R, P, Q, RMZ, TMZ, CTR and GSEC take the place of the class.
"""
import json, math, re, sys

TYPES = {"R", "P", "Q", "RMZ", "TMZ", "CTR", "GSEC", "W", "MOA"}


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


# openAIP codes: type -> what the map uses in place of a class (None: leave out), icaoClass -> letter
OAIP_TYPE = {1: "R", 2: "Q", 3: "P", 4: "CTR", 5: "TMZ", 6: "RMZ", 8: "R", 9: "R", 21: "GSEC", 29: "R", 28: "W",
             7: "", 13: "", 14: "", 26: "", 0: "", 19: "R", 17: "Q", 18: "Q", 23: "", 24: "", 25: "R", 36: "CTR"}
OAIP_CLASS = {0: "A", 1: "B", 2: "C", 3: "D", 4: "E", 5: "F", 6: "G"}


def oaip_lim(l):
    if not l:
        return "GND"
    v, u, d = l.get("value", 0), l.get("unit", 1), l.get("referenceDatum", 0)
    if u == 6 or d == 2:
        return f"FL{int(v)}"
    if v == 0 and d == 0:
        return "GND"
    return f"{int(v)}{'M' if u == 0 else 'FT'} {'AGL' if d == 0 else 'AMSL'}"


def parse_geojson(path):
    out = []
    for f in json.load(open(path))["features"]:
        pr, g = f["properties"], f["geometry"]
        t = pr.get("type")
        if t not in OAIP_TYPE or g["type"] != "Polygon":
            continue
        c = OAIP_TYPE[t] or OAIP_CLASS.get(pr.get("icaoClass"), "UNC")
        name = pr.get("name", "")
        if pr.get("country") in ("CA", "US"):
            low = pr.get("lowerLimit") or {}
            if t in (0, 4, 26):
                c = OAIP_CLASS.get(pr.get("icaoClass"), "UNC")
                if c in ("E", "G") or (c == "B" and low.get("unit") == 1 and low.get("value", 0) >= 12500):
                    continue
            elif t == 25:              # US military operations areas: open to VFR, so not a restricted area
                c = "MOA"
            name = re.sub(r"\s+OCSL\b.*", " (occasional)", name)      # else the map takes "BY NOTAM" for a temporary area and hides it
        fq = next((x["value"] for x in pr.get("frequencies") or [] if x.get("primary")), "") or \
             next((x["value"] for x in pr.get("frequencies") or []), "")
        out.append({"ac": c, "ay": c, "an": name, "al": oaip_lim(pr.get("lowerLimit")),
                    "ah": oaip_lim(pr.get("upperLimit")), "af": fq, "pts": [(la, lo) for lo, la in g["coordinates"][0]]})
    return out


def simplify(pts, tol):
    # Douglas-Peucker in km: drops points that change the outline by less than tol
    if len(pts) < 4:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        i, j = st.pop(); (ax, ay), (bx, by) = pts[i], pts[j]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-9
        k, dm = -1, tol
        for m in range(i + 1, j):
            d = abs(dy * (pts[m][0] - ax) - dx * (pts[m][1] - ay)) / L if L > 1e-6 else math.hypot(pts[m][0] - ax, pts[m][1] - ay)
            if d > dm:
                k, dm = m, d
        if k >= 0:
            keep[k] = True; st += [(i, k), (k, j)]
    return [p for p, kp in zip(pts, keep) if kp]


def main():
    site, hla, hlo, keep, cla, clo = sys.argv[1], *map(float, sys.argv[2:7])
    files = sys.argv[7:]
    K = math.cos(math.radians(hla))
    A = []
    for f in files:
        for z in (parse_geojson(f) if f.endswith('.geojson') else parse(f)):
            if not any(math.hypot((lo - clo) * math.cos(math.radians(cla)), la - cla) * 111.2 < keep for la, lo in z["pts"]):
                continue
            ay = z["ay"].upper()
            c = ay if ay in TYPES else (z["ac"].upper() if z["ac"].upper() not in ("UNC", "") else (ay or "UNC"))
            nm = z["an"]
            if z["af"] and z["af"] not in nm:
                nm += " " + z["af"]
            q = simplify([((lo - hlo) * K * 111.2, -(la - hla) * 111.2) for la, lo in z["pts"]], .12)
            p = []
            for x, y in q:
                x, y = round(x, 1), round(y, 1)
                if len(p) >= 2 and p[-2] == x and p[-1] == y:
                    continue
                p += [x, y]
            if len(p) < 6:
                continue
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
