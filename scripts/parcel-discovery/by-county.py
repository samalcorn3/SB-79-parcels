"""Find a county's own parcel layer on ArcGIS Online.
Searches for parcel feature/map services that name the county, then for each layer reports the
owning organisation's name, the layer's edit date, record limit, and the fields that look like an
APN, a situs address or a land-use code. Only a layer published by the county itself (assessor,
county GIS, IT) should be used; check the organisation name it prints.
Usage: python3 -I scripts/parcel-discovery/by-county.py "<County name>" [extra search words] -> JSON lines."""
import warnings; warnings.filterwarnings("ignore")
import sys, json, re, datetime, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

SEARCH = "https://www.arcgis.com/sharing/rest/search"
UA = {"User-Agent": "sb79-parcels-parcel-discovery"}


def get(url, params=None, timeout=25):
    url = url.replace(" ", "%20")
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.load(r)


county = sys.argv[1]
extra = " ".join(sys.argv[2:])
items = {}
for q in [f'"{county} County" parcels', f'"{county}" parcels assessor', f'"{county}" parcel {extra}'.strip()]:
    try:
        res = get(SEARCH, {"q": q + ' (type:"Feature Service" OR type:"Map Service")', "num": 100, "f": "json"}).get("results", [])
    except Exception as e:
        print(json.dumps({"error": str(e), "q": q})); continue
    for it in res:
        t = (it.get("title", "") + " " + " ".join(it.get("tags") or [])).lower()
        if "parcel" not in t:
            continue
        if it.get("url"):
            items[it["url"]] = it

orgs = {}
def org_name(it):
    """Name of the ArcGIS Online organisation that owns a search result (search results omit orgId)."""
    try:
        oid = it.get("orgId") or get(f"https://www.arcgis.com/sharing/rest/content/items/{it['id']}", {"f": "json"}).get("orgId")
    except Exception:
        return None
    if oid and oid not in orgs:
        try:
            orgs[oid] = get(f"https://www.arcgis.com/sharing/rest/portals/{oid}", {"f": "json"}).get("name")
        except Exception:
            orgs[oid] = None
    return orgs.get(oid)

APN = re.compile(r"^(apn|apn_?\w*|parcel_?(no|num|number|id)?|pin|ain|asmt|assessor\w*|parcelid|prcl\w*)$", re.I)
ADDR = re.compile(r"situs|address|addr", re.I)
USE = re.compile(r"use|luc|landuse", re.I)

def check(url, it):
    out = []
    try:
        svc = get(url, {"f": "json"})
    except Exception as e:
        return [{"url": url, "error": str(e)[:80]}]
    layers = [url] if "layers" not in svc and svc.get("geometryType") else [f"{url.rstrip('/')}/{l['id']}" for l in (svc.get("layers") or []) if l.get("geometryType") in (None, "esriGeometryPolygon") and not l.get("subLayerIds")][:8]
    for lu in layers:
        try:
            li = get(lu, {"f": "json"})
        except Exception:
            continue
        if li.get("geometryType") != "esriGeometryPolygon":
            continue
        names = [f["name"] for f in li.get("fields") or []]
        ed = (li.get("editingInfo") or {}).get("lastEditDate")
        try:
            n = get(f"{lu}/query", {"where": "1=1", "returnCountOnly": "true", "f": "json"}).get("count")
        except Exception:
            n = None
        out.append({
            "title": it.get("title"), "owner": it.get("owner"), "org": org_name(it),
            "layer": lu, "name": li.get("name"), "count": n,
            "edited": datetime.datetime.utcfromtimestamp(ed / 1000).strftime("%Y-%m-%d") if ed else None,
            "itemModified": datetime.datetime.utcfromtimestamp(it.get("modified", 0) / 1000).strftime("%Y-%m-%d"),
            "maxRecordCount": li.get("maxRecordCount"),
            "apn": [x for x in names if APN.match(x)], "address": [x for x in names if ADDR.search(x)][:8], "use": [x for x in names if USE.search(x)][:6],
        })
    return out

with ThreadPoolExecutor(8) as ex:
    for rows in ex.map(lambda kv: check(*kv), items.items()):
        for r in rows:
            print(json.dumps(r))
