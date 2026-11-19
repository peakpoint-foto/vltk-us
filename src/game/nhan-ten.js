export function clampNhan(x, width, view) {
  if (!view) return x;
  const half = width / 2 + 2;
  if (view.r - view.l <= width + 4) return (view.l + view.r) / 2;
  return Math.max(view.l + half, Math.min(view.r - half, x));
}
