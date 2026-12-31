#!/usr/bin/env python3
"""Where the runways really are: the ends of each airfield's main runway from OpenStreetMap, added as rwl to sites/<site>.json (ref.afx or ref.afi).

Usage: rwyosm.py [--fill | --missing] <site.json> <home_lat> <home_lon> <dec>
--fill (Ontario): what OpenStreetMap lacks keeps the rwl it has (rwyends.py), and a runway of just the right length may lie up to 25 degrees off.
--missing (the other areas): the same, but only for airfields that have no rwl yet.
openAIP gives one point per airfield, often the buildings and not the middle of the runway, so a runway drawn around it can lie hundreds of
metres off. rwl: [lon, lat, lon, lat], in the direction rd (below 180 degrees). A runway must fit the direction (12 degrees) and length that the
list has; airfields without a match keep none and are drawn around their point. dec: magnetic variation as in runways.py (Namibia: -12.5).
Source: the aeroway layer of the OpenFreeMap tiles that the map itself uses.
"""
import gzip, json, math, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

Z = 12
UA = {"User-Agent": "Mozilla/5.0"}


def get(u):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
    return gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b


def varint(b, i):
    v = s = 0
    while True:
        c = b[i]
        i += 1
        v |= (c & 127) << s
        s += 7
        if c < 128:
            return v, i


def fields(b):
    """(field number, value) of a protobuf message."""
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        w = k & 7
        if w == 0:
            v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i)
            v, i = b[i:i + n], i + n
        else:
            n = 8 if w == 1 else 4
            v, i = b[i:i + n], i + n
        yield k >> 3, v


def packed(b):
    i, out = 0, []
    while i < len(b):
        v, i = varint(b, i)
        out.append(v)
    return out


@lru_cache(None)
def tile(x, y):
    """Runways in a tile: (is a line, [(lon, lat), ...])."""
    out = []
    for n, layer in fields(get(TILES.format(z=Z, x=x, y=y))):
        L = list(fields(layer)) if n == 3 else []
        if not any(k == 1 and v == b"aeroway" for k, v in L):
            continue
        keys = [v.decode() for k, v in L if k == 3]
        vals = [next((w.decode() for m, w in fields(v) if m == 1), None) for k, v in L if k == 4]
        ext = next((v for k, v in L if k == 5), 4096)
        for k, v in L:
            if k != 2:
                continue
            f = dict(fields(v))
            t = packed(f.get(2, b""))
            if {keys[t[i]]: vals[t[i + 1]] for i in range(0, len(t), 2)}.get("class") != "runway" or f.get(3) not in (2, 3):
                continue
            g, i, cx, cy, part = packed(f[4]), 0, 0, 0, []
            parts = []
            while i < len(g):
                cmd, cnt = g[i] & 7, g[i] >> 3
                i += 1
                if cmd == 7:
                    continue
                for _ in range(cnt):
                    cx += (g[i] >> 1) ^ -(g[i] & 1)
                    cy += (g[i + 1] >> 1) ^ -(g[i + 1] & 1)
                    i += 2
                    if cmd == 1:
                        part = []
                        parts.append(part)
                    wx, wy = (x + cx / ext) / 2 ** Z, (y + cy / ext) / 2 ** Z
                    part.append((wx * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * wy))))))
            out += [(f[3] == 2, p) for p in parts if len(p) > 1]
    return out


def tiles(la, lo, km=3):
    dy, dx = km / 111.2, km / 111.2 / math.cos(math.radians(la))
    q = lambda la, lo: (int((lo + 180) / 360 * 2 ** Z), int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2 ** Z))
    (x0, y0), (x1, y1) = q(la + dy, lo - dx), q(la - dy, lo + dx)
    return [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]


