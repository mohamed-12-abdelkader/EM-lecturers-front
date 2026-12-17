/**
 * مسار مشاهدة تسجيل البث على صفحة مشغّل الفيديو (/video/watch)
 * بدل المودال داخل صفحة الكورس.
 */
export function getRecordingWatchPath(url, title) {
  if (!url || typeof url !== "string") return "#";
  const trimmed = url.trim();
  if (!trimmed) return "#";

  const params = new URLSearchParams();
  params.set("src", trimmed);
  if (title) params.set("title", String(title));
  return `/video/watch?${params.toString()}`;
}
