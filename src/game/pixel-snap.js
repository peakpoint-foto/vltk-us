let pixel = false;

export function datPixel(v) {
  pixel = v === true;
}

export function canPixel(dpr, raw) {
  return dpr < raw - 0.001;
}

export function snapPixel(v) {
  return pixel ? Math.round(v) : v;
}
