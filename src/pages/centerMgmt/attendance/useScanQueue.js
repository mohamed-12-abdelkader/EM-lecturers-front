import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage, scanAttendance } from "../../../api/centerMgmtApi";

const MAX_ONLINE_ATTEMPTS = 6;
const REQUEST_TIMEOUT_MS = 10_000;
const KEEP_ENTRIES = 60;

const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** ينتظر المدة، وينتهي بدري لو النت رجع. */
function waitBeforeRetry(ms) {
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("online", done);
      resolve();
    };
    window.addEventListener("online", done);
    sleep(ms).then(done);
  });
}

function isTemporary(err) {
  if (!err?.response) return true; // لا رد: نت مقطوع أو مهلة انتهت
  const status = err.response.status;
  return status === 429 || status >= 500;
}

/**
 * تسجيل المسح في الخلفية: كل كارت يُرسل فوراً وبالتوازي، ويُعاد إرساله لو النت وقع.
 * التسجيل على السيرفر لا يتكرر لنفس الطالب، فإعادة الإرسال آمنة.
 * القائمة تعيش مع الصفحة لا مع نافذة الكاميرا، فغلق الكاميرا لا يضيّع تسجيلاً.
 */
export function useScanQueue({ onSettled }) {
  const [entries, setEntries] = useState([]);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const patch = useCallback((key, changes) => {
    if (!mountedRef.current) return;
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...changes } : e)));
  }, []);

  const send = useCallback(
    async (entry) => {
      let onlineAttempts = 0;
      for (let attempt = 1; ; attempt += 1) {
        try {
          const result = await scanAttendance(entry.payload, { timeout: REQUEST_TIMEOUT_MS });
          // أول محاولة وصلت لكن الرد ضاع: "مسجّل بالفعل" هنا هو تسجيلنا نحن
          const already = Boolean(result?.already_recorded) && attempt === 1;
          const settled = {
            state: already ? "already" : "saved",
            studentId: result?.student?.id ?? entry.studentId,
            name: entry.name || result?.student?.full_name || "طالب",
            code: entry.code || result?.student?.student_code || "",
            guest: result?.enrolled === false,
          };
          // تحديث القائمة أولاً حتى لا ترمش حالة الطالب بين "جارٍ الحفظ" و"تم"
          await onSettledRef.current?.({ ...entry, ...settled }, result);
          patch(entry.key, settled);
          return;
        } catch (err) {
          const offline = navigator.onLine === false;
          if (!offline) onlineAttempts += 1;
          if (!isTemporary(err) || onlineAttempts >= MAX_ONLINE_ATTEMPTS) {
            const details = err?.response?.data?.details;
            const student = details?.student;
            const settled = {
              state: "failed",
              // كارت غير معروف أو طالب من خارج المجموعة: الإعادة لن تغيّر شيئاً
              canRetry: isTemporary(err) || details?.code === "NOT_SCHEDULED_DAY",
              name: entry.name || student?.full_name || "",
              code: entry.code || student?.student_code || "",
              message: err?.response
                ? apiErrorMessage(err, "تعذر تسجيل الحضور")
                : "لا يوجد اتصال بالسيرفر",
            };
            patch(entry.key, settled);
            onSettledRef.current?.({ ...entry, ...settled }, null);
            return;
          }
          patch(entry.key, { state: "waiting" });
          await waitBeforeRetry(Math.min(8000, 1000 * 2 ** (attempt - 1)));
        }
      }
    },
    [patch],
  );

  const enqueue = useCallback(
    (entry) => {
      const next = { ...entry, state: "saving", message: "", at: Date.now() };
      setEntries((list) =>
        [next, ...list.filter((e) => e.key !== next.key)].filter(
          (e, i) => i < KEEP_ENTRIES || e.state !== "saved",
        ),
      );
      send(next);
    },
    [send],
  );

  const busy = entries.some((e) => e.state === "saving" || e.state === "waiting");

  return { entries, enqueue, busy };
}
