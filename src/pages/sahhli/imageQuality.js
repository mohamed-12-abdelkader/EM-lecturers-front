// Must stay in sync with src/modules/sahhli/imageQuality.service.ts in the backend.
export const QUALITY_LIMITS = {
  minShortSide: 600,
  minPaper: 90,
  minTextContrast: 80,
  maxBlur: 0.42,
  minInkRatio: 0.0015,
  analyzeLongSide: 1400,
  uploadLongSide: 2400,
  maxFileBytes: 15 * 1024 * 1024,
};

async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // fall back to <img> decoding below
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawScaled(source, longSide) {
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, longSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toGray(canvas) {
  const { width, height } = canvas;
  const rgba = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    gray[j] = Math.round(0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]);
  }
  return gray;
}

function grayStats(gray) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const percentile = (p) => {
    const target = gray.length * p;
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 255;
  };
  const paper = percentile(0.5);
  const textContrast = paper - percentile(0.001);
  const inkLevel = paper - Math.max(50, textContrast * 0.5);
  let ink = 0;
  for (let v = 0; v < Math.max(0, Math.floor(inkLevel)); v++) ink += hist[v];
  return { paper, textContrast, inkRatio: ink / gray.length };
}

/** No-reference blur score (Crete et al.): 0 = sharp, 1 = fully blurred. */
function blurScore(gray, w, h) {
  const k = 9;
  const half = Math.floor(k / 2);
  const blurH = new Float32Array(w * h);
  const blurV = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -half; x <= half; x++) acc += gray[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      blurH[y * w + x] = acc / k;
      acc += gray[y * w + Math.min(w - 1, x + half + 1)] - gray[y * w + Math.max(0, x - half)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -half; y <= half; y++) acc += gray[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      blurV[y * w + x] = acc / k;
      acc += gray[Math.min(h - 1, y + half + 1) * w + x] - gray[Math.max(0, y - half) * w + x];
    }
  }
  let sFv = 0;
  let sVv = 0;
  let sFh = 0;
  let sVh = 0;
  for (let y = 1; y < h; y++) {
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      const dFv = Math.abs(gray[i] - gray[i - w]);
      const dFh = Math.abs(gray[i] - gray[i - 1]);
      sFv += dFv;
      sFh += dFh;
      sVv += Math.max(0, dFv - Math.abs(blurV[i] - blurV[i - w]));
      sVh += Math.max(0, dFh - Math.abs(blurH[i] - blurH[i - 1]));
    }
  }
  const bv = sFv > 0 ? (sFv - sVv) / sFv : 1;
  const bh = sFh > 0 ? (sFh - sVh) / sFh : 1;
  return Math.max(bv, bh);
}

/** 256-bit difference hash used to spot the same photo added twice. */
function dHash(source) {
  const W = 17;
  const H = 16;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, W, H);
  const gray = toGray(canvas);
  let bits = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W - 1; x++) bits += gray[y * W + x] > gray[y * W + x + 1] ? "1" : "0";
  }
  return bits;
}

export function hashDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

export function evaluateMetrics(m) {
  const reasons = [];
  if (Math.min(m.width, m.height) < QUALITY_LIMITS.minShortSide) {
    reasons.push("دقة الصورة ضعيفة جدًا، صوّر الورقة من مسافة أقرب أو بكاميرا أوضح");
  }
  if (m.paper < QUALITY_LIMITS.minPaper) {
    reasons.push("الصورة مظلمة جدًا، صوّرها في إضاءة أفضل");
  }
  if (m.inkRatio < QUALITY_LIMITS.minInkRatio) {
    reasons.push("لا تظهر في الصورة كتابة، تأكد أنك صوّرت الورقة الصحيحة");
    return reasons;
  }
  if (m.textContrast < QUALITY_LIMITS.minTextContrast) {
    reasons.push("الكتابة باهتة وغير ظاهرة، قلل الإضاءة الزائدة أو ابعد الفلاش");
  }
  if (m.blur > QUALITY_LIMITS.maxBlur) {
    reasons.push("الصورة مهزوزة أو غير واضحة، ثبّت الموبايل وأعد التصوير");
  }
  return reasons;
}

/**
 * Decodes, auto-rotates and downsizes a page photo for upload, then scores its readability.
 * Returns { file, metrics, reasons, hash }; reasons is empty when the page is usable.
 */
export async function prepareSheetImage(file) {
  const isImage = file.type?.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(file.name || "");
  if (!isImage) {
    return { file, metrics: null, hash: null, reasons: ["الملف ليس صورة، ارفع صور الصفحات فقط"] };
  }
  if (file.size > QUALITY_LIMITS.maxFileBytes * 3) {
    return { file, metrics: null, hash: null, reasons: ["حجم الصورة كبير جدًا"] };
  }

  let source;
  try {
    source = await decodeImage(file);
  } catch {
    return {
      file,
      metrics: null,
      hash: null,
      reasons: ["تعذر فتح الصورة، صيغتها غير مدعومة. صوّرها بصيغة JPG أو PNG"],
    };
  }

  const width = source.width;
  const height = source.height;
  const uploadCanvas = drawScaled(source, QUALITY_LIMITS.uploadLongSide);
  const hash = dHash(source);
  if (typeof source.close === "function") source.close();

  const blob = await new Promise((resolve) => uploadCanvas.toBlob(resolve, "image/jpeg", 0.9));
  const baseName = (file.name || "page").replace(/\.[^.]+$/, "");
  const prepared = blob ? new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }) : file;

  const analyzeSource = blob ? await decodeImage(prepared) : uploadCanvas;
  const analyzeCanvas = drawScaled(analyzeSource, QUALITY_LIMITS.analyzeLongSide);
  if (typeof analyzeSource.close === "function") analyzeSource.close();
  const gray = toGray(analyzeCanvas);
  const metrics = {
    width: uploadCanvas.width,
    height: uploadCanvas.height,
    originalWidth: width,
    originalHeight: height,
    ...grayStats(gray),
    blur: blurScore(gray, analyzeCanvas.width, analyzeCanvas.height),
  };
  return { file: prepared, metrics, hash, reasons: evaluateMetrics(metrics) };
}
