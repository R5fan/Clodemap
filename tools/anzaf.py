#!/usr/bin/env python3
"""Airfields of Australia and New Zealand: openAIP's, the gliding fields marked, the best known ones on top. Writes {"ref": {"afi": [...]}}.

Usage: anzaf.py nz sites/nz-af.json nz.geojson nz-true.geojson        or: anzaf.py seau sites/seau-af.json au.geojson au-true.geojson
then:  runways.py --numbers <json> <lat> <lon> 0 <the -true.geojson that this wrote>        (lat, lon: HOME below)
       rwyosm.py <json> <lat> <lon> 0
Needs pygeomag (pip). openAIP's "trueHeading" is mostly magnetic here (checked December 2026 against OpenStreetMap: in New Zealand 21 degrees off, in Australia 8
where it is just the runway number times ten; 3 with the variation added). The -true.geojson has them corrected.
t as in alpsaf.py: 1 = well known gliding field, 2 = other gliding field, 3 = any other airfield. SE Australia has all airfields inside its area,
and from the rest of Australia only the gliding fields.
Gliding fields (December 2026): club lists of the Victorian and NSW gliding associations, Gliding Queensland, sacommunity.org and the clubs' own or
their council's pages; for New Zealand the clubs in Gliding New Zealand's annual report 2025, each at the field its own or another public page
names. Well known: a choice (championship and visitor sites, the bigger clubs), not a ranking by number of flights.
"""
import json, math, re, subprocess, sys, unicodedata
from pathlib import Path
from alpsaf import key, small
from pygeomag import GeoMag

HOME = {"nz": (-44.4867, 169.97), "seau": (-36.5519, 146.0067)}  # home in SITES in index.html
BOX = {"nz": (-48.6, 164.2, -34, 179.9), "seau": (-41.8, 138.7, -28.2, 155.3)}  # south, west, north, east
# ICAO code, or name in openAIP: (name on the map or None for openAIP's own, club)
TOP = {
    "nz": {
        "NZOA": (None, "Omarama Gliding Club"), "NZMA": (None, "Piako Gliding Club"), "NZDY": (None, "Auckland Gliding Club"),
        "NZCG": ("Taupo (Centennial Park)", "Taupo Gliding Club"), "NZPW": (None, "Wellington Wairarapa Gliding Club"),
        "NZSF": (None, "Canterbury Gliding Club"), "NZTG": (None, "Tauranga Gliding Club"), "NZLE": ("Lake Station", "Nelson Lakes Gliding Club"),
    },
    "seau": {
        "YBLA": (None, "Gliding Club of Victoria"), "YBSS": (None, "Beaufort, Geelong and Melbourne Gliding Clubs"), "YHSM": (None, "Horsham Flying Club"),
        "YCOR": (None, "Soar Corowa"), "YTOC": (None, "Southern Riverina Gliding Club, Tocumwal Soaring Centre"), "YMBT": (None, "Mount Beauty Gliding Club"),
        "YRYW": (None, "Bendigo Gliding Club"), "YMGF": ("Sunraysia (Mildura)", "Sunraysia Gliding Club"),
        "YKEP": (None, "Lake Keepit Soaring Club"), "YNRM": (None, "Narromine Gliding Club"), "YTEM": (None, "Temora Gliding Club"),
        "YSCN": (None, "Southern Cross Gliding Club, Sydney Gliding"), "YPIP": ("Pipers Field (Bathurst)", "Bathurst Soaring Club"),
        "BUNYAN": (None, "Canberra Gliding Club"), "YWKI": (None, "Waikerie Gliding Club"), "YGAW": (None, "Adelaide Soaring Club"),
        "YSFG": (None, "Adelaide University Gliding Club"), "YKRY": (None, "Kingaroy Soaring Club"),
        "YMCF": ("McCaffrey Field", "Darling Downs Soaring Club"), "YWCK": (None, "Warwick Gliding Club"),
        "YBEV": (None, "Beverley Soaring Society"), "YCUN": (None, "Gliding Club of Western Australia"), "YNRG": (None, "Narrogin Gliding Club"),
        "YBSP": (None, "Alice Springs Gliding Club"),
    },
}
CLUB = {
    "nz": {
        "NZKO": "Kaikohe Gliding Club", "NZWP": "Aviation Sports Club Gliding", "NZRO": "Rotorua Gliding Club", "NZSD": "Taranaki Gliding Club",
        "NZFI": "Gliding Manawatu", "NZHS": "Gliding Hawkes Bay & Waipukurau", "NZYP": "Gliding Hawkes Bay & Waipukurau",
        "NZMS": "Masterton Soaring Club", "NZTU": "South Canterbury Gliding Club", "GLIDING HUTT VALLEY": "Gliding Hutt Valley",
    },
    "seau": {
        "YARA": "Grampians Soaring Club", "YLEG": "South Gippsland Gliding Club", "YTUN": "Soaring Club of Tasmania", "YLEE": "Leeton Gliding Club",
        "YMVM": "Central Coast Soaring Club", "YWKW": "Hunter Valley Gliding Club", "YTWG": "Southern Tablelands Gliding Club",
        "YSGR": "Grafton Gliding Club", "YTYH": "Byron Gliding Club", "YCAS": "Summerland Gliding Club", "YBVA": "Balaklava Gliding Club",
        "YBOR": "Bordertown-Keith Gliding Club", "YMCT": "Millicent Gliding Club", "YMBD": "Murray Bridge Gliding Club",
        "YCHT": "North Queensland Soaring Centre", "ELLIOTT FIELD": "Bundaberg Soaring Club", "YGYM": "Gympie Gliding Club",
        "YCAB": "Caboolture Gliding Club", "DULULU": "Central Queensland Gliding Club", "YBOA": "Boonah Gliding Club",
    },
}

