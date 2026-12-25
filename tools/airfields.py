#!/usr/bin/env python3
"""openAIP airports -> the "afi" airfield list of a Glidar site file (sites/<site>.json, ref.afi).

Usage: airfields.py <site.json> <home_lat> <home_lon> <keep_km> file.geojson [file ...]
Files: https://storage.openaip.net/openaip-system-exports/<cc>_apt.geojson (no key needed).
Heliports (also hospitals filed as airfields), closed fields and water aerodromes are left out. x, y in km from the home field (x east, y south).
"""
import json, math, re, sys, unicodedata

SKIP = {4, 7, 8, 10}
SURF = {0: "asphalt", 1: "concrete", 2: "grass", 3: "sand", 5: "asphalt", 10: "clay", 12: "gravel", 13: "earth"}
SMALL = {"De", "Del", "La", "Las", "Los", "El", "Y"}


def title(s):
    w = re.sub(r"[^\W\d_]+", lambda m: m.group().capitalize(), s.strip()).split()
    # the US list has "FRANKLIN S AIRPORT" and "HEAVEN'S LANDING"
    w = re.sub(r"(?<=[a-z]{2})(?:'S\b| S(?= [A-Z]))", "'s", " ".join(w)).split()
    return " ".join(x.lower() if i and x in SMALL and x not in ("Los", "Las", "El", "La") else x for i, x in enumerate(w))


def plain(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))


def name(n):
    # Chile: "LOS ANDES/ AD SAN RAFAEL" -> "Los Andes (San Rafael)"
    if "/" in n:
        town, _, field = n.partition("/")
        field = re.sub(r"^\s*(AD|AP|A\.D\.|AERODROMO|AERÓDROMO)\s+", "", field.strip())
        t, f = title(town), title(field)
        return t if not f else f if plain(t) in plain(f) else f"{t} ({f})"
    return title(n)


def main():
    site, hla, hlo, keep = sys.argv[1], *map(float, sys.argv[2:5])
    K, out = math.cos(math.radians(hla)), []
    for fn in sys.argv[5:]:
        for a in json.load(open(fn))["features"]:
            p, (lo, la) = a["properties"], a["geometry"]["coordinates"][:2]
            x, y = (lo - hlo) * K * 111.2, -(la - hla) * 111.2
            if p["type"] in SKIP or math.hypot(x, y) > keep or "HOSPITAL" in p["name"].upper():
                continue
            o = {"n": name(p["name"]), "x": round(x, 2), "y": round(y, 2)}
            if p.get("elevation"):
                o["el"] = p["elevation"]["value"]
            rw = sorted(p.get("runways") or [], key=lambda r: (not r.get("mainRunway"), -r["dimension"]["length"]["value"]))
            if rw:
                r = rw[0]
                o["rl"] = r["dimension"]["length"]["value"]
                if r["dimension"].get("width", {}).get("value"):
                    o["w"] = r["dimension"]["width"]["value"]
                if r.get("trueHeading") is not None:
                    o["rd"] = r["trueHeading"] % 180
                m = (r.get("surface") or {}).get("mainComposite")
                if m in SURF:
                    o["s"] = SURF[m]
                if m in (0, 1, 5):
                    o["p"] = True
            fq = [f for f in p.get("frequencies") or [] if f.get("unit") == 2]
            f = next((f for f in fq if f.get("primary")), fq[0] if fq else None)
            if f:
                o["fq"] = f["value"]
            out.append(o)
    try:
        d = json.load(open(site))
    except FileNotFoundError:
        d = {"ref": {}}
    d.setdefault("ref", {})["afi"] = sorted(out, key=lambda o: o["n"])
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(out), "airfields")


if __name__ == "__main__":
    main()
