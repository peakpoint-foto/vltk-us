"""Đọc cấp quái từ region_s cho map không có NpcAutoLevelFlag."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import struct

from pak import Pak

ROOT = Path(__file__).resolve().parents[2]
MAPS = {2: r'西北南区\华山', 145: r'西北北区\药王谷\雪豹洞一层'}


def npc_records(data):
    if len(data) < 4:
        raise ValueError('Region thiếu header')
    count, = struct.unpack_from('<I', data)
    header = 4 + count * 8
    if not 3 <= count <= 64 or header > len(data):
        raise ValueError('Region sai bảng section')
    offset, size = struct.unpack_from('<II', data, 20)
    start = header + offset
    if start > len(data) or size > len(data) - start:
        raise ValueError('NPC section vượt region')
    if not size:
        return []
    segment = data[start:start + size]
    if size < 12:
        raise ValueError('NPC section thiếu header')
    total, flag1, flag2 = struct.unpack_from('<III', segment)
    if flag1 or flag2 or total > (size - 12) // 60:
        raise ValueError('NPC section sai số lượng/flags')
    rows, pos = [], 12
    for _ in range(total):
        if pos + 60 > size:
            raise ValueError('NPC thiếu record')
        tpl, x, y = struct.unpack_from('<III', segment, pos)
        level, = struct.unpack_from('<H', segment, pos + 48)
        kind, = struct.unpack_from('<h', segment, pos + 54)
        camp, series, length = struct.unpack_from('<BBH', segment, pos + 56)
        pos += 60
        if length > 127 or pos + length > size:
            raise ValueError('NPC script vượt record/giới hạn engine')
        raw = segment[pos:pos + length]
        pos += length
        if raw and (raw[-1] != 0 or b'\0' in raw[:-1]):
            raise ValueError('NPC script sai chuỗi kết thúc')
        script = raw[:-1].decode('gbk') if raw else ''
        if not 1 <= level <= 200 or not 0 <= series <= 4 or not 0 <= kind <= 3:
            raise ValueError('NPC cấp/hệ/loại ngoài miền đã xác minh')
        rows.append({'tpl': tpl, 'x': x, 'y': y, 'level': level, 'series': series, 'kind': kind, 'camp': camp, 'script': script})
    if pos != size:
        raise ValueError('NPC section còn byte chưa đọc')
    return rows


def extract():
    archive = Pak(ROOT.parent / 'server clone/server1/pak/maps.pak')
    result = {}
    try:
        for city, path in MAPS.items():
            wor = archive.read('\\maps\\' + path + '.wor').decode('gbk')
            match = re.search(r'rect=(\d+),(\d+),(\d+),(\d+)', wor)
            if not match:
                raise ValueError('Map thiếu WOR rect')
            x0, y0, x1, y1 = map(int, match.groups())
            groups, regions = defaultdict(Counter), 0
            for ry in range(y0, y1 + 1):
                for rx in range(x0, x1 + 1):
                    name = '\\maps\\' + path + f'\\v_{ry:03}\\{rx:03}_region_s.dat'
                    if not archive.has(name):
                        continue
                    regions += 1
                    for n in npc_records(archive.read(name)):
                        if not rx * 512 <= n['x'] < (rx + 1) * 512 or not ry * 1024 <= n['y'] < (ry + 1) * 1024:
                            raise ValueError('NPC ngoài region')
                        if n['kind'] == 0:
                            groups[str(n['tpl'])][n['level']] += 1
            result[str(city)] = {'path': path, 'rect': [x0, y0, x1, y1], 'regions': regions,
                                 'levels': {tpl: sorted(counts.items()) for tpl, counts in sorted(groups.items(), key=lambda row: int(row[0]))}}
    finally:
        archive.f.close()
    return {'source': 'server1 maps.pak region_s NPC section; level uint16@48, kind int16@54; native engine LoadServerNpc/KNpcSet::Add', 'maps': result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kiem', action='store_true')
    args = parser.parse_args()
    output = ROOT / 'docs/CHUAN-HOA/map-native-record-levels.json'
    expected = json.dumps(extract(), ensure_ascii=False, indent=1)
    if args.kiem:
        if output.read_text(encoding='utf-8') != expected:
            raise ValueError('Cấp quái snapshot khác maps.pak')
    else:
        output.write_text(expected, encoding='utf-8')
    print('Native record level maps:', ', '.join(map(str, MAPS)))


if __name__ == '__main__':
    main()
