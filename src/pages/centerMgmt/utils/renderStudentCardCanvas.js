import QRCode from "qrcode";
import { SUGGESTED_PX } from "./cardDesignDefaults";
import { drawCode39Barcode } from "./drawCode39Barcode";
import { resolveStudentFields } from "./cardDesignDefaults";

function truncate(text, max) {
  const s = String(text || "").trim();
  if (!max || s.length <= max) return s;
  return `${s.slice(0, Math.max(1, max - 1))}…`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error("لا توجد صورة خلفية"));
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تعذر تحميل صورة التصميم"));
    img.src = src;
  });
}

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

/**
 * محتوى الـ QR للطباعة = UUID مختصر فقط.
 * النص الطويل (بطاقة ولي الأمر) كان بيخلّي الكود معقّد ومش بيتقرأ بكاميرا ضعيفة.
 */
function buildQrPayload(student) {
  const direct = String(student?.qr_token || student?.qrToken || "").trim();
  if (direct && UUID_RE.test(direct)) {
    return direct.match(UUID_RE)[0].toLowerCase();
  }

  const fromPayload = String(
    student?.qr_payload || student?.qrPayload || "",
  ).match(UUID_RE);
  if (fromPayload?.[0]) return fromPayload[0].toLowerCase();

  // معاينة التصميم بدون token حقيقي
  if (student?.id && String(student.id).startsWith("sample-")) {
    return `sample-${String(student.student_code || "0000").padStart(4, "0")}`;
  }

  return String(student?.student_code || student?.id || "SAMPLE");
}

