import json, re, os

RAW = r"D:\Projects\toys\starmap\audit\raw"
PAGES = ["Tatooine","Coruscant","Naboo","Hoth","Geonosis","Kamino","Kashyyyk","Dathomir",
         "Mandalore","Jakku","Exegol","Jedha","Scarif","Corellia","Kessel","Utapau","Felucia","Alderaan"]

def clean_cite(s):
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\{\{C\|.*?\}\}", "", s, flags=re.S)
    s = re.sub(r"\{\{(?:Film|TCW|TROS|TFA)\|([^}]*)\}\}", r"Film \1", s)
    s = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"'''?", "", s)
    s = re.sub(r"\{\{[^}]*\}\}", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s.strip(" ,;:.")

refmap = {}
per_page_defs = {}
for page in PAGES:
    wt = open(os.path.join(RAW, page + ".wt"), encoding="utf-8").read()
    defs = {}
    for m in re.finditer(r'<ref\s+name\s*=\s*"([^"]+)"\s*>(.*?)</ref>', wt, re.S):
        defs.setdefault(m.group(1), clean_cite(m.group(2)))
    per_page_defs[page] = defs
    for k, v in defs.items():
        refmap.setdefault(k, v)

json.dump(refmap, open(r"D:\Projects\toys\starmap\audit\refmap.json","w",encoding="utf-8"), indent=1, ensure_ascii=False)
print("refs defined:", len(refmap))
for k, v in sorted(refmap.items()):
    print(f"  {k!r:42} -> {v!r}")

# lead text (after infobox) sanity scan
print("\n\n=== LEAD SCAN ===")
for page in PAGES:
    wt = open(os.path.join(RAW, page + ".wt"), encoding="utf-8").read()
    # remove infobox template
    i = wt.find("{{CelestialBody")
    depth = 0; j = i
    while j < len(wt):
        if wt.startswith("{{", j):
            depth += 1; j += 2; continue
        if wt.startswith("}}", j):
            depth -= 1; j += 2
            if depth == 0: break
            continue
        j += 1
    lead = wt[j:]
    lead = re.sub(r"<ref[^>]*/>", "", lead)
    lead = re.sub(r"<ref[^>]*>.*?</ref>", "", lead, flags=re.S)
    lead = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", lead)
    lead = re.sub(r"\{\{[^}]*\}\}", "", lead)
    lead = re.sub(r"'''?", "", lead)
    lead = re.sub(r"\s+", " ", lead)
    hits = []
    for kw in ["kilometer", "km ", "diameter", "standard day", "local day", "gas giant", "terrestrial",
               "orbit", "light year", "moon"]:
        if kw in lead.lower():
            hits.append(kw)
    print(f"{page}: {hits}")
