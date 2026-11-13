"""Compile server1 NPC placement evidence offline. Never execute native code."""
import argparse
from collections import Counter
import hashlib
import json
import re
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
MAX_REGION = 2 * 1024 * 1024
MAX_RECORDS = 20000
AUDITED_ENGINE_SHA256 = "0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hash_file(path):
    result = hashlib.sha256()
    with Path(path).open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            result.update(chunk)
    return result.hexdigest()


def read_small(path, limit=4 * 1024 * 1024):
    with Path(path).open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Excessive native metadata size")
    return data


def encoded(value):
    return (json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def path_id(name):
    value = 0
    for index, byte in enumerate(name.replace("/", "\\").encode("gbk"), 1):
        signed = byte if byte < 128 else byte - 256
        value = (((value + index * signed) % 0x8000000B) * 0xFFFFFFEF) & 0xFFFFFFFF
    return value ^ 0x12345678


def unpack_nrv2b(source, expected):
    if not isinstance(expected, int) or not 0 < expected <= MAX_REGION:
        raise ValueError("Invalid decompressed region size")
    output = bytearray()
    cursor = 0
    bits = 0
    previous = 1

    def byte():
        nonlocal cursor
        if cursor >= len(source):
            raise ValueError("Truncated NRV2B input")
        result = source[cursor]
        cursor += 1
        return result

    def bit():
        nonlocal bits
        bits = bits * 2 if bits & 0x7F else byte() * 2 + 1
        return (bits >> 8) & 1

    while True:
        while bit():
            if len(output) >= expected:
                raise ValueError("NRV2B literal overflow")
            output.append(byte())
        offset = 1
        while True:
            offset = offset * 2 + bit()
            if offset > 0x1000002:
                raise ValueError("NRV2B offset overflow")
            if bit():
                break
        if offset == 2:
            offset = previous
        else:
            offset = (offset - 3) * 256 + byte()
            if offset == 0xFFFFFFFF:
                break
            offset += 1
            previous = offset
        length = bit() * 2 + bit()
        if not length:
            length = 1
            while True:
                length = length * 2 + bit()
                if length > expected:
                    raise ValueError("NRV2B length overflow")
                if bit():
                    break
            length += 2
        length += int(offset > 0xD00) + 1
        if offset <= 0 or offset > len(output) or len(output) + length > expected:
            raise ValueError("Invalid NRV2B back-reference")
        for _ in range(length):
            output.append(output[len(output) - offset])
    if cursor != len(source) or len(output) != expected:
        raise ValueError("NRV2B size or terminator mismatch")
    return bytes(output)


class PakReader:
    def __init__(self, path):
        self.file = Path(path).open("rb")
        try:
            self.file.seek(0, 2)
            size = self.file.tell()
            self.file.seek(0)
            header = self.file.read(16)
            if len(header) != 16 or header[:4] != b"PACK":
                raise ValueError("Invalid PAK header")
            count, index_offset, _ = struct.unpack_from("<III", header, 4)
            index_end = index_offset + count * 16
            if count > 1_000_000 or index_offset < 16 or index_end > size:
                raise ValueError("Invalid PAK index bounds")
            self.file.seek(index_offset)
            index = self.file.read(count * 16)
            self.entries = {}
            spans = []
            for identifier, offset, unpacked, flags in struct.iter_unpack("<IIII", index):
                packed = flags & 0xFFFFFF
                if identifier in self.entries:
                    raise ValueError("Conflicting PAK path IDs")
                if packed and (offset < 16 or offset + packed > size or (offset < index_end and offset + packed > index_offset)):
                    raise ValueError("PAK payload outside data area")
                self.entries[identifier] = (offset, unpacked, flags)
                if packed:
                    spans.append((offset, offset + packed))
            previous_end = 16
            for start, end in sorted(spans):
                if start < previous_end:
                    raise ValueError("Overlapping PAK payloads")
                previous_end = end
        except BaseException:
            self.file.close()
            raise

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.file.close()

    def has(self, name):
        return path_id(name) in self.entries

    def read_id(self, identifier):
        offset, unpacked, flags = self.entries[identifier]
        packed, codec = flags & 0xFFFFFF, flags >> 24
        if unpacked > MAX_REGION or packed > MAX_REGION:
            raise ValueError("Excessive PAK region size")
        self.file.seek(offset)
        payload = self.file.read(packed)
        if len(payload) != packed:
            raise ValueError("Truncated PAK payload")
        if codec == 0:
            if len(payload) != unpacked:
                raise ValueError("Raw PAK size mismatch")
            return payload
        if codec != 0x20:
            raise ValueError("Unsupported PAK region codec")
        return unpack_nrv2b(payload, unpacked)

    def read(self, name):
        return self.read_id(path_id(name))


def parse_server_region(data, evidence=None):
    if len(data) < 52 or len(data) > MAX_REGION or struct.unpack_from("<I", data)[0] != 6:
        raise ValueError("Invalid region_s section table")
    sections = [struct.unpack_from("<II", data, 4 + index * 8) for index in range(6)]
    spans = sorted((offset, offset + size) for offset, size in sections if size)
    previous_end = 0
    for start, end in spans:
        if start < previous_end or end > len(data) - 52:
            raise ValueError("Invalid or overlapping region_s sections")
        previous_end = end
    offset, size = sections[2]
    if evidence is not None:
        evidence.update({"sectionTableHex": data[:52].hex(), "npcHeaderHex": ""})
    if not size:
        return []
    block = data[52 + offset:52 + offset + size]
    if len(block) < 12:
        raise ValueError("Truncated NPC section header")
    if evidence is not None:
        evidence["npcHeaderHex"] = block[:12].hex()
    count = struct.unpack_from("<I", block)[0]
    if count > MAX_RECORDS or count * 60 > len(block) - 12:
        raise ValueError("Invalid NPC count")
    cursor, result = 12, []
    for index in range(count):
        if cursor + 60 > len(block):
            raise ValueError("Truncated NPC record")
        row = block[cursor:cursor + 60]
        length = struct.unpack_from("<H", row, 58)[0]
        if cursor + 60 + length > len(block):
            raise ValueError("Truncated NPC script")
        script_bytes = block[cursor + 60:cursor + 60 + length]
        tpl, x, y = struct.unpack_from("<III", row)
        # The native loader skips script payloads longer than127 bytes; retain raw evidence.
        script = script_bytes.split(b"\0", 1)[0].decode("gbk") if length <= 127 else ""
        result.append({"index": index, "tpl": tpl, "native_x": x, "native_y": y,
                       "level": struct.unpack_from("<H", row, 48)[0], "series": row[57],
                       "record_kind": struct.unpack_from("<H", row, 54)[0],
                       "record_hex": row.hex(), "script": script, "script_hex": script_bytes.hex(),
                       "script_ignored": length > 127})
        cursor += 60 + length
    if cursor != len(block):
        raise ValueError("Trailing NPC section bytes")
    return result


def npc_templates(data):
    lines = data.splitlines()
    columns = lines[0].split(b"\t")
    kind, revive = columns.index(b"Kind"), columns.index(b"ReviveFrame")
    result = {}
    for tpl, line in enumerate(lines[1:]):
        cells = line.split(b"\t")
        if len(cells) <= max(kind, revive):
            raise ValueError(f"Truncated native NPC template row:{tpl}")
        result[tpl] = {"kind": int(cells[kind]) if cells[kind].strip() else None,
                       "reviveFrames": int(cells[revive]) if cells[revive].strip() else None,
                       "nameHex": cells[0].hex()}
    return result


def native_map_policy(data, zone):
    """Read only the selected world's policy; defaults match audited LoadMap."""
    if type(zone) is not int or not 0 <= zone < 100000:
        raise ValueError("Invalid native policy world")
    prefix = str(zone).encode("ascii")
    fields, section = {}, b""
    selected = {b"NpcAutoLevelFlag", b"NpcAutoLevelMin", b"NpcAutoLevelMax", b"NpcSeriesAuto",
                *(b"NpcSeries" + name for name in (b"Metal", b"Wood", b"Water", b"Fire", b"Earth"))}
    for line in data.splitlines():
        line = line.strip()
        if line.startswith(b"["):
            section = line
        if section != b"[List]" or b"=" not in line:
            continue
        key, value = (part.strip() for part in line.split(b"=", 1))
        field = b"path" if key == prefix else key[len(prefix) + 1:] if key.startswith(prefix + b"_") else None
        if field != b"path" and field not in selected:
            continue
        if field in fields and fields[field] != value:
            raise ValueError("Conflicting native world policy")
        fields[field] = value
    if not fields.get(b"path"):
        raise ValueError("Missing native world path")

    def integer(name, default):
        value = fields.get(name)
        if value is None:
            return default
        if not re.fullmatch(rb"[+-]?[0-9]+", value) or not -(2**31) <= int(value) < 2**31:
            raise ValueError("Malformed native world policy integer")
        return int(value)

    level_auto, series_auto = integer(b"NpcAutoLevelFlag", 0), integer(b"NpcSeriesAuto", 0)
    low, high = integer(b"NpcAutoLevelMin", 1), integer(b"NpcAutoLevelMax", 1)
    if not level_auto or low < 1 or high < low:
        low, high = 1, 1
    weights = [integer(b"NpcSeries" + name, 20) for name in (b"Metal", b"Wood", b"Water", b"Fire", b"Earth")]
    if any(value < 0 for value in weights) or sum(weights) >= 2**31:
        raise ValueError("Unsupported native series weights")
    return {"path": fields[b"path"].decode("gbk"), "levelAuto": level_auto, "level": [low, high],
            "seriesAuto": series_auto, "seriesWeights": weights}


def engine_evidence(path):
    if hash_file(path) != AUDITED_ENGINE_SHA256:
        raise ValueError("Native engine is not the audited server1 build")
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    names = ["_ZN7KRegion13LoadServerNpcEiP8KPakFilem", "_ZN7KNpcSet3AddEiPvi",
             "_ZN9KSubWorld7LoadMapEi", "_ZN9KSubWorld15GetNpcRandLevelEv", "_ZN9KSubWorld16GetNpcRandSeriesEv",
             "_ZN9KSubWorld8ActivateEv", "_ZN4KNpc8ActivateEv", "_ZN4KNpc12WaitForFrameEv",
             "_ZN4KNpc14OnDeathProcessEv", "_ZN4KNpc8DoReviveEv", "_ZN4KNpc6ReviveEv", "_ZN4KNpc8OnReviveEv"]
    with Path(path).open("rb") as stream:
        elf = ELFFile(stream)
        if elf["e_machine"] != "EM_386" or elf.elfclass != 32 or not elf.little_endian:
            raise ValueError("Expected little-endian x86 server1 ELF")
        symbols = list(elf.get_section_by_name(".symtab").iter_symbols())
        by_name = {symbol.name: symbol for symbol in symbols}
        by_address = {symbol["st_value"]: symbol.name for symbol in symbols if symbol["st_value"]}
        functions = {}
        for name in names:
            symbol = by_name[name]
            section = elf.get_section(symbol["st_shndx"])
            start = symbol["st_value"] - section["sh_addr"]
            code = section.data()[start:start + symbol["st_size"]]
            rows = []
            for instruction in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, symbol["st_value"]):
                row = {"address": hex(instruction.address), "instruction": instruction.mnemonic + " " + instruction.op_str}
                if instruction.mnemonic in ("call", "jmp") and instruction.op_str.startswith("0x"):
                    row["target"] = by_address.get(int(instruction.op_str, 16), "")
                rows.append(row)
            functions[name] = {"address": hex(symbol["st_value"]), "bytes": len(code), "sha256": digest(code), "instructions": rows}
        types = {}
        dwarf = elf.get_dwarf_info()
        for unit in dwarf.iter_CUs():
            for die in unit.iter_DIEs():
                name, size = die.attributes.get("DW_AT_name"), die.attributes.get("DW_AT_byte_size")
                if die.tag not in ("DW_TAG_class_type", "DW_TAG_structure_type") or not name or name.value not in (b"KNpc", b"KSubWorld") or not size or not die.has_children or name.value.decode() in types:
                    continue
                members = {}
                for child in die.iter_children():
                    attr = child.attributes
                    member, location = attr.get("DW_AT_name"), attr.get("DW_AT_data_member_location")
                    if not member or not location:
                        continue
                    if isinstance(location.value, int):
                        value = location.value
                    else:
                        operations = DWARFExprParser(dwarf.structs).parse_expr(location.value)
                        if len(operations) != 1 or operations[0].op_name != "DW_OP_plus_uconst":
                            continue
                        value = operations[0].args[0]
                    members[member.value.decode("ascii")] = hex(value)
                types[name.value.decode()] = {"bytes": size.value, "members": members}
            if len(types) == 2:
                break
        if types.get("KNpc", {}).get("members", {}).get("m_ReviveFrame") != "0x1804":
            raise ValueError("Native NPC layout differs from audited record/lifecycle evidence")
        return {"machine": "EM_386", "functions": functions, "types": types}


