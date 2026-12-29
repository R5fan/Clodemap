#!/usr/bin/env python3
"""Airfields of the Alps area: all of openAIP's, the gliding fields marked, the best known ones on top. Writes sites/alps-af.json ({"afi": [...]}).

Usage: alpsaf.py sites/alps-af.json file.geojson [file ...]        (openAIP exports of fr it ch at de si hr cz hu, see airfields.py)
then:  runways.py --numbers sites/alps-af.json 43.7378 5.7847 0 file.geojson [file ...]
       rwyosm.py sites/alps-af.json 43.7378 5.7847 0
A file of its own, next to alps.json (airspace): the main site reads alps.json too, so airfields for /test/ alone can't go in there.
t: 1 = well known gliding field (always on the map), 2 = other gliding field, 3 = any other airfield (only when zoomed in).
Gliding fields (December 2026): club lists of thermiker.com for France, Austria, Switzerland, Italy, Slovenia and Bavaria, the BWLV's list for
Baden-Wuerttemberg, and openAIP's own glider sites. Well known: a choice, from the destinations on glidingatlas.com and thermiker.com, the
national centres and places of championships; not a ranking by number of flights.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

LA, LO = 43.7378, 5.7847
BOX = 41.3, 4.4, 50.5, 17.4  # the area as in HOWN.alps in index.html
# ICAO code, or name in openAIP: (name on the map, club)
TOP = {
    # France
    "LFNF": ("Vinon", "Association Aéronautique Verdon Alpilles"), "LFMX": ("Saint-Auban", "Centre National de Vol en Planeur"),
    "LFNS": ("Sisteron", "Aéroclub International Sisteron"), "LFNA": ("Gap-Tallard", "Aéroclub Alpin"),
    "LFTM": ("Serres", "FlySerres"), "LFNJ": ("Aspres", "Association Aéronautique d'Aspres sur Buëch"),
    "LFMR": ("Barcelonnette", "Centre de Vol à Voile de l'Ubaye"), "LFNC": ("Saint-Crépin", "Aéroclub Guil et Durance"),
    "LFTP": ("Puimoisson", "Centre de Vol à Voile de Puimoisson"), "LFMF": ("Fayence", "Association Aéronautique Provence Côte d'Azur"),
    "LFNZ": ("Romanin", "Aéroclub Saint-Rémy les Alpilles"), "LFLE": ("Challes-les-Eaux", "Centre Savoyard de Vol à Voile Alpin"),
    "LFLG": ("Le Versoud", "Grenoble Vol à Voile"), "LA MOTTE DU CAIRE": ("La Motte-du-Caire", "Vol à Voile La Motte-du-Caire"),
    # Italy
    "LIQN": ("Rieti", "Aero Club Centrale di Volo a Vela"), "LILC": ("Varese Calcinate", "Aero Club Adele Orsi"),
    "LILB": ("Alzate Brianza", "Aero Club Volovelistico Lariano"), "LILV": ("Valbrembo", "Aero Club Volovelistico Alpino"),
    "LIMA": ("Torino Aeritalia", "Aero Club Torino"), "LIDH": ("Thiene", "Aero Club Prealpi Venete"), "LIMW": ("Aosta", "Aero Club Valle d'Aosta"),
    "LIPB": ("Bolzano", "Aero Club di Bolzano"),
    # Switzerland
    "LSZX": ("Schänis", "Segelfluggruppe Lägern"), "LSZS": ("Samedan", "Club svoul a vela Muottas"), "LSPU": ("Münster", None),
    "LSTZ": ("Zweisimmen", "Segelfluggruppe Zweisimmen"), "LSTR": ("Montricher", "Groupe Genevois de Vol à Voile"),
    "LSZF": ("Birrfeld", "Segelfluggruppe Birrfeld"), "LSGB": ("Bex", "Groupement de vol à voile de Bex"),
    # Austria
    "LOGO": ("Niederöblarn", "Alpenflugzentrum Niederöblarn"), "LOWI": ("Innsbruck", "Innsbrucker Segelfliegervereinigung"),
    "LOIK": ("Kufstein", "FC Kufstein"), "LOIJ": ("St. Johann", "FC St. Johann in Tirol"), "LOWZ": ("Zell am See", "LSV Zell/See"),
    "LOKL": ("Lienz-Nikolsdorf", "Fliegerclub Lienzer Dolomiten"), "LOKF": ("Feldkirchen", "FSV Feldkirchen"), "LOKN": ("Nötsch", "FSV Nötsch"),
    "LOGM": ("Mariazell", "SFC Mariazell"), "LOXN": ("Wiener Neustadt West", "FRA Wiener Neustadt"), "LOAS": ("Spitzerberg", "Flugsportzentrum Spitzerberg"),
    # Germany
    "UNTERWOESSEN": ("Unterwössen", "Deutsche Alpensegelflugschule Unterwössen"), "KOENIGSDORF": ("Königsdorf", "Segelflugzentrum Königsdorf"),
    "EDST": ("Hahnweide", "Fliegergruppe Wolf Hirth"), "EDER": ("Wasserkuppe", None), "KLIPPENECK": ("Klippeneck", "Aero-Club Klippeneck"),
    "HORNBERG": ("Hornberg", "Fliegergruppe Schwäbisch Gmünd"), "EDPA": ("Aalen-Elchingen", "Luftsportring Aalen"),
    "EDQE": ("Burg Feuerstein", "Luftsport Club Burg Feuerstein"), "EDQD": ("Bayreuth", "Luftsportgemeinschaft Bayreuth"),
    # Slovenia
    "LJBL": ("Lesce-Bled", "Alpski letalski center Lesce"), "LJCL": ("Celje", "Aeroklub Celje"), "LJPT": ("Ptuj", "Aeroklub Ptuj"),
}
CLUB = {
    "LFNH": "Association Vélivole de Carpentras", "LFNE": "Centre de Vol à Voile de la Crau", "LFNT": "Les Planeurs Avignon-Pujaut",
    "LFHE": "Vercors Vol à Voile", "LFLU": "Valence Planeur", "LFHJ": "Centre de Vol à Voile Lyonnais", "LFGG": "Association Belfortaine de Vol à Voile",
    "LFSA": "Aéroclub du Doubs", "LFSV": "Aéroclub Albert Mangeot", "SEYNE LES ALPES": "Association Vélivole de Seyne-les-Alpes",
    "LIDA": "Associazione Volovelistica Carlo Deslex", "LIDT": "CUS Trento", "LIMR": "Volo a Vela Novi Ligure", "LIKH": "A.V.R.O.",
    "ENEMONZO": "Centro Volovelistico del Nord Est", "STERZING": "Segelfluggruppe Sterzing", "LILO": "Aero Club di Sondrio",
    "LIDB": "Aero Club Arturo dell'Oro", "LIPN": "Associazione Volovelistica Scaligera", "LILE": "Aero Club di Biella",
    "LIVD": "Aero Club Amici del Volo Alta Pusteria",
    "LSZU": "Segelfluggruppe Zürich", "LSZI": "Segelfluggruppe Basel Fricktal", "LSPD": "Segelfluggruppe Dittingen", "LSPL": "Segelfluggruppe Oberaargau",
    "LSZJ": "Groupe vol à voile Courtelary", "LSTB": "Segelfluggruppe Freiburg", "LSGT": "Groupe vol à voile Gruyère",
    "LSZM": "Segelfluggruppe Glarnerland", "LSZO": "Segelfluggruppe Pilatus", "LSZC": "Segelfluggruppe Nidwalden", "LSPG": "Segelfluggruppe Obwalden",
    "LSZG": "Fluggruppe Solothurn", "LSPO": "Segelfluggruppe Olten", "LSZE": "Segelfluggruppe Bad Ragaz", "LSPA": "Segelfluggruppe Cumulus",
    "LSGY": "Groupe vol à voile Yverdon", "LSZN": "Segelfluggruppe Knonaueramt", "LSZK": "Segelfluggruppe Zürcher Oberland",
    "LSPH": "Segelfluggruppe Winterthur", "LSGS": "Vol à Voile Club Valais",
    "LOGP": "SFC Pinkafeld", "LOKG": "FC Ferlach", "LOKH": "Hirter Flugsportclub", "LOKW": "KLV Wolfsberg", "LOAR": "Sportunion Fliegergruppe Weinviertel",
    "LOAB": "FG Waldviertel", "LOLT": "Flugunion Seitenstetten-Biberbach", "LOAU": "FSV 2000 Stockerau", "LOLO": "FC Linz", "LOLM": "SMBC Kirchdorf/Micheldorf",
    "LOLC": "ASKÖ FSV Linz", "LOSM": "SFC Lungau", "LOXA": "HFSG Grimming", "LOGK": "KSV Kapfenberg", "LOGT": "ASFC Leoben-Timmersdorf",
    "LOGI": "USFC Trieben", "LOGL": "FSC Turnau", "LOXZ": "FSG Steirisches Oberland", "LOIR": "SVA Ausserfern Höfen", "LOIH": "SFG Hohenems",
    "LJAJ": "Aeroklub Josip Križaj", "LJMB": "Letalski center Maribor", "LJMS": "Aeroklub Murska Sobota", "LJNM": "Aeroklub Novo mesto",
    "LJPO": "Aeroklub Postojna", "LJSG": "Koroški aeroklub Slovenj Gradec",
    "BRANNENBURG-GRIESSENBACH": "Flugsportverein Rosenheim", "BENEDIKTBEUERN": "Segelfluggruppe Benediktbeuern", "FUESSEN": "Luftsportverein Füssen",
    "AGATHAZELL": "Luftsportverein Agathazell", "EDMK": "Luftsportgruppe Kempten-Durach", "BAD WOERISHOFEN": "Segelflugverein Bad Wörishofen",
    "GEITAU": "Luftsportclub Schliersee", "EDPC": "Luftsportverein Bad Endorf - Prien", "FARRENBERG": "Flugsportverein Mössingen",
    "EDSG": "Fliegergruppe Grabenstetten-Teck-Lenninger Tal", "EDSF": "Luftsportgemeinschaft Hotzenwald", "EDPU": "Akaflieg Stuttgart",
    "EDQN": "Flugsportgruppe Neustadt/Aisch", "EDMQ": "Segelfluggruppe Donauwörth-Monheim", "EDPE": "Fliegerclub Eichstätt",
}
LOW = {"de", "du", "des", "la", "le", "les", "sur", "sous", "en", "et", "di", "del", "della", "am", "an", "der", "bei", "im", "in", "ob", "aux", "a"}


def key(p):
    return p.get("icaoCode") or "", re.sub(r'\s*"R"\s*$', "", p["name"]).strip()


def small(n):
    w = n.split(" ")
    return " ".join(x.lower() if i and x.lower() in LOW else x for i, x in enumerate(w))


def main():
    site, files = sys.argv[1], sys.argv[2:]
    clean, tmp = [], Path(site).with_suffix(".tmp")
    P, seen = [], set()
    for fn in files:
        d = json.load(open(fn))
        keep = []
        for a in d["features"]:
            (lo, la), p = a["geometry"]["coordinates"][:2], a["properties"]
            if BOX[0] <= la <= BOX[2] and BOX[1] <= lo <= BOX[3] and p["_id"] not in seen:
                seen.add(p["_id"])
                p["key"], p["name"] = key(p), key(p)[1]
                keep.append(a)
        clean += keep
    tmp.write_text(json.dumps({"features": clean}))
    Path(site).unlink(missing_ok=True)
    subprocess.run([sys.executable, str(Path(__file__).with_name("airfields.py")), site, str(LA), str(LO), "3000", str(tmp)], check=True)
    tmp.unlink()
    d = json.load(open(site))
    K = __import__("math").cos(__import__("math").radians(LA)) * 111.2
    at = {(round((a["geometry"]["coordinates"][0] - LO) * K, 2), round(-(a["geometry"]["coordinates"][1] - LA) * 111.2, 2)): a["properties"] for a in clean}
    left = set(TOP) | set(CLUB)
    for o in d["ref"]["afi"]:
        p = at[o["x"], o["y"]]
        k = next((k for k in p["key"] if k in TOP or k in CLUB), None)
        o["n"] = small(o["n"])
        if k in TOP:
            left.discard(k)
            o["t"], (o["n"], c) = 1, TOP[k]
        elif k:
            left.discard(k)
            o["t"], c = 2, CLUB[k]
        else:
            o["t"], c = 2 if p["type"] == 1 else 3, None
        if c:
            o["cl"] = c
    if left:
        sys.exit(f"not in openAIP: {sorted(left)}")
    d["ref"]["afi"].sort(key=lambda o: "".join(c for c in unicodedata.normalize("NFD", o["n"].lower()) if not unicodedata.combining(c)))
    json.dump(d, open(site, "w"), separators=(",", ":"), ensure_ascii=False)
    print({t: sum(o["t"] == t for o in d["ref"]["afi"]) for t in (1, 2, 3)})


if __name__ == "__main__":
    main()
