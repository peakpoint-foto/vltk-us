export function canPixel(dpr, raw) {
  return dpr < raw - 0.001;
}

export function snapPixel(v) {
  return Math.round(v);
}
