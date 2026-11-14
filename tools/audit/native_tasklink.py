"""Read server1 tables without executing the game; emit pinned task contracts."""
import argparse
import csv
import hashlib
import json
import re
from pathlib import Path

TABLES = ("buygoods", "findgoods", "showgoods", "findmaps", "upground", "worldmaps")
REQUIREMENTS = (
    ("Genre", "Detail", "Particular", "Level", "GoodsFive"),
    ("Genre", "Detail", "Particular", "Level", "GoodsFive", "MagicEnName", "MinValue", "MaxValue"),
    ("MagicEnName", "MinValue", "MaxValue"),
    ("MapID", "MapType", "Num"),
    ("NumericType", "NumericValue"),
    ("Num",),
)
PREFIXES = ("meleeweapon", "rangeweapon", "armor", "ring", "amulet", "boot", "belt", "helm", "cuff", "pendant")
SCRIPTS = ("script/global/seasonnpc.lua", "script/task/newtask/tasklink/tasklink_head.lua",
           "script/task/newtask/tasklink/tasklink_award.lua", "script/item/tasklink_goods.lua",
           "script/item/tasklink_goods_secret.lua", "script/global/nobitaxd/config/cfg_server.lua")


def scalar(value):
    if isinstance(value, str):
        value = value.strip()
    if value == "n":
        return "n"
    if not isinstance(value, str) or not re.fullmatch(r"-?\d+", value):
        raise ValueError(f"Unsupported numeric source cell: {value!r}")
    return int(value)


def build(server_root, workspace):
    sources = {}

    def read(relative):
        raw = (server_root / relative).read_bytes()
        sources[relative] = hashlib.sha256(raw).hexdigest()
        # Logic columns are ASCII; preserve legacy text bytes without lossy decode.
        return raw.decode("latin1").splitlines()

    old = json.loads((workspace / "assets/data/da-tau.json").read_text(encoding="utf-8"))
    item_pack = json.loads((workspace / "assets/web/item/items.json").read_text(encoding="utf-8"))
    names = {entry["k"]: entry["n"] for entry in item_pack["items"]}
    equipment = {}
    for prefix in PREFIXES:
        rows = list(csv.reader(read(f"settings/item/004/{prefix}.txt"), delimiter="\t"))
        for index, row in enumerate(rows[1:], 1):
            if not any(row):
                continue
            values = [scalar(row[i]) for i in (1, 2, 3, 11)]
            if not all(isinstance(value, int) for value in values) or values[0] != 0:
                raise ValueError(f"Invalid normal equipment row: {prefix}:{index}")
            equipment[f"{prefix}:{index}"] = values

    native = {}
    for task_type, table in enumerate(TABLES, 1):
        rows = csv.DictReader(read(f"settings/task/tasklink_{table}.txt"), delimiter="\t")
        entries = []
        for row_number, row in enumerate(rows, 2):
            if not any(row.values()):
                continue
            task_id = scalar(row["TaskID"])
            req = {field: scalar(row[field]) for field in REQUIREMENTS[task_type - 1]}
            old_row = next((entry for entry in old["nv"][str(task_type)] if entry["id"] == task_id), {})
            if task_type == 1:
                base = [req["Genre"], req["Detail"], req["Particular"], req["Level"]]
                keys = [key for key, value in equipment.items() if value == base]
                title = names.get(keys[0], "Vật phẩm theo yêu cầu") if keys else "Vật phẩm theo yêu cầu"
            elif task_type == 4:
                title = f"Thu thập {req['Num']} địa đồ ở bãi {req['MapID']}"
            elif task_type == 5:
                label = {2: "kinh nghiệm", 3: "danh vọng", 4: "Phúc Duyên", 5: "PK", 6: "công trạng"}.get(req["NumericType"], "chỉ số")
                title = f"Tăng {req['NumericValue']} {label}"
            elif task_type == 6:
                title = f"Tìm {req['Num']} mảnh Sơn Hà Xã Tắc"
            else:
                title = old_row.get("ten") or old_row.get("an") or "Vật phẩm theo yêu cầu"
            entries.append({"id": task_id, "row": row_number, "ten": title, "req": req,
                            "tv1": scalar(row["TaskValue1"]), "tv2": scalar(row["TaskValue2"]),
                            "r": [scalar(row[f"TaskRate{i}"]) for i in range(1, 21)]})
        native[str(task_type)] = entries

    levels = []
    for row in csv.DictReader(read("settings/task/levellink.txt"), delimiter="\t"):
        levels.append((scalar(row["TaskLevel"]), scalar(row["TaskStart"])))
    bands = [[level, start, levels[i + 1][1] - 1 if i + 1 < len(levels) else 20]
             for i, (level, start) in enumerate(levels)]
    exp_rows = list(csv.reader(read("settings/npc/player/level_exp.txt"), delimiter="\t"))
    exp = {str(scalar(row[0])): scalar(row[1]) for row in exp_rows[1:] if any(row)}
    scripts = {relative: "\n".join(read(relative)) for relative in SCRIPTS}
    config = scripts[SCRIPTS[-1]]
    filters = {}
    for name in ("CFG_DaTau_DiaDoTheoCap", "CFG_DaTau_BoNhiemVuPK"):
        match = re.search(rf"^{name}\s*=\s*([01])\b", config, re.MULTILINE)
        if not match:
            raise ValueError(f"Missing explicit source config: {name}")
        filters[name] = int(match.group(1))
    fingerprint = hashlib.sha256(json.dumps(sources, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return {"v": 1, "source": fingerprint, "sources": sources, "bac": bands,
            "nv": native, "items": equipment, "itemNames": {key: names.get(key, key) for key in equipment},
            "levelExp": exp, "filters": filters}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server-root", required=True, type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    workspace = Path(__file__).resolve().parents[2]
    output = args.output or workspace / "backend/src/datau-native.json"
    data = build(args.server_root, workspace)
    encoded = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    if args.check:
        if output.read_bytes() != encoded:
            raise SystemExit("Source contract artifact differs")
    else:
        output.write_bytes(encoded)
    print(json.dumps({"source": data["source"], "rows": {k: len(v) for k, v in data["nv"].items()},
                      "equipment": len(data["items"]), "check": args.check}))


if __name__ == "__main__":
    main()
