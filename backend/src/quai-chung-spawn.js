// Generated server-owned walkable cells; no flood-fill or client geometry per request.
const decoded = new WeakMap();

export function validQcSpawn(profile, x, y) {
  const bounds = profile?.bounds, grid = profile?.walkable;
  if (!bounds || !grid || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)
    || x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return false;
  const cx = Math.floor(x / grid.cw), cy = Math.floor(y / grid.ch);
  if (cx < 0 || cy < 0 || cx >= grid.gw || cy >= grid.gh) return false;
  let bits = decoded.get(profile);
  if (!bits) {
    bits = Uint8Array.from(atob(grid.bits), c => c.charCodeAt(0));
    decoded.set(profile, bits);
  }
  const i = cy * grid.gw + cx;
  return ((bits[i >> 3] >> (i & 7)) & 1) === 1;
}
