/**
 * رسم Barcode بنمط Code 39 — مناسب لأكواد الطلاب الرقمية.
 */
const PATTERNS = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "*": "nwnnwnwnn",
  $: "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
};

function sanitize(value) {
  const raw = String(value || "")
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, "")
    .slice(0, 24);
  return raw || "0";
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} value
 * @param {{ x:number,y:number,w:number,h:number, color?:string, bg?:string|null, showText?:boolean }} box
 */
export function drawCode39Barcode(ctx, value, box) {
  if (!box || box.w < 2 || box.h < 2) return;
  const text = sanitize(value);

  const { x, y, w, h } = box;
  const color = box.color || "#111111";
  const bg = box.bg && box.bg !== "transparent" ? box.bg : null;
  const showText = box.showText !== false;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.direction = "ltr";

  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
  }

  const payload = `*${text}*`;
  const narrow = 1;
  const wide = 3;
  let units = 0;
  for (const ch of payload) {
    const pattern = PATTERNS[ch];
    if (!pattern) continue;
    for (const bit of pattern) units += bit === "n" ? narrow : wide;
    units += narrow;
  }
  if (units <= 0) {
    ctx.restore();
    return;
  }

  const textH = showText ? Math.max(8, Math.min(16, h * 0.22)) : 0;
  const gap = showText ? 2 : 0;
  const barAreaH = Math.max(6, h - textH - gap - 2);
  const fitUnit = w / units;
  let cursor = x;
  let isBar = true;

  ctx.fillStyle = color;
  for (const ch of payload) {
    const pattern = PATTERNS[ch];
    if (!pattern) continue;
    for (const bit of pattern) {
      const bw = (bit === "n" ? narrow : wide) * fitUnit;
      if (isBar) {
        // لا نتجاوز عرض الصندوق
        const drawW = Math.min(Math.max(1, bw), x + w - cursor);
        if (drawW > 0) ctx.fillRect(cursor, y + 1, drawW, barAreaH);
      }
      cursor += bw;
      isBar = !isBar;
      if (cursor >= x + w) break;
    }
    if (cursor >= x + w) break;
    cursor += narrow * fitUnit;
    isBar = true;
  }

  if (showText && textH > 0) {
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.max(8, Math.floor(textH * 0.85))}px Tahoma, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ty = y + 1 + barAreaH + gap + textH / 2;
    if (ty < y + h) ctx.fillText(text, x + w / 2, ty);
  }
  ctx.restore();
}

export function barcodeToDataUrl(value, width = 320, height = 80) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawCode39Barcode(ctx, value, {
    x: 0,
    y: 0,
    w: width,
    h: height,
    showText: true,
    bg: "#FFFFFF",
  });
  return canvas.toDataURL("image/png");
}
