#!/usr/bin/env python3
"""True runway directions for sites/ontario.json (ref.afi), and where a runway lies from its published ends.

Usage: rwyends.py <site.json> <home_lat> <home_lon> ourairports_airports.csv ourairports_runways.csv file.geojson [file ...]
then:  rwyosm.py --fill <site.json> <home_lat> <home_lon> 0        (OpenStreetMap where it has the runway, otherwise the published ends stay)
Other areas: rwyosm.py --missing <site.json> <lat> <lon> <dec>, then rwyends.py --missing=<dec> <site.json> ... : only airfields without rwl get
their published ends or their line from PHOTO, directions stay as they are (checked December 2026: no steady error there), and numbers at the wrong ends are turned round.
Run after runways.py --numbers and before rwyosm.py and clubs.py. Needs pygeomag (pip).
openAIP's "trueHeading" (checked December 2026 against OpenStreetMap): magnetic in Canada, 9 degrees off around Toronto; in the US true, but often just
worked out from the runway number, so up to 10 degrees off, and more where the number itself is wrong (Boggy Bottoms: "02/20" lies north-south).
Published ends: openAIP's thresholdLocation (US), else OurAirports (raw.githubusercontent.com/davidmegginson/ourairports-data, public domain).
Also takes out airfields that openAIP has twice, a kilometre apart (DOUBLE: the older entry, without published ends).
"""
import csv, json, math, re, sys
from collections import defaultdict
from pygeomag import GeoMag

DOUBLE = {"Boggy Bottoms Airport", "Barnes Farmland Airport", "Hollands International Field", "White Birch Field", "Willard Field", "Sloas Airport"}
# read off a satellite picture (Namibia area): where it lies, and the magnetic direction where the one in the list is wrong
PHOTO = {
    "Kang": ([22.81393, -23.68191, 22.82144, -23.67416], 57),
    "Knapp Strip": ([22.85203, -27.97227, 22.85118, -27.96363], 17),
    "Askham": ([20.78339, -26.99169, 20.78995, -26.99628], None),
    "Witburg Farm Strip": ([22.43473, -27.17681, 22.43533, -27.17322], None),
}
off = lambda a, b: (a - b + 90) % 180 - 90


def heading(e):
    return math.degrees(math.atan2((e[2] - e[0]) * math.cos(math.radians(e[1])), e[3] - e[1])) % 360


def length(e):
    return math.hypot((e[2] - e[0]) * math.cos(math.radians(e[1])), e[3] - e[1]) * 111200


def opposite(a, b):
    n = [re.match(r"\d+", s or "") for s in (a, b)]
    return all(n) and abs(int(n[0][0]) - int(n[1][0])) == 18


def missing(A, P, Q, dec, hla, hlo, K, G):
    """rwl from published ends for the airfields that have none; o["rd"] + dec is true."""
    n = turned = 0
    for o in A:
        if o["n"] in PHOTO and "rwl" not in o:
            o["rwl"], d = PHOTO[o["n"]]
            o["rd"] = d or o["rd"]
            n += 1
            continue
        var = G.calculate(glat=hla - o["y"] / 111.2, glon=hlo + o["x"] / K, alt=0, time=2026.9).d
        dist = lambda t: math.hypot(t[0] - o["x"], t[1] - o["y"])
        num = int(o["rn"][:2]) * 10 + var if o.get("rn") else o["rd"] + dec if o.get("rd") is not None else None
        q = min(Q, key=dist)
        if "rwl" not in o and num is not None and o.get("rl") and dist(q) < 1.5 and min(A, key=lambda a: math.hypot(a["x"] - q[0], a["y"] - q[1])) is o:
            E = [e for l, e in q[2] if abs(l - o["rl"]) < 40 and .6 < length(e) / o["rl"] < 1.1 and abs(off(heading(e), num)) < 25]
            if E:
                e = min(E, key=lambda e: abs(off(heading(e), num)))
                o["rwl"] = [round(v, 5) for v in (e if abs((heading(e) - num + 180) % 360 - 180) < 90 else e[2:] + e[:2])]
                n += 1
        if "rwl" in o and o.get("rn") and abs((heading(o["rwl"]) - num + 180) % 360 - 180) > 90:
            o["rn"] = "/".join(reversed(o["rn"].split("/")))
            turned += 1
    print(len(A), "airfields,", n, "more runways from published ends,", turned, "numbers turned round,", sum("rwl" not in o and "rd" in o for o in A), "only by direction")


