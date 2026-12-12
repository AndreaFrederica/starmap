import json, re, os

OUT = r"D:\Projects\toys\starmap\audit\findings\star-wars-planet-values.json"
RAW = r"D:\Projects\toys\starmap\audit\raw"
d = json.load(open(OUT, encoding="utf-8"))
P = d["planets"]

REQ = ["page","body_id","diameterKm","diameterRaw","yearDays","dayHours","yearBasis","moons",
       "moonNames","class","source_url","source_locator","notes"]
MAP = {"Tatooine":"tatooine-sw","Coruscant":"coruscant-sw","Naboo":"naboo-sw","Hoth":"hoth-sw-world",
 "Geonosis":"geonosis-sw-world","Kamino":"kamino-sw-world","Kashyyyk":"kashyyyk-sw-world",
 "Dathomir":"dathomir-sw-world","Mandalore":"mandalore-sw-world","Jakku":"jakku-sw-world",
 "Exegol":"exegol-sw-world","Jedha":"jedha-sw-world","Scarif":"scarif-sw-world",
 "Corellia":"corellia-sw-world","Kessel":"kessel-sw-world","Utapau":"utapau-sw-world",
 "Felucia":"felucia-sw-world","Alderaan":"alderaan-sw-world"}

errs = []
assert len(P) == 18, len(P)
seen = set()
for r in P:
    pg = r["page"]
    if pg in seen: errs.append(f"dup {pg}")
    seen.add(pg)
    for k in REQ:
        if k not in r: errs.append(f"{pg}: missing key {k}")
    if MAP.get(pg) != r["body_id"]: errs.append(f"{pg}: body_id {r['body_id']} != {MAP.get(pg)}")
    if r["yearBasis"] not in ("local","standard","unstated"): errs.append(f"{pg}: bad basis")
    if not r["source_url"].startswith("https://starwars.fandom.com/api.php?action=parse&page="):
        errs.append(f"{pg}: bad url")
    if not r["source_url"].endswith("&format=json&prop=wikitext&section=0"):
        errs.append(f"{pg}: bad url tail")

# independent re-derivation from raw wikitext
def field(wt, key):
    m = re.search(r"(?m)^\|" + key + r"=(.*(?:\n(?!\|)[^\n]*)*)", wt)
    return m.group(1).strip() if m else None

def n(s):
    m = re.search(r"(\d[\d,]*(?:\.\d+)?)", s or "")
    return None if not m else (float(m.group(1).replace(",", "")) if "." in m.group(1) else int(m.group(1).replace(",", "")))

for r in P:
    wt = open(os.path.join(RAW, r["page"] + ".wt"), encoding="utf-8").read()
    dia_src = field(wt, "diameter"); yr_src = field(wt, "lengthyear")
    mo_src = field(wt, "moons")
    if n(dia_src) != r["diameterKm"]: errs.append(f"{r['page']}: diameter {r['diameterKm']} vs raw {n(dia_src)}")
    if n(yr_src) != r["yearDays"]: errs.append(f"{r['page']}: year {r['yearDays']} vs raw {n(yr_src)}")
    mcount = 0 if re.match(r"^(none|0)\b", (mo_src or "").strip(), re.I) else n(mo_src)
    if mcount != r["moons"]: errs.append(f"{r['page']}: moons {r['moons']} vs raw {mcount}")
    # day
    dd = field(wt, "lengthday")
    if dd and "hour" in dd.lower():
        if n(dd) != r["dayHours"]: errs.append(f"{r['page']}: day {r['dayHours']} vs raw {n(dd)}")
    else:
        if r["dayHours"] is not None: errs.append(f"{r['page']}: day should be null, got {r['dayHours']}")

print("ERRORS:", len(errs))
for e in errs: print("  !", e)
print("\nRecords:", len(P), "| fields per record:", len(P[0]))
print("null diameter:", [r['page'] for r in P if r['diameterKm'] is None])
print("null year:", [r['page'] for r in P if r['yearDays'] is None])
print("null day:", [r['page'] for r in P if r['dayHours'] is None])
print("null moons:", [r['page'] for r in P if r['moons'] is None])
print("null class:", [r['page'] for r in P if r['class'] is None])
print("non-standard/ local years:", [(r['page'], r['yearBasis'], r['yearDays']) for r in P if r['yearBasis'] != 'standard'])
