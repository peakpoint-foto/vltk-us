import fs from "node:fs";
import zlib from "node:zlib";

export function decodePNG(buf) {
  let p = 8, w = 0, h = 0, bit = 0, ct = 0, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString("ascii", p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bit = data[8]; ct = data[9]; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    p += 12 + len;
  }
  if (bit !== 8) throw new Error("bit depth " + bit);
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : ct === 0 ? 1 : ct === 4 ? 2 : 0;
  if (!ch) throw new Error("color type " + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch, out = Buffer.alloc(h * stride);
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[pos++]; const cur = out.subarray(y * stride, (y + 1) * stride); const prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const v = raw[pos++];
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + (x >= ch ? cur[x - ch] : 0);
      else if (f === 2) r = v + (prev ? prev[x] : 0);
      else if (f === 3) r = v + (((x >= ch ? cur[x - ch] : 0) + (prev ? prev[x] : 0)) >> 1);
      else if (f === 4) {
        const a = x >= ch ? cur[x - ch] : 0, b = prev ? prev[x] : 0, c = x >= ch && prev ? prev[x - ch] : 0;
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error("filter " + f);
      cur[x] = r & 255;
    }
  }
  return { w, h, ch, data: out };
}

const lum = (r, g, b) => {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a, b) => { const l1 = lum(...a), l2 = lum(...b); return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2)); };

export function regionStats(img, x, y, w, h) {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(img.w, Math.round(x + w)), y1 = Math.min(img.h, Math.round(y + h));
  const cnt = new Map(); let n = 0, black = 0, gold = 0, sumL = 0;
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const i = (yy * img.w + xx) * img.ch, r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    n++; sumL += lum(r, g, b);
    if (r + g + b < 45) black++;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hue = 0;
    if (d) { if (mx === r) hue = 60 * (((g - b) / d) % 6); else if (mx === g) hue = 60 * ((b - r) / d + 2); else hue = 60 * ((r - g) / d + 4); }
    if (hue < 0) hue += 360;
    if (hue >= 35 && hue <= 50 && (mx ? d / mx : 0) > 0.35 && mx > 64) gold++;
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); cnt.set(key, (cnt.get(key) || 0) + 1);
  }
  let best = 0, bestK = 0;
  for (const [k, v] of cnt) if (v > best) { best = v; bestK = k; }
  const bg = [((bestK >> 10) & 31) * 8 + 4, ((bestK >> 5) & 31) * 8 + 4, (bestK & 31) * 8 + 4];
  return { n, meanL: n ? +(sumL / n).toFixed(3) : 0, blackPct: n ? +((black / n) * 100).toFixed(1) : 0, goldPct: n ? +((gold / n) * 100).toFixed(2) : 0, bg, bgShare: n ? +((best / n) * 100).toFixed(1) : 0 };
}

export function pngFrom(page) {
  return page.screenshot({ fullPage: false, encoding: "binary" }).then((b) => decodePNG(Buffer.from(b)));
}
