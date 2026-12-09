/** استخراج معرف ملف Google Drive من رابط المشاركة */
export function getGoogleDriveFileId(url) {
  if (!url) return null;
  const raw = String(url).trim();
  if (!raw) return null;

  const fileMatch = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];

  try {
    const parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    const fromQuery = parsed.searchParams.get("id");
    if (fromQuery && /^[a-zA-Z0-9_-]+$/.test(fromQuery)) return fromQuery;
  } catch {
    /* ignore */
  }

  return null;
}

export function isGoogleDriveUrl(url) {
  return /drive\.google\.com|drive\.usercontent\.google\.com/i.test(String(url || ""));
}

function resolveDriveFileId(urlOrId) {
  return (
    getGoogleDriveFileId(urlOrId) ||
    (typeof urlOrId === "string" && /^[a-zA-Z0-9_-]+$/.test(urlOrId.trim())
      ? urlOrId.trim()
      : null)
  );
}

/** رابط embed الرسمي — يعمل داخل iframe */
export function getGoogleDrivePreviewUrl(urlOrId, { autoplay = false } = {}) {
  const id = resolveDriveFileId(urlOrId);
  if (!id) return null;
  const base = `https://drive.google.com/file/d/${id}/preview`;
  return autoplay ? `${base}?autoplay=1` : base;
}

/**
 * روابط بث/تحميل مباشرة لتجربة <video> (تعمل مع الملفات العامة الصغيرة/المتوسطة).
 * للملفات الكبيرة قد ترجع Google صفحة HTML بدل الفيديو → نسقط إلى iframe.
 */
export function getGoogleDriveDirectStreamUrls(urlOrId) {
  const id = resolveDriveFileId(urlOrId);
  if (!id) return [];
  const encoded = encodeURIComponent(id);
  return [
    `https://drive.usercontent.google.com/download?id=${encoded}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&confirm=t&id=${encoded}`,
    `https://drive.google.com/uc?export=download&id=${encoded}`,
  ];
}

export function getGoogleDriveThumbnailUrl(urlOrId, size = 1280) {
  const id = resolveDriveFileId(urlOrId);
  if (!id) return null;
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${size}`;
}

/** Google Docs Viewer — يحتاج صلاحية «تحميل» على الملف (لا يُستخدم افتراضياً) */
export function getGoogleDriveGviewEmbedUrl(urlOrId) {
  const id = resolveDriveFileId(urlOrId);
  if (!id) return null;
  const drivePdfUrl = `https://drive.google.com/uc?export=view&id=${id}`;
  return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(drivePdfUrl)}`;
}

/** رابط الفتح الكامل في Google Drive */
export function getGoogleDriveViewUrl(urlOrId) {
  const id = resolveDriveFileId(urlOrId);
  return id ? `https://drive.google.com/file/d/${id}/view` : null;
}

/** embed داخل الموقع — /preview يعمل بصلاحية «عرض» فقط */
export function getGoogleDriveInAppEmbedUrl(urlOrId) {
  return getGoogleDrivePreviewUrl(urlOrId);
}
