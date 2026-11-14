"""Trích rương thành từ mục object của region_s trong maps.pak server1."""
import argparse
import json
from pathlib import Path
import struct

from pak import Pak

ROOT = Path(__file__).resolve().parents[2]
CITIES = (1, 11, 37, 53, 78, 80, 100, 162, 176)


def object_section(data):
    if len(data) < 4:
        raise ValueError('Region thiếu header')
    count, = struct.unpack_from('<I', data)
    header = 4 + count * 8
    if not 4 <= count <= 64 or header > len(data):
        raise ValueError('Region sai bảng section')
    offset, size = struct.unpack_from('<II', data, 4 + 3 * 8)
    start = header + offset
    if start > len(data) or size > len(data) - start:
        raise ValueError('Object section vượt dữ liệu region')
    if not size:
        return []
    segment = data[start:start + size]
    if size < 12:
        raise ValueError('Object section thiếu header')
    total, reserved1, reserved2 = struct.unpack_from('<III', segment)
    if reserved1 or reserved2 or total > (size - 12) // 24:
        raise ValueError('Object section sai số lượng/flags')
    rows, pos = [], 12
    for _ in range(total):
        if pos + 24 > size:
            raise ValueError('Object thiếu record')
        obj, state, x, y, z, direction, length = struct.unpack_from('<IIiiiHH', segment, pos)
        pos += 24
        if length > 1024 or pos + length > size:
            raise ValueError('Object script vượt record')
        raw = segment[pos:pos + length]
        pos += length
        if raw and (raw[-1] != 0 or b'\0' in raw[:-1]):
            raise ValueError('Object script sai chuỗi kết thúc')
        script = raw[:-1].decode('gbk') if raw else ''
        rows.append({'id': obj, 'huong': direction, 'x': x, 'y': y, 'script': script, 'state': state, 'z': z})
    if pos != size:
        raise ValueError('Object section còn byte chưa đọc')
    return rows


def extract():
    full = json.loads((ROOT / 'assets/web/map/full/index.json').read_text(encoding='utf-8'))
    archive = Pak(ROOT.parent / 'server clone/server1/pak/maps.pak')
    result = {}
    try:
        for city in CITIES:
            meta = full['maps'][f'c{city}']['client']
            if meta['id'] != city:
                raise ValueError('Sai metadata map nguồn')
            x0, y0, x1, y1 = meta['rect']
            rows, seen = [], set()
            for ry in range(y0, y1 + 1):
                for rx in range(x0, x1 + 1):
                    name = '\\maps\\' + meta['path'] + f'\\v_{ry:03}\\{rx:03}_region_s.dat'
                    if not archive.has(name):
                        continue
                    for row in object_section(archive.read(name)):
                        if '储物箱' not in row['script']:
                            continue
                        if row['id'] != 1 or row['state'] or row['z'] or not 0 <= row['huong'] <= 7:
                            raise ValueError(f'Rương thay đổi schema: {name}')
                        if not rx * 512 <= row['x'] < (rx + 1) * 512 or not ry * 1024 <= row['y'] < (ry + 1) * 1024:
                            raise ValueError(f'Rương ngoài region: {name}')
                        key = (row['x'], row['y'], row['script'])
                        if key in seen:
                            raise ValueError(f'Rương trùng: {name}')
                        seen.add(key)
                        rows.append({k: v for k, v in row.items() if k not in ('state', 'z')})
            result[str(city)] = rows
    finally:
        archive.f.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kiem', action='store_true')
    args = parser.parse_args()
    output = ROOT / 'docs/CHUAN-HOA/city-storage-region.json'
    expected = json.dumps(extract(), ensure_ascii=False, indent=1)
    if args.kiem:
        if output.read_text(encoding='utf-8') != expected:
            raise ValueError('Snapshot rương khác maps.pak')
    else:
        output.write_text(expected, encoding='utf-8')
    print('Rương nguồn:', sum(map(len, json.loads(expected).values())), 'kiểm đạt' if args.kiem else 'đã trích')


if __name__ == '__main__':
    main()
