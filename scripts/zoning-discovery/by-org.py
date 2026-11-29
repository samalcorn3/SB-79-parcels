"""Fourth pass: find the city's own ArcGIS Online organisation(s) from any item that names the city,
then list every service in that organisation (including ones the search index omits) and report
polygon layers that have a zoning field, e.g. a parcel layer carrying each parcel's zone.
Usage: python3 -I scripts/zoning-discovery/by-org.py "<City>"  -> JSON lines."""
import warnings; warnings.filterwarnings("ignore")
import sys, json, re, datetime, collections, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

SEARCH = "https://www.arcgis.com/sharing/rest/search"
UA = {"User-Agent": "sb79-parcels-zoning-discovery"}


def get(url, params=None, timeout=25):
    url = url.replace(" ", "%20")
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.load(r)


city = sys.argv[1]
name = city.replace("ñ", "n")
token = re.sub(r"[^a-z]", "", name.lower())
orgs = collections.Counter()
roots = {}
for q in [f'"City of {name}"', f'"{name}" parcels', f'"{name}" city limits', f'"{name}" planning', f'"Town of {name}"']:
    try:
        res = get(SEARCH, {"q": q, "num": 100, "f": "json"}).get("results", [])
    except Exception:
        continue
    for it in res:
        u = it.get("url") or ""
        m = re.match(r"(https://services\d*\.arcgis\.com/([A-Za-z0-9]{16}))/", u)
        if not m:
            continue
        text = (it.get("title", "") + " " + it.get("owner", "")).lower()
        if name.lower() not in text and token[:6] not in re.sub(r"[^a-z]", "", it.get("owner", "").lower()):
            continue
        orgs[m.group(2)] += 1
        roots[m.group(2)] = m.group(1) + "/arcgis/rest/services"

KEEP = re.compile(r"zon|parcel|land|plan|gis|base|public|open|property|lookup|permit|develop|community", re.I)
SKIP = re.compile(r"flood|fire|evac|sweep|tree|storm|sewer|water|street|traffic|crime|police|survey123|test|census|council|election", re.I)


def layers_with_zoning(svc):
    out = []
    try:
        info = get(svc, {"f": "json"})
    except Exception:
        return out
    for l in (info.get("layers") or [])[:25]:
        if l.get("geometryType") not in (None, "esriGeometryPolygon") or l.get("subLayerIds"):
            continue
        try:
            li = get(f"{svc}/{l['id']}", {"f": "json"})
        except Exception:
            continue
        if li.get("geometryType") != "esriGeometryPolygon":
            continue
        zf = [f["name"] for f in li.get("fields", []) if re.search(r"zon", f["name"], re.I) and not re.search(r"flood|fire|evac|time|tz|ozone|traffic", f["name"], re.I)]
        if not zf and not re.search(r"zon", li.get("name", ""), re.I):
            continue
        ei = li.get("editingInfo") or {}
        ed = ei.get("dataLastEditDate") or ei.get("lastEditDate")
        out.append({"layer": f"{svc}/{l['id']}", "name": li.get("name"), "zoningFields": zf,
                    "edited": datetime.date.fromtimestamp(ed / 1000).isoformat() if ed else None})
    return out


for org, n in orgs.most_common(3):
    try:
        listing = get(roots[org], {"f": "json"})
    except Exception:
        continue
    svcs = [f"{roots[org]}/{s['name']}/{s['type']}" for s in listing.get("services", [])
            if s["type"] in ("FeatureServer", "MapServer") and KEEP.search(s["name"]) and not SKIP.search(s["name"])]
    with ThreadPoolExecutor(6) as ex:
        for found in ex.map(layers_with_zoning, svcs[:40]):
            for f in found:
                print(json.dumps({"city": city, "org": org, "hits": n, **f}))