async function resolveQrDataUrl(student, qrCache) {
  const payload = buildQrPayload(student);
  const key = payload;
  if (qrCache?.has(key)) return qrCache.get(key);

  // UUID بحروف كبيرة يُخزَّن بترميز أقصر، ومع Q يطلع 29 مربع بدل 37 → أوضح وأسرع في المسح
  const text = UUID_RE.test(payload) ? payload.toUpperCase() : payload;
  const dataUrl = await QRCode.toDataURL(text, {
    margin: 4,
    width: 1024,
    errorCorrectionLevel: "Q",
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  qrCache?.set(key, dataUrl);
  return dataUrl;
}

function pctBox(field, cardW, cardH) {
  return {
    x: (Number(field.x) / 100) * cardW,
    y: (Number(field.y) / 100) * cardH,
    w: (Number(field.w) / 100) * cardW,
    h: (Number(field.h) / 100) * cardH,
  };
}

/**
 * مقياس الخط نسبي لعرض التصميم المرجعي + سقف حسب ارتفاع الصندوق
 * عشان المحرر (نفس الكانفاس) والتصدير يطلعوا متطابقين ومقروءين.
 */
function scaledFontSize(field, canvasWidth, boxH = 0) {
  const base = Math.max(6, Number(field.fontSize) || 14);
  const byRef = (base * canvasWidth) / SUGGESTED_PX.w;
  if (boxH > 0) {
    return Math.max(6, Math.min(byRef, boxH * 0.78));
  }
  return Math.max(6, byRef);
}

function drawTextField(ctx, text, field, box, canvasWidth) {
  const value = truncate(text, field.maxChars || 40);
  if (field.bgColor) {
    ctx.fillStyle = field.bgColor;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }

  const fontSize = scaledFontSize(field, canvasWidth, box.h);
  const weight = field.fontWeight === "bold" ? "bold" : "normal";
  const family = field.fontFamily || "Tahoma, Arial, sans-serif";
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  ctx.fillStyle = field.color || "#1A365D";
  ctx.font = `${weight} ${fontSize}px ${family}`;
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";

  const padX = Math.max(3, fontSize * 0.2);
  const align = field.align || "right";
  let tx = box.x + box.w / 2;
  if (align === "right") {
    ctx.textAlign = "right";
    tx = box.x + box.w - padX;
  } else if (align === "left") {
    ctx.textAlign = "left";
    tx = box.x + padX;
  } else {
    ctx.textAlign = "center";
  }

  let draw = value;
  const maxW = Math.max(4, box.w - padX * 2);
  while (draw.length > 1 && ctx.measureText(draw).width > maxW) {
    draw = `${draw.slice(0, -2)}…`;
  }
  ctx.fillText(draw, tx, box.y + box.h / 2);
  ctx.restore();
}

/** يرسم QR كمربع contain داخل المساحة — بدون قص لأي ضلع */
function drawQrInBox(ctx, qrImg, field, box) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  // هامش خفيف + quiet zone جوّه صورة الـ QR نفسها
  const pad = Math.max(2, Math.min(box.w, box.h) * 0.04);
  const innerW = Math.max(4, box.w - pad * 2);
  const innerH = Math.max(4, box.h - pad * 2);
  const size = Math.min(innerW, innerH);
  const qx = box.x + (box.w - size) / 2;
  const qy = box.y + (box.h - size) / 2;

  ctx.fillStyle =
    field.bgColor && field.bgColor !== "transparent"
      ? field.bgColor
      : "#FFFFFF";
  ctx.fillRect(qx, qy, size, size);

  if (qrImg && size >= 4) {
    // contain صريح: نفس العرض والارتفاع (مربع) داخل الصندوق فقط
    ctx.drawImage(qrImg, qx, qy, size, size);
  }
  ctx.restore();
}

/**
 * يرسم كارت طالب واحد على Canvas وفق التصميم المحفوظ.
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function renderStudentCardCanvas({
  design,
  student,
  fallbacks = {},
  width = SUGGESTED_PX.w,
  height = SUGGESTED_PX.h,
  qrCache,
  backgroundImage,
}) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas غير مدعوم");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const bg =
    backgroundImage ||
    (design?.background_url ? await loadImage(design.background_url) : null);
  if (bg) {
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  }

  const fields = Array.isArray(design?.layout_json) ? design.layout_json : [];
  const data = resolveStudentFields(student, fallbacks);
  const needQr = fields.some((f) => f.enabled !== false && f.type === "qr");
  const qrUrl = needQr ? await resolveQrDataUrl(student, qrCache) : null;
  let qrImg = null;
  if (qrUrl) {
    try {
      qrImg = await loadImage(qrUrl);
    } catch {
      qrImg = null;
    }
  }

  for (const field of fields) {
    if (field.enabled === false) continue;
    const raw = pctBox(field, canvas.width, canvas.height);
    // قص على حدود الكارت بدون تشويه نسبة عنصر الـ QR
    const x = Math.max(0, Math.min(raw.x, canvas.width - 2));
    const y = Math.max(0, Math.min(raw.y, canvas.height - 2));
    const w = Math.max(2, Math.min(raw.w, canvas.width - x));
    const h = Math.max(2, Math.min(raw.h, canvas.height - y));
    const safe = { x, y, w, h };

    if (field.type === "qr") {
      drawQrInBox(ctx, qrImg, field, safe);
      continue;
    }
    if (field.type === "barcode") {
      const barBg =
        field.bgColor && field.bgColor !== "transparent" ? field.bgColor : null;
      ctx.save();
      ctx.beginPath();
      ctx.rect(safe.x, safe.y, safe.w, safe.h);
      ctx.clip();
      drawCode39Barcode(ctx, data.code || "0", {
        x: safe.x,
        y: safe.y,
        w: safe.w,
        h: safe.h,
        color: field.color || "#111111",
        bg: barBg,
        showText: true,
      });
      ctx.restore();
      continue;
    }

    let text = "";
    if (field.type === "name") text = data.name;
    else if (field.type === "grade") text = data.grade;
    else if (field.type === "group") text = data.group;
    else if (field.type === "code") text = data.code;
    else if (field.type === "label") text = field.label || "";

    drawTextField(ctx, text, field, safe, canvas.width);
  }

  return canvas;
}

export { loadImage, scaledFontSize };
