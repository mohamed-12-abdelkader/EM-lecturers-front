import { useCallback, useEffect, useRef, useState } from "react";
import { createQrDecoder } from "./qrDecoder";

const CAMERA_KEY = "center-attendance-camera";
const FRAME_GAP_MS = 40;
const MAX_EDGE = 800;

const readSavedCamera = () => {
  try {
    return localStorage.getItem(CAMERA_KEY) || "";
  } catch {
    return "";
  }
};

function cameraErrorMessage(err) {
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "المتصفح مانع الكاميرا. اسمح بالكاميرا للموقع من إعدادات المتصفح ثم أعد المحاولة.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "لا توجد كاميرا متاحة على هذا الجهاز. اكتب كود الطالب بالأسفل.";
    case "NotReadableError":
    case "AbortError":
      return "الكاميرا مستخدمة في تطبيق آخر. أغلقه ثم أعد المحاولة.";
    default:
      return "تعذر تشغيل الكاميرا. أعد المحاولة أو اكتب كود الطالب بالأسفل.";
  }
}

async function openCamera(deviceId) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error("no camera api"), { name: "NotFoundError" });
  }
  const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
  const request = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video });
  if (deviceId) {
    try {
      return await request({ ...size, deviceId: { exact: deviceId } });
    } catch (err) {
      // كاميرا محفوظة لم تعد موجودة
      if (err?.name !== "OverconstrainedError" && err?.name !== "NotFoundError") throw err;
    }
  }
  return request({ ...size, facingMode: { ideal: "environment" } });
}

/** يرسم الجزء الظاهر فقط من الفيديو (object-fit: cover) مصغّراً للقراءة السريعة. */
function drawVisibleFrame(video, canvas, context) {
  const { videoWidth: vw, videoHeight: vh, clientWidth: cw, clientHeight: ch } = video;
  if (!vw || !vh || !cw || !ch) return false;
  const cover = Math.max(cw / vw, ch / vh);
  const sw = Math.min(vw, cw / cover);
  const sh = Math.min(vh, ch / cover);
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  context.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, width, height);
  return true;
}

/**
 * الكاميرا + القراءة المستمرة. `onCodes(texts)` تُستدعى لكل إطار فيه QR؛
 * القراءة لا تتوقف أبداً أثناء التسجيل على السيرفر.
 */
export function useQrCamera({ active, onCodes }) {
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const onCodesRef = useRef(onCodes);
  onCodesRef.current = onCodes;

  const [state, setState] = useState("idle"); // idle | starting | running | error
  const [error, setError] = useState("");
  const [torch, setTorch] = useState({ supported: false, on: false });
  const [cameras, setCameras] = useState([]);
  const [deviceId, setDeviceId] = useState(readSavedCamera);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(() => !document.hidden);

  // iOS يجمّد الفيديو عند ترك الصفحة: نقفل الكاميرا ونفتحها من جديد عند الرجوع
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  useEffect(() => {
    if (!active || !visible) {
      setState("idle");
      return undefined;
    }

    let stopped = false;
    let stream = null;
    let timer = 0;
    let wakeLock = null;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const fail = (err, message) => {
      if (stopped) return;
      setError(message || cameraErrorMessage(err));
      setState("error");
    };

    const run = async () => {
      setState("starting");
      setError("");
      setTorch({ supported: false, on: false });
      const decoderPromise = createQrDecoder();
      decoderPromise.catch(() => {});

      try {
        stream = await openCamera(deviceId);
      } catch (err) {
        fail(err);
        return;
      }
      const video = videoRef.current;
      if (stopped || !video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const [track] = stream.getVideoTracks();
      trackRef.current = track;
      track.addEventListener("ended", () => fail({ name: "NotReadableError" }));
      const capabilities = track.getCapabilities?.() || {};
      if (capabilities.focusMode?.includes("continuous")) {
        track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
      }

      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        /* autoplay + muted يكفيان؛ بعض المتصفحات ترفض play() وتشغّل الفيديو */
      }
      if (stopped) return;
      setState("running");
      setTorch({ supported: Boolean(capabilities.torch), on: false });

      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          if (!stopped) setCameras(devices.filter((d) => d.kind === "videoinput" && d.deviceId));
        })
        .catch(() => {});
      navigator.wakeLock
        ?.request("screen")
        .then((lock) => {
          if (stopped) lock.release().catch(() => {});
          else wakeLock = lock;
        })
        .catch(() => {});

      let decode;
      try {
        decode = await decoderPromise;
      } catch (err) {
        fail(err, "تعذر تحميل قارئ الـ QR. تأكد من الإنترنت ثم أعد المحاولة، أو اكتب كود الطالب.");
        return;
      }

      const tick = async () => {
        if (stopped) return;
        try {
          if (video.readyState >= 2 && drawVisibleFrame(video, canvas, context)) {
            const codes = await decode(canvas, context);
            if (!stopped && codes.length) onCodesRef.current?.(codes);
          }
        } catch {
          /* إطار واحد فشل: نكمل بالذي بعده */
        }
        if (!stopped) timer = window.setTimeout(tick, FRAME_GAP_MS);
      };
      tick();
    };

    run();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      wakeLock?.release().catch(() => {});
      trackRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [active, visible, deviceId, attempt]);

  const toggleTorch = useCallback(async () => {
    const next = !torch.on;
    try {
      await trackRef.current?.applyConstraints({ advanced: [{ torch: next }] });
      setTorch({ supported: true, on: next });
    } catch {
      setTorch({ supported: false, on: false });
    }
  }, [torch.on]);

  const switchCamera = useCallback(() => {
    if (cameras.length < 2) return;
    const currentId = trackRef.current?.getSettings?.().deviceId || deviceId;
    const index = cameras.findIndex((c) => c.deviceId === currentId);
    const next = cameras[(index + 1) % cameras.length].deviceId;
    try {
      localStorage.setItem(CAMERA_KEY, next);
    } catch {
      /* ignore */
    }
    setDeviceId(next);
  }, [cameras, deviceId]);

  const restart = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    videoRef,
    state,
    error,
    torch,
    toggleTorch,
    canSwitch: cameras.length > 1,
    switchCamera,
    restart,
  };
}
