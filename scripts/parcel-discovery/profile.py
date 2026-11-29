"""Profile a candidate county parcel layer: owning organisation (for ArcGIS Online services),
edit date, feature count, record limit, fields, a sample record, and whether the server sends
CORS for the site's origin. Usage: python3 -I scripts/parcel-discovery/profile.py <layer url> [...]"""
import warnings; warnings.filterwarnings("ignore")
import sys, json, re, datetime, urllib.request, urllib.parse

UA = {"User-Agent": "sb79-parcels-parcel-discovery"}
ORIGIN = "https://samalcorn3.github.io"


def get(url, params=None, timeout=30, headers=None):
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r), dict(r.headers)


def day(ms):
    return datetime.datetime.utcfromtimestamp(ms / 1000).strftime("%Y-%m-%d") if ms else None


def profile(url):
    out = {"url": url}
    info, _ = get(url, {"f": "json"})
    if "error" in info:
        return {**out, "error": info["error"]}
    out["name"] = info.get("name")
    out["edited"] = day((info.get("editingInfo") or {}).get("lastEditDate"))
    out["dataEdited"] = day((info.get("editingInfo") or {}).get("dataLastEditDate"))
    out["maxRecordCount"] = info.get("maxRecordCount")
    out["fields"] = [f["name"] for f in info.get("fields") or []]
    root = re.sub(r"/(Feature|Map)Server/\d+$", r"/\1Server", url)
    try:
        svc, _ = get(root, {"f": "json"})
        iid = svc.get("serviceItemId")
        if iid:
            it, _ = get(f"https://www.arcgis.com/sharing/rest/content/items/{iid}", {"f": "json"})
            out["item"] = {"title": it.get("title"), "owner": it.get("owner"), "modified": day(it.get("modified")), "orgId": it.get("orgId")}
            if it.get("orgId"):
                org, _ = get(f"https://www.arcgis.com/sharing/rest/portals/{it['orgId']}", {"f": "json"})
                out["org"] = org.get("name")
    except Exception as e:
        out["itemError"] = str(e)[:80]
    try:
        cnt, _ = get(f"{url}/query", {"where": "1=1", "returnCountOnly": "true", "f": "json"})
        out["count"] = cnt.get("count")
        s, h = get(f"{url}/query", {"where": "1=1", "outFields": "*", "resultRecordCount": 1, "returnGeometry": "false", "f": "json"}, headers={"Origin": ORIGIN})
        out["sample"] = (s.get("features") or [{}])[0].get("attributes")
        out["cors"] = h.get("Access-Control-Allow-Origin") or h.get("access-control-allow-origin")
    except Exception as e:
        out["queryError"] = str(e)[:80]
    return out


for u in sys.argv[1:]:
    try:
        print(json.dumps(profile(u)))
    except Exception as e:
        print(json.dumps({"url": u, "error": str(e)[:120]}))
