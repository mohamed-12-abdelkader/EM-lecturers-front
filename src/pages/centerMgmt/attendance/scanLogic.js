import { normalizeDigits } from "../centerMgmtUtils";

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

const DAY_BY_INDEX = ["الاحد", "الاثنين", "الثلاثاء", "الاربعاء", "الخميس", "الجمعة", "السبت"];

/** الـ token من أي شكل QR (UUID، JSON، رابط، كارت ولي أمر قديم) أو null لو مش كارت طالب. */
export function extractQrToken(text) {
  return String(text || "").match(UUID_RE)?.[0]?.toLowerCase() || null;
}

const plainDay = (day) =>
  String(day || "")
    .trim()
    .replace(/[أإآ]/g, "ا");

export function isScheduledDay(days, dateIso) {
  const date = new Date(`${dateIso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  return (days || []).map(plainDay).includes(DAY_BY_INDEX[date.getDay()]);
}

/** فهرس الطلاب للتعرّف على الكارت فوراً بدون انتظار السيرفر. */
export function buildRosterIndex(students) {
  const byToken = new Map();
  const byCode = new Map();
  students.forEach((student) => {
    const token = student.qr_token || student.qrToken;
    if (token) byToken.set(String(token).toLowerCase(), student);
    const code = String(student.student_code ?? student.studentCode ?? "")
      .trim()
      .toUpperCase();
    if (code) byCode.set(code, [...(byCode.get(code) || []), student]);
  });
  return { byToken, byCode };
}

/** كروت قديمة بدون token مكتوب فيها JSON بكود الطالب. */
function codeFromJson(text) {
  try {
    return JSON.parse(text)?.student_code ?? null;
  } catch {
    return null;
  }
}

/**
 * النص الممسوح أو المكتوب ← { token } أو { code } مع الطالب لو موجود في القائمة.
 * `ambiguous` لو أكثر من طالب بنفس الكود.
 */
export function resolveInput(text, index) {
  const token = extractQrToken(text);
  if (token) return { token, student: index.byToken.get(token) || null };
  const code = normalizeDigits(codeFromJson(text) ?? text).trim().toUpperCase();
  if (!code) return null;
  const matches = index.byCode.get(code) || [];
  return {
    code,
    student: matches.length === 1 ? matches[0] : null,
    ambiguous: matches.length > 1,
  };
}

/**
 * الكارت بيفضل قدام الكاميرا عشرات الإطارات: نعتبره مسحة جديدة فقط
 * لو غاب عن الكاميرا `gapMs` ثم رجع.
 */
export function createSeenTracker(gapMs = 1500) {
  const lastSeen = new Map();
  return {
    isNew(code, now = Date.now()) {
      const previous = lastSeen.get(code);
      lastSeen.set(code, now);
      if (lastSeen.size > 200) {
        for (const [key, at] of lastSeen) if (now - at > gapMs) lastSeen.delete(key);
      }
      return previous == null || now - previous > gapMs;
    },
    reset() {
      lastSeen.clear();
    },
  };
}
