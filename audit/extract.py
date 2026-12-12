import json, re, os

RAW = r"D:\Projects\toys\starmap\audit\raw"
PAGES = ["Tatooine","Coruscant","Naboo","Hoth","Geonosis","Kamino","Kashyyyk","Dathomir",
         "Mandalore","Jakku","Exegol","Jedha","Scarif","Corellia","Kessel","Utapau","Felucia","Alderaan"]
KEYS = ["name","region","sector","system","coordinates","xyz","distance","suns","orbited","position",
        "moons","routes","lengthday","lengthyear","class","diameter","atmosphere","climate","gravity",
        "terrain","water","interest","flora","fauna","species","language","population","affiliation",
        "otherspecies","government","demonym","cities","imports","exports","exports","artifacts","ships"]

def split_top(template):
    """Split template body on | at brace/bracket depth 0, return list of (key, value) or (None, text)."""
    parts, depth_c, depth_b = [], 0, 0
    cur = []
    i = 0
    while i < len(template):
        c = template[i]
        if template.startswith("{{", i):
            depth_c += 1; cur.append("{{"); i += 2; continue
        if template.startswith("}}", i):
            depth_c -= 1; cur.append("}}"); i += 2; continue
        if template.startswith("[[", i):
            depth_b += 1; cur.append("[["); i += 2; continue
        if template.startswith("]]", i):
            depth_b -= 1; cur.append("]]"); i += 2; continue
        if c == "|" and depth_c == 0 and depth_b == 0:
            parts.append("".join(cur)); cur = []; i += 1; continue
        cur.append(c); i += 1
    parts.append("".join(cur))
    out = []
    for p in parts:
        m = re.match(r"^\s*([A-Za-z0-9_\- ]+?)\s*=(.*)$", p, re.S)
        if m:
            out.append((m.group(1).strip(), m.group(2)))
        else:
            out.append((None, p))
    return out

def find_template(wt, name):
    """Return body of {{name ...}} at brace depth 0, first occurrence."""
    idx = wt.find("{{" + name)
    if idx < 0:
        return None
    i = idx; depth = 0
    while i < len(wt):
        if wt.startswith("{{", i):
            depth += 1; i += 2; continue
        if wt.startswith("}}", i):
            depth -= 1; i += 2
            if depth == 0:
                return wt[idx + 2 + len(name): i - 2]
            continue
        i += 1
    return None

def refs(s):
    return re.findall(r'<ref[^>]*name\s*=\s*"?([^">/]+)"?', s)

def strip_markup(s):
    s = re.sub(r"<ref[^>]*/>", "", s)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"\{\{EncyclopediaCite\|([^}|]+)\}\}", r"EncyclopediaCite \1", s)
    s = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"'''?", "", s)
    s = re.sub(r"<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s.strip(" ,;")

def bullets(v):
    """Return list of bullet items from a '*' list value, else single value."""
    if "\n*" not in v and not v.strip().startswith("*"):
        return [v]
    items = []
    for line in v.split("\n"):
        line = line.strip()
        if not line.startswith("*"):
            continue
        line = re.sub(r"^\*+\s*", "", line)
        items.append(line)
    return items

results = []
for page in PAGES:
    wt = open(os.path.join(RAW, page + ".wt"), encoding="utf-8").read()
    body = find_template(wt, "CelestialBody") or find_template(wt, "Planet")
    fields = {}
    if body:
        for k, v in split_top(body):
            if k and k not in fields:
                fields[k] = v
    rec = {"page": page, "fields": {}}
    for k in KEYS:
        if k in fields:
            rec["fields"][k] = fields[k]
    # lead = after the template close
    rec["has_celestialbody"] = body is not None
    rec["template_used"] = "CelestialBody" if find_template(wt, "CelestialBody") else ("Planet" if find_template(wt,"Planet") else None)
    results.append(rec)

json.dump(results, open(r"D:\Projects\toys\starmap\audit\parsed.json","w",encoding="utf-8"), indent=1)
print("done", len(results))
for r in results:
    print("="*70)
    print(r["page"], r["template_used"])
    for k in ("diameter","lengthyear","lengthday","moons","class","distance","position","xyz","orbited","suns"):
        if k in r["fields"]:
            print(f"  {k}: {strip_markup(r['fields'][k])!r}  refs={refs(r['fields'][k])}")
        else:
            print(f"  {k}: --ABSENT--")
