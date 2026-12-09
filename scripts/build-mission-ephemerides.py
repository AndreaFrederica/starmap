"""Build the bundled heliocentric spacecraft tracks from NASA/JPL Horizons."""
import csv
from datetime import datetime, timezone, timedelta
import json
from math import dist
from pathlib import Path
from time import sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

API = "https://ssd.jpl.nasa.gov/api/horizons.api"
ROOT = Path(__file__).resolve().parents[1] / "public/data/missions"
MISSIONS = {
    "voyager-1": ("-31", "1977-09-06", "1980-11-16", "12 h", [
        "1979-03-05", "1980-11-12",
    ]),
    "galileo": ("-77", "1989-10-19 01:28:38", "2003-09-21 18:56", "6 h", [
        "1990-02-10", "1990-12-08", "1991-10-29", "1992-12-08",
        "1993-08-28", "1995-12-07", "2003-09-21",
    ]),
    "new-horizons": ("-98", "2006-01-20", "2019-01-04", "12 h", [
        "2007-02-28", "2015-07-14", "2019-01-01",
    ]),
    "rosetta": ("-226", "2004-03-03", "2016-09-30 10:38", "6 h", [
        "2005-03-04", "2007-02-25", "2007-11-13", "2008-09-05",
        "2009-11-13", "2010-07-10", "2014-08-06", "2014-11-12", "2016-09-30",
    ]),
    "voyager-2": ("-32", "1977-08-20 15:31:45", "1989-09-01", "12 h", [
        "1979-07-09", "1981-08-26", "1986-01-24", "1989-08-25",
    ]),
    "cassini": ("-82", "1997-10-15 09:26:09", "2017-09-15 10:31", "6 h", [
        "1998-04-26", "1999-06-24", "1999-08-18", "2000-12-30", "2004-07-01",
        "2004-10-26", "2005-01-14", "2005-07-14", "2017-04-26", "2017-09-15",
    ]),
    "bepicolombo": ("-121", "2018-10-21", "2025-01-10", "12 h", {
        "2020-04-10": "earth", "2020-10-15": "venus", "2021-08-10": "venus",
        "2021-10-01": "mercury", "2022-06-23": "mercury", "2023-06-19": "mercury",
        "2024-09-04": "mercury", "2024-12-01": "mercury", "2025-01-08": "mercury",
    }),
    "parker-solar-probe": ("-96", "2018-08-13", "2025-06-21", "12 h", {
        "2018-10-03": "venus", "2019-12-26": "venus", "2020-07-11": "venus",
        "2021-02-20": "venus", "2021-10-16": "venus", "2023-08-21": "venus",
        "2024-11-06": "venus",
    }),
    "messenger": ("-236", "2004-08-04", "2015-04-30 19:00", "6 h", {
        "2005-08-02": "earth", "2006-10-24": "venus", "2007-06-05": "venus",
        "2008-01-14": "mercury", "2008-10-06": "mercury", "2009-09-29": "mercury",
    }),
}
PLANETS = {"mercury": ("199", 2439.7), "venus": ("299", 6051.8), "earth": ("399", 6378.1)}

def query(command, start, stop, step, center="500@10"):
    fields = dict(COMMAND=command, CENTER=center, EPHEM_TYPE="VECTORS",
                  START_TIME=start, STOP_TIME=stop, STEP_SIZE=step, TIME_TYPE="UT",
                  REF_SYSTEM="ICRF", REF_PLANE="FRAME", OUT_UNITS="KM-S", VEC_TABLE="2",
                  CSV_FORMAT="YES", OBJ_DATA="NO", MAKE_EPHEM="YES")
    params = {"format": "json", **{key: f"'{value}'" for key, value in fields.items()}}
    for attempt in range(5):
        try:
            with urlopen(f"{API}?{urlencode(params)}", timeout=90) as response:
                result = json.load(response)
            break
        except HTTPError as error:
            if error.code not in (429, 502, 503, 504) or attempt == 4:
                raise
            sleep(2 ** attempt)
    block = result["result"]
    if "$$SOE" not in block:
        raise ValueError(result.get("error", block))
    rows = {}
    for row in csv.reader(block.split("$$SOE", 1)[1].split("$$EOE", 1)[0].strip().splitlines()):
        utc = datetime.strptime(row[1].strip().removeprefix("A.D. "), "%Y-%b-%d %H:%M:%S.%f")
        rows[int(utc.replace(tzinfo=timezone.utc).timestamp())] = [float(value) for value in row[2:8]]
    return rows

