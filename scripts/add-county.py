"""Add or replace county entries in data/sources.json (counties outside SB 79: no `mpo`).
Usage: python3 -I scripts/add-county.py <entries.json>   (a JSON list of county objects)"""
import json, sys
p = "data/sources.json"
d = json.load(open(p))
new = json.load(open(sys.argv[1]))
ids = [c["id"] for c in new]
d["counties"] = [c for c in d["counties"] if c["id"] not in ids] + new
for c in new:
    c.setdefault("sb79Status", "not-applicable")
    assert "mpo" not in c, c["id"]
    assert c["parcels"]["fields"]["apn"], c["id"]
with open(p, "w") as f:
    json.dump(d, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("counties:", len(d["counties"]))
