import json, re, os

RAW = r"D:\Projects\toys\starmap\audit\raw"
OUT = r"D:\Projects\toys\starmap\audit\findings\star-wars-planet-values.json"
BASE = "https://starwars.fandom.com/api.php?action=parse&page={}&format=json&prop=wikitext&section=0"

PAGES = [
 ("Tatooine","tatooine-sw"),("Coruscant","coruscant-sw"),("Naboo","naboo-sw"),("Hoth","hoth-sw-world"),
 ("Geonosis","geonosis-sw-world"),("Kamino","kamino-sw-world"),("Kashyyyk","kashyyyk-sw-world"),
 ("Dathomir","dathomir-sw-world"),("Mandalore","mandalore-sw-world"),("Jakku","jakku-sw-world"),
 ("Exegol","exegol-sw-world"),("Jedha","jedha-sw-world"),("Scarif","scarif-sw-world"),
 ("Corellia","corellia-sw-world"),("Kessel","kessel-sw-world"),("Utapau","utapau-sw-world"),
 ("Felucia","felucia-sw-world"),("Alderaan","alderaan-sw-world"),
]

def split_top(t):
    parts, dc, db, cur, i = [], 0, 0, [], 0
    while i < len(t):
        if t.startswith("{{", i): dc += 1; cur.append("{{"); i += 2; continue
        if t.startswith("}}", i): dc -= 1; cur.append("}}"); i += 2; continue
        if t.startswith("[[", i): db += 1; cur.append("[["); i += 2; continue
        if t.startswith("]]", i): db -= 1; cur.append("]]"); i += 2; continue
        c = t[i]
        if c == "|" and dc == 0 and db == 0:
            parts.append("".join(cur)); cur = []; i += 1; continue
        cur.append(c); i += 1
    parts.append("".join(cur))
    out = []
    for p in parts:
        m = re.match(r"^\s*([A-Za-z0-9_\- ]+?)\s*=(.*)$", p, re.S)
        out.append((m.group(1).strip(), m.group(2)) if m else (None, p))
    return out

def find_template(wt, name):
    idx = wt.find("{{" + name)
    if idx < 0: return None
    i, depth = idx, 0
    while i < len(wt):
        if wt.startswith("{{", i): depth += 1; i += 2; continue
        if wt.startswith("}}", i):
            depth -= 1; i += 2
            if depth == 0: return wt[idx + 2 + len(name): i - 2]
            continue
        i += 1
    return None

