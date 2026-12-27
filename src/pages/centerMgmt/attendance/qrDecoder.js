/**
 * قارئ QR للإطارات: قارئ المتصفح (BarcodeDetector) لو موجود، وإلا ZXing (WebAssembly)
 * الذي يُحمّل عند الحاجة فقط. لو قارئ المتصفح فشل أو لم يقرأ شيئاً لفترة، ZXing يكمّل معاه.
 */
const NATIVE_QUIET_FRAMES = 25;

let zxingPromise = null;

function loadZxing() {
  if (!zxingPromise) {
    zxingPromise = Promise.all([
      import("zxing-wasm/reader"),
      import("zxing-wasm/reader/zxing_reader.wasm?url"),
    ])
      .then(async ([zxing, wasm]) => {
        await zxing.prepareZXingModule({
          overrides: {
            locateFile: (path, prefix) =>
              path.endsWith(".wasm") ? wasm.default : prefix + path,
          },
          fireImmediately: true,
        });
        return (imageData) =>
          zxing
            .readBarcodes(imageData, {
              formats: ["QRCode"],
              tryHarder: true,
              maxNumberOfSymbols: 4,
            })
            .then((results) => results.filter((r) => r.isValid && r.text).map((r) => r.text));
      })
      .catch((err) => {
        zxingPromise = null;
        throw err;
      });
  }
  return zxingPromise;
}

async function createNative() {
  if (!("BarcodeDetector" in window)) return null;
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats();
    if (!formats.includes("qr_code")) return null;
    return new window.BarcodeDetector({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

export async function createQrDecoder() {
  let native = await createNative();
  let zxing = native ? null : await loadZxing();
  let quietFrames = 0;
  let nativeErrors = 0;

  /** @returns {Promise<string[]>} نصوص الأكواد الظاهرة في الإطار */
  return async function decode(canvas, context) {
    if (native) {
      try {
        const found = (await native.detect(canvas)).map((c) => c.rawValue).filter(Boolean);
        nativeErrors = 0;
        if (found.length) {
          quietFrames = 0;
          return found;
        }
      } catch (err) {
        nativeErrors += 1;
        if (nativeErrors >= 3) {
          native = null;
          zxing = await loadZxing();
        } else {
          return [];
        }
      }
      quietFrames += 1;
      if (native && quietFrames < NATIVE_QUIET_FRAMES) return [];
      if (!zxing) {
        zxing = await loadZxing().catch(() => null);
        if (!zxing) {
          quietFrames = 0;
          return [];
        }
      }
      if (native && quietFrames % 3 !== 0) return [];
    }
    return zxing(context.getImageData(0, 0, canvas.width, canvas.height));
  };
}

/** تحميل مسبق أثناء اختيار المجموعة حتى يبدأ المسح فور فتح الكاميرا. */
export async function warmUpQrDecoder() {
  try {
    if (!(await createNative())) await loadZxing();
  } catch {
    /* يُعاد المحاولة عند فتح الكاميرا */
  }
}
