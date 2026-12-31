import { getYouTubeVideoId } from "./youtubeEmbed";

const YT_API_SRC = "https://www.youtube.com/iframe_api";
const YT_ORIGINS = ["https://www.youtube.com", "https://www.youtube-nocookie.com", "https://i.ytimg.com"];
const LAST_TYPE_KEY = "video-player:last-type";

let ytApiPromise = null;
let pagePrefetched = false;

/** تقدير تقريبي لضعف الاتصال (غير متاح في كل المتصفحات). */
export function isSlowConnection() {
  if (typeof navigator === "undefined") return false;
  const c = navigator.connection;
  if (!c) return false;
  if (c.saveData) return true;
  if (["slow-2g", "2g", "3g"].includes(c.effectiveType)) return true;
  return typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 1.5;
}

function preconnect(origin) {
  if (document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) return;
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = origin;
  document.head.appendChild(link);
}

/** يحمّل YouTube IFrame API مرة واحدة، ويسمح بإعادة المحاولة بعد الفشل. */
export function loadYouTubeApi() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (typeof window.YT?.Player === "function") return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  YT_ORIGINS.forEach(preconnect);

  ytApiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === "function") previous();
      resolve(window.YT);
    };

    const script = document.createElement("script");
    script.src = YT_API_SRC;
    script.async = true;
    script.onerror = () => {
      script.remove();
      ytApiPromise = null;
      reject(new Error("YouTube API failed to load"));
    };
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

export function rememberStreamType(type) {
  try {
    if (type) localStorage.setItem(LAST_TYPE_KEY, type);
  } catch {
    /* ignore */
  }
}

function likelyYouTube(url) {
  if (url) return Boolean(getYouTubeVideoId(url));
  try {
    return (localStorage.getItem(LAST_TYPE_KEY) || "youtube") === "youtube";
  } catch {
    return true;
  }
}

/** يبدأ تجهيز مشغل يوتيوب بالتوازي مع جلب بيانات الفيديو. */
export function warmUpVideoPlayer(url) {
  if (typeof window === "undefined" || !likelyYouTube(url)) return;
  loadYouTubeApi().catch(() => {});
}

/** عند نية فتح الفيديو: حمّل كود صفحة المشغل مسبقاً. */
export function prefetchVideoPage(url) {
  if (pagePrefetched) return;
  pagePrefetched = true;
  import("../pages/leacter/Vedio").catch(() => {
    pagePrefetched = false;
  });
  warmUpVideoPlayer(url);
}
