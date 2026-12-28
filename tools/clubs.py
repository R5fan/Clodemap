#!/usr/bin/env python3
"""Gliding clubs around Rockton: adds the club to its airfield in sites/ontario.json (cl), a label with the club's name (lb), all runways where openAIP
gives the site just one line (rw: number, west or north end, other end, published length and width), and the club fields openAIP doesn't have.

Usage: clubs.py sites/ontario.json      (run after airfields.py, runways.py and rwyosm.py; running it again changes nothing)
Clubs: the map of the Soaring Association of Canada (sac.ca, December 2026) and, for the US, the clubs' own sites, SSA and AOPA pages.
Runways: OpenStreetMap; Embro read off a satellite picture. Bonnechere's number is worked out from its direction.
"""
import json, math, sys

LA, LO = 43.322, -80.176
K = math.cos(math.radians(LA))
# airfield in the list -> short name for the label (or None: as it is), club
CLUBS = {
    "Rockton Airport": ("Rockton", "SOSA Gliding Club"),
    "Pendleton Airport": ("Pendleton", "Gatineau Gliding Club"),
    "Rideau Valley Air Park": ("Kars", "Rideau Valley Soaring"),
    "Arthur East Airport": ("Arthur East", "York Soaring Association"),
    "Toronto Soaring Club - Conn Aerodrome": ("Conn", "Toronto Soaring Club"),
    "Ctr3 - Tottenham Ronan": ("Tottenham", "Great Lakes Gliding Club"),
    "Harris Hill": (None, "Harris Hill Soaring Corporation"),
    "Dansville Muni": ("Dansville", "Finger Lakes Soaring Club"),
    "Hamilton Muni": ("Hamilton", "Iroquois Soaring Association"),
    "Mid Atlantic Soaring Center": ("Fairfield", "Mid-Atlantic Soaring Association"),
    "Mifflin County": (None, "Mifflin Soaring Association"),
    "Ridge Soaring": ("Ridge Soaring Gliderport", None),
    "Blairstown": (None, "Aero Club Albatross"),
    "Geauga County": (None, "Cleveland Soaring Society"),
    "Marion Muni": ("Marion", "Central Ohio Soaring Association"),
    "Pleasant Home Gliding Club": ("Pleasant Home", "Pleasant Home Gliding Club"),
    "Richmond Fld": ("Richmond Field", "Sandhill Soaring Club"),
    "Lenawee County": (None, "Adrian Soaring Club"),
    "Brooks Fld": ("Brooks Field", "Marshall Soaring Club"),
}
RW = {
    "Pendleton Airport": [["08/26", [-75.098504, 45.482649], [-75.089557, 45.485106], 777, 30], ["13/31", [-75.099835, 45.489385], [-75.09039, 45.486322], 807, 30],
                          ["17/35", [-75.10171, 45.488878], [-75.098504, 45.482649], 777, 30]],
    "Toronto Soaring Club - Conn Aerodrome": [["18/36", [-80.486054, 44.034488], [-80.483866, 44.026072], 1005, 37], ["15/33", [-80.48687, 44.034264], [-80.480915, 44.027376], 937, 37],
                                              ["09/27", [-80.49144, 44.03158], [-80.482181, 44.033323], 792, 37]],
    "Rideau Valley Air Park": [["08/26", [-75.635069, 45.100907], [-75.621699, 45.105148], 548, 30]],
}
NEW = [
    {"n": "Embro", "cl": "London Soaring Club", "el": 320, "s": "grass", "fq": "123.400", "src": "London Soaring Club, turnpoint list and satellite picture",
     "rw": [["17/35", [-80.95239, 43.15723], [-80.94847, 43.14974], 914]]},
    {"n": "Bonnechere", "cl": "Bonnechere Soaring Club", "el": 171, "src": "OpenStreetMap", "rw": [["14/32", [-77.494381, 46.066679], [-77.47971, 46.059398]]]},
    {"n": "Hawkesbury", "cl": "Montreal Soaring Council", "el": 51, "s": "grass", "fq": "123.300", "src": "OurAirports, OpenStreetMap",
     "rw": [["09/27", [-74.652002, 45.616688], [-74.643589, 45.617245], 541, 148]]},
    {"n": "Lockport Cambria", "cl": "Niagara Soaring Club", "el": 127, "s": "grass", "src": "OpenStreetMap", "rw": [["05/23", [-78.80256, 43.192198], [-78.794801, 43.197029]]]},
]


def rwl(r):
    return {"rwl": [*r[1], *r[2]], "rn": r[0]}


def main():
    d = json.load(open(sys.argv[1]))
    L = d["ref"]["afi"] = [a for a in d["ref"]["afi"] if a["n"] not in {o["n"] for o in NEW}]
    left = set(CLUBS)
    for a in L:
        if a["n"] not in CLUBS:
            continue
        left.discard(a["n"])
        short, club = CLUBS[a["n"]]
        name = short or a["n"]
        a["lb"] = name if not club or club.startswith(name) else f"{name} · {club}"
        if club:
            a["cl"] = club
        if a["n"] in RW:
            a["rw"] = RW[a["n"]]
            a.update(rwl(a["rw"][0]))
    if left:
        sys.exit(f"not in the list: {left}")
    for o in NEW:
        (x0, y0), (x1, y1) = o["rw"][0][1:3]
        x, y = (x0 + x1) / 2, (y0 + y1) / 2
        L.append({**o, "x": round((x - LO) * K * 111.2, 2), "y": round(-(y - LA) * 111.2, 2), **rwl(o["rw"][0]), "lb": o["cl"] if o["cl"].startswith(o["n"]) else f"{o['n']} · {o['cl']}"})
    L.sort(key=lambda o: o["n"])
    json.dump(d, open(sys.argv[1], "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(L), "airfields,", sum("cl" in a for a in L), "with a club")


if __name__ == "__main__":
    main()