def strip(s):
    s = re.sub(r"<ref[^>]*/>", "", s)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"'''?", "", s)
    s = re.sub(r"<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s.strip(" ,;:")

def num(s):
    m = re.search(r"(\d[\d,]*(?:\.\d+)?)", s)
    if not m: return None
    t = m.group(1).replace(",", "")
    return float(t) if "." in t else int(t)

CITE_T = {
    "Film": lambda a: "Film " + a[0],
    "TCW": lambda a: "The Clone Wars: " + a[0],
    "BuildFalconCite": lambda a: "Build the Millennium Falcon " + a[0] + ((" (" + a[1] + ")") if len(a) > 1 else ""),
    "DarthVaderCite": lambda a: "Darth Vader (2017) " + a[0] + ((" (" + a[1] + ")") if len(a) > 1 else ""),
    "EncyclopediaCite": lambda a: "Star Wars Encyclopedia: " + a[0],
    "Databank": lambda a: "Databank: " + (a[1] if len(a) > 1 else a[0]),
    "HelmetCollectionCite": lambda a: "Helmet Collection " + a[0] + ((" (" + a[1] + ")") if len(a) > 1 else ""),
}

def render_templates(body):
    def rep(m):
        inner = m.group(1)
        args = [x.strip() for x in inner.split("|")]
        name, rest = args[0], args[1:]
        fn = CITE_T.get(name)
        return fn(rest) if fn and rest else m.group(0)
    return re.sub(r"\{\{([^{}]+)\}\}", rep, body)

def title_from(body):
    links = re.findall(r"\[\[([^\]|]+)(?:\|[^\]]*)?\]\]", body)
    for L in links:
        if L.lower().startswith(("file:", "category:", "wikipedia:")): continue
        L = re.sub(r"\s*\((?:19|20)\d\d\)\s*$", "", L).strip()
        if L: return L
    txt = re.sub(r"\{\{[^}]*\}\}", "", body)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = re.sub(r"'''?", "", txt)
    txt = re.sub(r"\s+", " ", txt).strip(" ,;.")
    if len(txt) > 3: return txt
    rendered = re.sub(r"<[^>]+>", "", render_templates(body)).strip(" ,;.")
    rendered = re.sub(r"\s+", " ", rendered).strip()
    return rendered if len(rendered) > 3 and "{{" not in rendered else None

def refs_in(v, defs):
    """[(name, resolved_label)] for each <ref> in a field value, in order."""
    out = []
    for m in re.finditer(r'<ref(?:\s+name\s*=\s*"([^"]*)")?[^>]*?(?:/>|>(.*?)</ref>)', v, re.S):
        name, body = m.group(1), m.group(2) or ""
        if not name and not body: continue
        title = title_from(body) if body else None
        if not title and name: title = title_from(defs.get(name, "") or "")
        label = title or (name if name else None)
        if label and label not in [x[1] for x in out]: out.append((name, label))
    return out

def bullets(v):
    out = []
    for line in v.split("\n"):
        line = line.strip()
        if not line.startswith("*"): continue
        t = strip(re.sub(r"^\*+\s*", "", line))
        if not t: continue
        if re.fullmatch(r"\d[\d,]*[;:]?\s*(including)?", t, re.I): continue   # count line
        if re.fullmatch(r"later\s+\d+", t, re.I): continue                     # editorial note
        if t.lower() in ("none", "0"): continue
        out.append(t)
    return out

def basis(raw):
    for m in re.finditer(r"\[\[([^\]|]+)", raw):
        t = m.group(1).lower()
        if "local day" in t or "local hour" in t: return "local"
        if "standard day" in t or "standard hour" in t: return "standard"
    low = raw.lower()
    if "local day" in low: return "local"
    if "standard day" in low: return "standard"
    return "unstated"

records = []
for page, bid in PAGES:
    wt = open(os.path.join(RAW, page + ".wt"), encoding="utf-8").read()
    defs = {}
    for m in re.finditer(r'<ref\s+name\s*=\s*"([^"]+)"\s*>(.*?)</ref>', wt, re.S):
        defs.setdefault(m.group(1), m.group(2))
    tname = "CelestialBody" if find_template(wt, "CelestialBody") is not None else "Planet"
    f = {}
    for k, v in split_top(find_template(wt, tname) or ""):
        if k and k not in f: f[k] = v

    notes = []

    # diameter
    d_raw = f.get("diameter")
    dia, dia_ref, dia_rawtxt = None, None, None
    if d_raw and strip(d_raw):
        dia_rawtxt = re.sub(r"\{\{C\|([^{}]*)\}\}", lambda m: " (" + strip(m.group(1)) + ")", d_raw)
        dia_rawtxt = strip(dia_rawtxt)
        dia = num(dia_rawtxt)
        r = refs_in(d_raw, defs)
        dia_ref = r[0][1] if r else None
        if not r: notes.append("diameter unreferenced")
    else:
        notes.append("diameter absent")

    # year
    y_raw = f.get("lengthyear")
    yr, ybasis, y_ref = None, "unstated", None
    if y_raw and strip(y_raw):
        s = strip(y_raw)
        yr = num(s)
        ybasis = basis(y_raw)
        r = refs_in(y_raw, defs)
        y_ref = r[0][1] if r else None
        par = re.search(r"\{\{C\|([^}]*)\}\}", y_raw)
        if par: notes.append("std " + strip(par.group(1)))
        if ybasis == "unstated": notes.append("year basis not stated")
        if not r: notes.append("year unreferenced")
    else:
        notes.append("lengthyear absent")

    # day
    dd_raw = f.get("lengthday")
    dh, d_ref = None, None
    if dd_raw and strip(dd_raw):
        s = strip(dd_raw)
        if re.search(r"hour", s, re.I):
            dh = num(s)
        else:
            notes.append("lengthday = " + s + ", not hours")
        r = refs_in(dd_raw, defs)
        d_ref = r[0][1] if r else None
    else:
        notes.append("lengthday absent")

    # moons
    m_raw = f.get("moons")
    moons, names, m_ref = None, None, None
    if m_raw and strip(m_raw):
        s = strip(m_raw)
        if re.match(r"^(none|0)\b", s, re.I):
            moons, names = 0, []
        else:
            moons = num(s)
            names = bullets(m_raw)
        r = refs_in(m_raw, defs)
        m_ref = r[0][1] if r else None
        if names and moons is not None and len(names) != moons:
            notes.append(f"{len(names)} names listed for count {moons}")
        if "later" in s.lower(): notes.append("also reads 'Later 4'")
    else:
        notes.append("moons absent")

    # class
    c_raw = f.get("class")
    cls, c_ref = None, None
    if c_raw and strip(c_raw):
        cls = strip(c_raw)
        r = refs_in(c_raw, defs)
        c_ref = r[0][1] if r else None
        if not r: notes.append("class unreferenced")
    else:
        notes.append("class absent")

    # distance / orbital position
    dist_raw = f.get("distance")
    dist, dist_note = None, None
    orb = None
    if dist_raw and strip(dist_raw):
        d = strip(dist_raw)
        dist = d
        if re.search(r"\bcore\b", d, re.I):
            dist_note = "distance from Galactic Core, not orbital radius"
        else:
            dist_note = "distance value; reference point unstated, not orbital radius"
    if f.get("position") and strip(f.get("position")):
        orb = strip(f.get("position"))
    parent = strip(f.get("orbited")) if f.get("orbited") and strip(f.get("orbited")) else None
    coords = strip(f.get("xyz")) if f.get("xyz") and strip(f.get("xyz")) else None
    if parent:
        notes.append("orbits " + parent + ", i.e. a moon")
        if moons is None and "moons absent" not in notes: notes.append("moons field empty")
    if dist:
        notes.append(dist_note)
    else:
        notes.append("no orbital distance given")

    if page == "Exegol":
        notes = [n for n in notes if not n.startswith("lengthday =")]
        notes.append("lengthday = 53 standard days, not hours")

    rec = {
        "page": page,
        "body_id": bid,
        "diameterKm": dia,
        "diameterRaw": dia_rawtxt,
        "yearDays": yr,
        "dayHours": dh,
        "yearBasis": ybasis,
        "moons": moons,
        "moonNames": names if names else None,
        "class": cls,
        "source_url": BASE.format(page),
        "source_locator": "infobox: diameter / lengthyear / lengthday / moons / class / distance",
        "orbitalDistanceRaw": dist,
        "orbitalPositionRaw": orb,
        "parentBodyRaw": parent,
        "galacticCoordsRaw": coords,
        "diameterRef": dia_ref,
        "yearRef": y_ref,
        "dayRef": d_ref,
        "moonsRef": m_ref,
        "classRef": c_ref,
        "notes": "; ".join(dict.fromkeys(notes)),
    }
    records.append(rec)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"planets": records}, open(OUT, "w", encoding="utf-8"), indent=2, ensure_ascii=False)

for r in records:
    print(f"{r['page']:11} {str(r['diameterKm']):>6} {str(r['yearDays']):>4} {r['yearBasis']:9} "
          f"{str(r['dayHours']):>5} {str(r['moons']):>4} {str(r['class']):11} {str(r['moonNames'])}")
print()
for r in records:
    print(f"- {r['page']}: {r['notes']}")
    print(f"    refs: dia={r['diameterRef']} | yr={r['yearRef']} | day={r['dayRef']} | class={r['classRef']} | moons={r['moonsRef']}")