def main():
    dec = next((float(a[10:]) for a in sys.argv if a.startswith("--missing=")), None)
    sys.argv = [a for a in sys.argv if not a.startswith("--missing=")]
    site, hla, hlo, fa, fr = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4], sys.argv[5]
    K, G, P, Q, W = math.cos(math.radians(hla)) * 111.2, GeoMag(), [], [], defaultdict(list)
    xy = lambda lo, la: ((lo - hlo) * K, -(la - hla) * 111.2)
    for fn in sys.argv[6:]:
        for a in json.load(open(fn))["features"]:
            P.append((*xy(*a["geometry"]["coordinates"][:2]), a["properties"]))
    for r in csv.DictReader(open(fr, encoding="utf-8")):
        if r["closed"] != "1" and all(r[k] for k in ("le_latitude_deg", "he_latitude_deg", "le_longitude_deg", "he_longitude_deg", "length_ft")):
            W[r["airport_ref"]].append((float(r["length_ft"]) * .3048, [float(r[k]) for k in ("le_longitude_deg", "le_latitude_deg", "he_longitude_deg", "he_latitude_deg")]))
    for r in csv.DictReader(open(fa, encoding="utf-8")):
        if r["id"] in W and r["type"] != "closed":
            Q.append((*xy(float(r["longitude_deg"]), float(r["latitude_deg"])), W[r["id"]]))
    d = json.load(open(site))
    if dec is not None:
        missing(d["ref"].get("afx") or d["ref"]["afi"], P, Q, dec, hla, hlo, K, G)
        json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
        return
    A = d["ref"]["afi"] = [o for o in d["ref"]["afi"] if o["n"] not in DOUBLE]
    P, Q = ([t for t in T if math.hypot(t[0], t[1]) < 600] for T in (P, Q))
    ends = mag = 0
    for o in A:
        near = lambda T, x=o["x"], y=o["y"]: min(T, key=lambda t: math.hypot(t[0] - x, t[1] - y))
        gap = lambda t: math.hypot(t[0] - o["x"], t[1] - o["y"])
        t = near(P)
        if gap(t) > .05 or not o.get("rl"):
            continue
        o.pop("rwl", None)
        p, rw, E = t[2], t[2].get("runways") or [], []
        var = G.calculate(glat=hla - o["y"] / 111.2, glon=hlo + o["x"] / K, alt=0, time=2026.9).d
        for i, r in enumerate(rw):
            for q in rw[i + 1:]:
                if "thresholdLocation" in r and "thresholdLocation" in q and opposite(r["designator"], q["designator"]) and abs(r["dimension"]["length"]["value"] - o["rl"]) < 2:
                    E.append((r["thresholdLocation"]["geometry"]["coordinates"][:2] + q["thresholdLocation"]["geometry"]["coordinates"][:2], int(re.match(r"\d+", r["designator"])[0])))
        q = near(Q)
        if not E and gap(q) < 1.5 and near(P, *q[:2]) is t:  # and not the airfield next to it
            E = [(e, None) for l, e in q[2] if abs(l - o["rl"]) < 40]
        # not a mistyped end: about as long as published, and roughly in the direction of the runway's number
        num = int(o["rn"][:2]) * 10 + var if o.get("rn") else o.get("rd")
        E = [e for e, n in E if .6 < length(e) / o["rl"] < 1.1 and (num is None or abs(off(heading(e), num)) < 30)]
        if E:
            e = min(E, key=lambda e: abs(off(heading(e), num)) if num is not None else 0)
            o["rd"] = round(heading(e)) % 180
            ends += 1
        elif p["country"] == "CA" and o.get("rd") is not None:
            if not o.get("rn"):  # keep the number as it is painted, it is magnetic
                n = round(o["rd"] / 10) % 18 or 18
                o["rn"] = "%02d/%02d" % (n, n + 18)
            if abs(off(o["rd"], int(o["rn"][:2]) * 10)) <= abs(off(o["rd"], num)):
                o["rd"] = round(o["rd"] + var) % 180
                mag += 1
        # the number read at the end where the line starts comes first
        if o.get("rn") and o.get("rd") is not None and abs((o["rd"] - int(o["rn"][:2]) * 10 - var + 180) % 360 - 180) > 90:
            o["rn"] = "/".join(reversed(o["rn"].split("/")))
        if E:
            if abs((heading(e) - o["rd"] + 180) % 360 - 180) > 90:
                e = e[2:] + e[:2]
            o["rwl"] = [round(v, 5) for v in e]
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(A), "airfields,", ends, "with published runway ends,", mag, "directions made true")


if __name__ == "__main__":
    main()