def runways(la, lo):
    """Runways near a point: (is a line, direction below 180, length, middle x, middle y) in metres east and north of it."""
    kx, out = 111200 * math.cos(math.radians(la)), []
    for line, p in [r for t in tiles(la, lo) for r in tile(*t)]:
        P = [((q[0] - lo) * kx, (q[1] - la) * 111200) for q in p]
        # the direction of the longest side; the ends are the furthest points along it, the middle halfway across
        a, b = max(zip(P, P[1:]), key=lambda s: math.dist(*s))
        h = math.atan2(b[0] - a[0], b[1] - a[1]) % math.pi
        s, c = math.sin(h), math.cos(h)
        U, V = [x * s + y * c for x, y in P], [x * c - y * s for x, y in P]
        if line and max(V) - min(V) > 60:
            continue
        out.append([line, h, min(U), max(U), (min(V) + max(V)) / 2])
    # pieces of one runway (cut at tile edges and crossings) together again
    out.sort(key=lambda r: r[2] - r[3])
    done = []
    for r in out:
        for q in done:
            m, s, c = (r[2] + r[3]) / 2, math.sin(r[1]), math.cos(r[1])
            x, y = m * s + r[4] * c, m * c - r[4] * s
            s, c = math.sin(q[1]), math.cos(q[1])
            u, v, hl = x * s + y * c, x * c - y * s, (r[3] - r[2]) / 2
            if q[0] == r[0] and abs(v - q[4]) < 20 and abs((r[1] - q[1] + math.pi / 2) % math.pi - math.pi / 2) < .1 and u - hl < q[3] + 60 and u + hl > q[2] - 60:
                q[2], q[3] = min(q[2], u - hl), max(q[3], u + hl)
                break
        else:
            done.append(list(r))
    return [(r[0], math.degrees(r[1]), r[3] - r[2], (r[2] + r[3]) / 2 * math.sin(r[1]) + r[4] * math.cos(r[1]), (r[2] + r[3]) / 2 * math.cos(r[1]) - r[4] * math.sin(r[1])) for r in done]


def main():
    global TILES
    missing = "--missing" in sys.argv
    fill = missing or "--fill" in sys.argv
    sys.argv = [a for a in sys.argv if a not in ("--fill", "--missing")]
    site, hla, hlo, dec = sys.argv[1], *map(float, sys.argv[2:5])
    TILES = json.loads(get("https://tiles.openfreemap.org/planet"))["tiles"][0]
    d = json.load(open(site))
    A = d["ref"].get("afx") or d["ref"]["afi"]
    pos = [(hla - o["y"] / 111.2, hlo + o["x"] / 111.2 / math.cos(math.radians(hla))) for o in A]
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda t: tile(*t), {t for p in pos for t in tiles(*p)}))
    n, off, no = 0, [], []
    for o, (la, lo) in zip(A, pos):
        if missing and "rwl" in o:
            continue
        old, best = o.pop("rwl", None), None
        for line, h, l, x, y in runways(la, lo):
            dh = abs((h - o["rd"] - dec + 90) % 180 - 90) if o.get("rd") is not None else 0
            dl = abs(math.log(l / o["rl"])) if o.get("rl") else 0
            r = math.hypot(x, y)
            sure = o.get("rl") and o.get("rd") is not None and dh < 6 and dl < .15
            loose = fill and not old and dl < .1 and r < 600
            if l < 250 or dh > (25 if loose else 12) or dl > .5 or r > (2500 if sure else 1200):
                continue
            # not the runway of a neighbour
            if r > 300 and any(q is not o and math.hypot((q["x"] - o["x"]) * 1000 - x, (o["y"] - q["y"]) * 1000 - y) < r for q in A):
                continue
            s = r / 1000 + dh / 12 + dl * 2 + (0 if line else .3)
            if best is None or s < best[0]:
                best = s, h, l, x, y
        if not best:
            if old:
                o["rwl"] = old
            no.append(o["n"])
            continue
        s, h, l, x, y = best
        dx, dy, kx = math.sin(math.radians(h)) * l / 2, math.cos(math.radians(h)) * l / 2, 111200 * math.cos(math.radians(la))
        if o.get("rd") is not None and abs((h - o["rd"] - dec + 180) % 360 - 180) > 90:
            dx, dy = -dx, -dy
        o["rwl"] = [round(v, 5) for v in (lo + (x - dx) / kx, la + (y - dy) / 111200, lo + (x + dx) / kx, la + (y + dy) / 111200)]
        n += 1
        off.append((round(math.hypot(x, y)), o["n"]))
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    off.sort(reverse=True)
    print(site, len(A), "airfields,", n, "runways found; over 150 m from the airfield's point:", sum(q[0] > 150 for q in off), off[:12], "none:", no)


main()
