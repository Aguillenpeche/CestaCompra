// Las coordenadas se guardan como fracciones de la foto, incluso al girar el móvil.
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

export function initialRegion(photo, box) {
  if (!box) return { l: 0.04, t: 0.06, r: 0.96, b: 0.48 };
  const pad = Math.max(16, (box.bottom - box.top) * 0.18);
  return {
    l: clamp((box.left - pad) / photo.width),
    t: clamp((box.top - pad) / photo.height),
    r: clamp((box.right + pad) / photo.width),
    b: clamp((box.bottom + pad) / photo.height),
  };
}
export function moveRegion(start, handle, dx, dy) {
  const area = { ...start };
  if (handle === 'move') {
    dx = clamp(dx, -start.l, 1 - start.r);
    dy = clamp(dy, -start.t, 1 - start.b);
    return { l: start.l + dx, t: start.t + dy, r: start.r + dx, b: start.b + dy };
  }
  if (handle.includes('l')) area.l = clamp(start.l + dx, 0, Math.max(0, start.r - 0.08));
  if (handle.includes('r')) area.r = clamp(start.r + dx, Math.min(1, start.l + 0.08), 1);
  if (handle.includes('t')) area.t = clamp(start.t + dy, 0, Math.max(0, start.b - 0.04));
  if (handle.includes('b')) area.b = clamp(start.b + dy, Math.min(1, start.t + 0.04), 1);
  return area;
}

export function fragment(photo, area) {
  const canvas = document.createElement('canvas');
  const w = (area.r - area.l) * photo.width,
    h = (area.b - area.t) * photo.height;
  const scale = Math.min(3, 1650 / Math.max(w, h));
  canvas.width = Math.round(w * scale) + 48;
  canvas.height = Math.round(h * scale) + 48;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    photo,
    area.l * photo.width,
    area.t * photo.height,
    w,
    h,
    24,
    24,
    canvas.width - 48,
    canvas.height - 48,
  );
  return canvas;
}