def compile_catalog(server, output, check=False):
    target = output.resolve()
    if ROOT not in target.parents:
        raise ValueError("Output must stay in this worktree")
    paths = {"map": ROOT / "assets/web/map/map.json", "profiles": ROOT / "backend/src/quai-chung-config.json",
             "archive": server / "pak/maps.pak", "npcs": server / "settings/npcs.txt", "engine": server / "jx_linux_y", "maplist": server / "settings/maplist.ini"}
    raw = {name: read_small(paths[name]) for name in ("map", "profiles", "npcs", "maplist")}
    sources = {name: {"file": str(path.relative_to(server if name in ("archive", "npcs", "engine", "maplist") else ROOT)).replace("\\", "/"), "sha256": digest(raw[name]) if name in raw else hash_file(path)} for name, path in paths.items()}
    if sources["engine"]["sha256"] != AUDITED_ENGINE_SHA256:
        raise ValueError("Native engine is not the audited server1 build")
    maps, profiles = json.loads(raw["map"]), json.loads(raw["profiles"])
    if profiles["sha256"] != sources["map"]["sha256"]:
        raise ValueError("Map/profile source hashes differ")
    templates = npc_templates(raw["npcs"])
    outputs, zones = {}, {}
    outputs["engine.json"] = encoded({"source": sources["engine"], **engine_evidence(paths["engine"])})
    print("Native ELF lifecycle evidence read offline", flush=True)
    with PakReader(paths["archive"]) as archive:
        for zone, map_info in eligible_fields(maps, profiles):
            client = map_info.get("client")
            if not client or len(client.get("rect", [])) != 4 or len(client.get("region", [])) != 2:
                raise ValueError(f"Missing native region projection:{zone['id']}")
            x0, y0, x1, y1 = client["rect"]
            if not all(isinstance(value, int) for value in (x0, y0, x1, y1)) or not (0 <= x1 - x0 < 256 and 0 <= y1 - y0 < 256):
                raise ValueError("Excessive native region rectangle")
            policy = native_map_policy(raw["maplist"], zone["id"])
            spawns, native_templates, regions = [], {}, {}
            for ry in range(y0, y1 + 1):
                for rx in range(x0, x1 + 1):
                    name = "\\maps\\" + policy["path"] + f"\\v_{ry:03}\\{rx:03}_region_s.dat"
                    if not archive.has(name):
                        continue
                    data = archive.read(name)
                    evidence = {"sha256": digest(data)}
                    records = parse_server_region(data, evidence=evidence)
                    regions[f"{rx}:{ry}"] = evidence
                    for row in records:
                        if row["tpl"] not in templates or not (rx * 512 <= row["native_x"] < (rx + 1) * 512 and ry * 1024 <= row["native_y"] < (ry + 1) * 1024):
                            raise ValueError(f"Invalid native NPC placement:{name}")
                        row["key"] = f"{rx}:{ry}:{row['index']}"
                        spawns.append(row)
                        native_templates[row["tpl"]] = templates[row["tpl"]]
            counts = Counter(row["tpl"] for row in spawns)
            scale, origin_x, origin_y = maps["scale"], client["region"][0] * 512, client["region"][1] * 1024
            visible = sum(0 <= (row["native_x"] - origin_x) * scale < map_info["w"] and 0 <= (row["native_y"] - origin_y) * scale / 2 < map_info["h"] for row in spawns)
            value = {"v": 1, "zone": zone["id"], "nativePath": policy["path"], "regionRect": client["rect"], "worldPolicy": policy,
                     "projection": {"scale": scale, "originMps": [origin_x, origin_y], "width": map_info["w"], "height": map_info["h"]},
                     "templates": native_templates, "spawns": spawns, "regions": regions}
            filename = f"{zone['id']}.json"
            outputs[filename] = encoded(value)
            zones[zone["id"]] = {"file": "assets/data/pve-native/" + filename, "sha256": digest(outputs[filename]), "bytes": len(outputs[filename]), "count": len(spawns), "viewportCount": visible, "counts": counts,
                                  "regions": len(regions), "status": "region-data" if regions else "missing-native-regions"}
            print(json.dumps({"zone": zone["id"], "native": len(spawns), "viewport": visible}), flush=True)
    for name in ("archive", "engine", "npcs", "maplist"):
        if hash_file(paths[name]) != sources[name]["sha256"]:
            raise ValueError("Native input changed during compilation")
    outputs["manifest.json"] = encoded({"v": 1, "sources": sources, "zones": zones, "engine": {"file": "assets/data/pve-native/engine.json", "sha256": digest(outputs["engine.json"])}})
    if check:
        for filename, expected in outputs.items():
            if (target / filename).read_bytes() != expected:
                raise ValueError(f"Stale native evidence/catalog:{filename}")
    else:
        target.mkdir(parents=True, exist_ok=True)
        for filename, data in outputs.items():
            (target / filename).write_bytes(data)
    print(json.dumps({"zones": len(zones), "native": sum(zone["count"] for zone in zones.values()), "check": check, "output": str(target)}), flush=True)


def eligible_fields(maps, profiles):
    for zone in sorted(maps["zones"], key=lambda row: row["id"]):
        if zone["kind"] not in ("chính", "phụ") or str(zone["id"]) not in profiles["zones"]:
            continue
        info = maps["maps"].get(zone["map"])
        if info and info.get("jmo") and info["jmo"] in maps["jmo"]:
            yield zone, info


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "assets/data/pve-native")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    compile_catalog(args.server_dir.resolve(), args.output, args.check)


if __name__ == "__main__":
    main()