# where the runway's number doesn't fit how it lies: direction in OpenStreetMap
OSM = {"NZDY": 16, "ELLIOTT FIELD": 153, "YBVA": 170, "BUNYAN": 110}


def true(p, area, la, lo):
    """Magnetic runway directions made true."""
    v = GeoMag().calculate(glat=la, glon=lo, alt=0, time=2026.9).d
    off = lambda a, b: abs((a - b + 90) % 180 - 90)
    osm = next((OSM[k] for k in p["key"] if k in OSM), None)
    for r in p.get("runways") or []:
        h, m = r.get("trueHeading"), re.match(r"\d+", r.get("designator") or "")
        if h is None:
            continue
        # magnetic or true already: whichever fits the runway's number better
        if not m or off(h + v, int(m[0]) * 10 + v) <= off(h, int(m[0]) * 10 + v):
            h = round(h + v) % 360
        r["trueHeading"] = osm if osm is not None and off(h, osm) < 25 else h


def main():
    area, site, fn, tmp = sys.argv[1:5]
    (LA, LO), (s, w, n, e), top, club = HOME[area], BOX[area], TOP[area], CLUB[area]
    keep = []
    for a in json.load(open(fn))["features"]:
        (lo, la), p = a["geometry"]["coordinates"][:2], a["properties"]
        p["key"], p["name"] = key(p), key(p)[1]
        if s <= la <= n and w <= lo <= e or p["type"] == 1 or any(k in top or k in club for k in p["key"]):
            true(p, area, la, lo)
            keep.append(a)
    Path(tmp).write_text(json.dumps({"features": keep}))
    Path(site).unlink(missing_ok=True)
    subprocess.run([sys.executable, str(Path(__file__).with_name("airfields.py")), site, str(LA), str(LO), "9000", tmp], check=True)
    d = json.load(open(site))
    K = math.cos(math.radians(LA)) * 111.2
    at = {(round((a["geometry"]["coordinates"][0] - LO) * K, 2), round(-(a["geometry"]["coordinates"][1] - LA) * 111.2, 2)): a["properties"] for a in keep}
    left = set(top) | set(club)
    for o in d["ref"]["afi"]:
        p = at[o["x"], o["y"]]
        k = next((k for k in p["key"] if k in top or k in club), None)
        o["n"], c = small(o["n"]), None
        left.discard(k)
        if k in top:
            o["t"], c = 1, top[k][1]
            o["n"] = top[k][0] or o["n"]
        elif k:
            o["t"], c = 2, club[k]
        else:
            o["t"] = 2 if p["type"] == 1 else 3
        if c:
            o["cl"] = c
    if left:
        sys.exit(f"not in openAIP: {sorted(left)}")
    d["ref"]["afi"].sort(key=lambda o: "".join(c for c in unicodedata.normalize("NFD", o["n"].lower()) if not unicodedata.combining(c)))
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print({t: sum(o["t"] == t for o in d["ref"]["afi"]) for t in (1, 2, 3)})


if __name__ == "__main__":
    main()
