import { isGoogleDriveUrl } from "./googleDriveEmbed";
import { prefetchVideoPage } from "./videoPreload";

/** يستخرج رابط الفيديو من كائن المحاضرة */
export function getLectureVideoUrl(video) {
  if (!video || typeof video !== "object") return "";
  return String(
    video.video_url ||
      video.videoUrl ||
      video.url ||
      video.link ||
      "",
  ).trim();
}

export function isLectureDriveVideo(video) {
  return isGoogleDriveUrl(getLectureVideoUrl(video));
}

/** خصائص لرابط الفيديو تبدأ تحميل صفحة المشغل قبل الضغط. */
export function getVideoPrefetchProps(video) {
  if (!video?.id || isLectureDriveVideo(video)) return {};
  const prefetch = () => prefetchVideoPage(getLectureVideoUrl(video));
  return { onPointerEnter: prefetch, onFocus: prefetch, onTouchStart: prefetch };
}

/**
 * مسار مشاهدة الفيديو:
 * - Google Drive → /drive-video/:id
 * - غير ذلك (YouTube وغيره) → /video/:id
 */
export function getLectureVideoWatchPath(video, token) {
  if (!video?.id) return "#";
  const base = isLectureDriveVideo(video)
    ? `/drive-video/${video.id}`
    : `/video/${video.id}`;
  if (!token) return base;
  return `${base}/${encodeURIComponent(token)}`;
}