def simplify(samples, anchors):
    keep = set(anchors)
    stack = list(zip(anchors, anchors[1:]))
    while stack:
        left, right = stack.pop()
        t0, *a = samples[left]
        t1, *b = samples[right]
        worst = 0
        candidate = None
        for index in range(left + 1, right):
            t, *point = samples[index]
            f = (t - t0) / (t1 - t0)
            # Preserve close orbital arcs and bound the time-interpolated position error.
            dt = t1 - t0
            h00, h10 = 2*f**3 - 3*f**2 + 1, f**3 - 2*f**2 + f
            h01, h11 = -2*f**3 + 3*f**2, f**3 - f**2
            estimate = [h00*a[i] + h10*dt*a[i+3] + h01*b[i] + h11*dt*b[i+3] for i in range(3)]
            error = dist(point[:3], estimate)
            if error > worst:
                worst, candidate = error, index
        if worst > 250 and candidate is not None:
            keep.add(candidate)
            stack.extend(((left, candidate), (candidate, right)))
    return [samples[index] for index in sorted(keep)]

def build(name, mission):
    command, start, stop, step, encounters = mission
    rows = query(command, start, stop, step)
    # Windows preserve the shape of the closest flybys and insertion arcs.
    stop_utc = datetime.fromisoformat(stop)
    def window(encounter):
        date = datetime.fromisoformat(encounter)
        end = min(date + timedelta(days=1), stop_utc)
        return query(command, str(date - timedelta(days=1)), str(end), "20 m")
    for encounter in encounters:
        rows.update(window(encounter))
    rows.update(query(command, str(stop_utc - timedelta(minutes=1)), stop, "1 m"))
    start_utc = min(rows)
    end_utc = int(stop_utc.replace(tzinfo=timezone.utc).timestamp())
    samples = [[epoch - start_utc, *[round(value, 4 if i < 3 else 7) for i, value in enumerate(state)]]
               for epoch, state in sorted(rows.items()) if epoch <= end_utc]
    anchors = sorted({0, len(samples) - 1, *range(0, len(samples), 200)})
    data = simplify(samples, anchors)
    payload = {"startEpochMs": start_utc * 1000, "samples": data}
    ROOT.mkdir(parents=True, exist_ok=True)
    if isinstance(encounters, dict):
        payload["encounters"] = {}
        centers = {}
        for body in sorted(set(encounters.values())):
            code, _ = PLANETS[body]
            vectors = query(code, start, str(stop_utc + timedelta(days=2)), "1 d")
            centers[body] = [[epoch, *[round(value, 6) for value in state]]
                             for epoch, state in sorted(vectors.items())]
        for date, body in encounters.items():
            code, radius = PLANETS[body]
            day = datetime.fromisoformat(date)
            relative = query(command, str(day - timedelta(hours=12)), str(day + timedelta(hours=36)), "5 m", f"500@{code}")
            closest = min(relative, key=lambda epoch: dist(relative[epoch][:3], (0, 0, 0)))
            refined = query(command, utc_string(closest - 300), utc_string(closest + 300), "1 m", f"500@{code}")
            closest = min(refined, key=lambda epoch: dist(refined[epoch][:3], (0, 0, 0)))
            altitude = round(dist(refined[closest][:3], (0, 0, 0)) - radius)
            if closest in (min(refined), max(refined)) or not (0 <= altitude <= 50_000):
                raise ValueError(f"{name} {date}: unexpected flyby altitude {altitude} km")
            payload["encounters"][date] = {"epochMs": closest * 1000, "altitudeKm": altitude}
        (ROOT / f"{name}-centers.json").write_text(json.dumps(centers, separators=(",", ":")) + "\n",
                                                  encoding="utf-8")
    (ROOT / f"{name}.json").write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    print(name, len(samples), "source states,", len(data), "retained", flush=True)

def utc_string(epoch):
    return datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["cassini-centers"]:
        positions = {}
        for name, code, step in [("saturn", "699", "2 d"), ("titan", "606", "6 h")]:
            vectors = query(code, "1997-10-15" if name == "saturn" else "2004-06-30",
                            "2017-09-17", step)
            positions[name] = [[epoch, *[round(value, 6) for value in state]]
                               for epoch, state in sorted(vectors.items())]
        ROOT.mkdir(parents=True, exist_ok=True)
        (ROOT / "cassini-centers.json").write_text(json.dumps(positions, separators=(",", ":")) + "\n",
                                                    encoding="utf-8")
    else:
        for mission_name in sys.argv[1:] or MISSIONS:
            build(mission_name, MISSIONS[mission_name])
