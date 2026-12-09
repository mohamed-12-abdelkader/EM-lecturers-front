/**
 * تحميل pdf.js مع إعدادات مناسبة للعربية في المتصفح.
 *
 * ملاحظة: كثير من مذكرات PDF العربية تستخدم خطوط CID غير مضمّنة جيداً؛
 * pdf.js قد يرسم حروفاً مقطّعة. عارض ملفات الكورس يستخدم محرك المتصفح الأصلي
 * (انظر PdfViewer). هذا الموديول احتياطي لباقي الشاشات.
 */

export const PDFJS_VERSION = "4.10.38";
const PDFJS_CDN = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}`;
const PDFJS_BUILD = `${PDFJS_CDN}/build`;
export const PDFJS_CMAP_URL = `${PDFJS_CDN}/cmaps/`;
export const PDFJS_STANDARD_FONT_URL = `${PDFJS_CDN}/standard_fonts/`;

let pdfjsLibPromise = null;

export async function loadPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import(/* @vite-ignore */ `${PDFJS_BUILD}/pdf.min.mjs`).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS_BUILD}/pdf.worker.min.mjs`;
      return lib;
    });
  }
  return pdfjsLibPromise;
}

function baseDocumentOptions() {
  return {
    cMapUrl: PDFJS_CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: PDFJS_STANDARD_FONT_URL,
    // في المتصفح: السماح بخطوط النظام لـ CIDFonts غير المضمّنة (عربي متصل)
    // false مخصّص لـ Node وغالباً يسبب حروف مبعثرة في المتصفح
    useSystemFonts: true,
    disableFontFace: false,
    // تجنّب تحميل ناقص يفسد ToUnicode/GSUB للخطوط العربية
    disableRange: true,
    disableStream: true,
    disableAutoFetch: false,
  };
}

/**
 * @param {object} opts
 * @param {string} [opts.url]
 * @param {Uint8Array|ArrayBuffer} [opts.data]
 * @param {Record<string, string>} [opts.httpHeaders]
 */
export async function openPdfDocument({ url, data, httpHeaders } = {}) {
  const pdfjs = await loadPdfJs();
  const options = {
    ...baseDocumentOptions(),
  };

  if (data) {
    options.data = data instanceof Uint8Array ? data : new Uint8Array(data);
  } else if (url && httpHeaders && Object.keys(httpHeaders).length > 0) {
    // حمّل بالمتصفح (مع التوكن) ثم مرّر البايتات للـ worker — أضمن للخطوط
    const response = await fetch(url, {
      headers: httpHeaders,
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok) {
      const err = new Error(`فشل تحميل PDF (${response.status})`);
      err.status = response.status;
      throw err;
    }
    options.data = new Uint8Array(await response.arrayBuffer());
  } else if (url) {
    options.url = url;
  } else {
    throw new Error("openPdfDocument: يلزم url أو data");
  }

  return pdfjs.getDocument(options);
}
