export const CAMPAIGNS_PATH = "/admin/whatsapp/sales-agent/campaigns";

export const CAMPAIGN_STATUS = {
  draft: { label: "مسودة", color: "gray" },
  running: { label: "قيد الإرسال", color: "blue" },
  paused: { label: "متوقفة مؤقتاً", color: "orange" },
  completed: { label: "مكتملة", color: "green" },
  cancelled: { label: "ملغاة", color: "red" },
};

export const RECIPIENT_STATUS = {
  pending: { label: "في الانتظار", color: "gray" },
  sending: { label: "جارٍ الإرسال", color: "blue" },
  sent: { label: "تم الإرسال", color: "green" },
  failed: { label: "فشل", color: "red" },
  unknown: { label: "غير مؤكدة", color: "orange" },
  cancelled: { label: "ملغاة", color: "gray" },
  skipped: { label: "مستبعدة", color: "purple" },
};

export const IMPORT_STATUS = {
  valid: { label: "صالح", color: "green" },
  duplicate: { label: "مكرر", color: "orange" },
  invalid: { label: "غير صالح", color: "red" },
  opted_out: { label: "ألغى الاشتراك", color: "purple" },
};

export const MESSAGE_TYPES = {
  text: "نص فقط",
  image: "صورة فقط",
  text_image: "نص مع صورة",
};

export const COUNTRIES = [
  ["EG", "مصر (+20)"],
  ["SA", "السعودية (+966)"],
  ["AE", "الإمارات (+971)"],
  ["KW", "الكويت (+965)"],
  ["QA", "قطر (+974)"],
  ["BH", "البحرين (+973)"],
  ["OM", "عُمان (+968)"],
  ["JO", "الأردن (+962)"],
  ["LB", "لبنان (+961)"],
  ["IQ", "العراق (+964)"],
  ["LY", "ليبيا (+218)"],
  ["SD", "السودان (+249)"],
  ["MA", "المغرب (+212)"],
  ["DZ", "الجزائر (+213)"],
  ["TN", "تونس (+216)"],
  ["TR", "تركيا (+90)"],
  ["GB", "بريطانيا (+44)"],
  ["US", "الولايات المتحدة (+1)"],
];

export const errMsg = (err) => err?.response?.data?.message || err?.message || "حدث خطأ غير متوقع";

export const fmtNum = (n) => Number(n || 0).toLocaleString("en-US");

export const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleString("ar-EG-u-nu-latn", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

const unit = (n, one, many) => `${n} ${n >= 3 && n <= 10 ? many : one}`;

export function fmtDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  if (s < 60) return unit(s, "ثانية", "ثوانٍ");
  const totalMins = Math.round(s / 60);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  const parts = [];
  if (days) parts.push(unit(days, "يوم", "أيام"));
  if (hours) parts.push(unit(hours, "ساعة", "ساعات"));
  if (mins && !days) parts.push(unit(mins, "دقيقة", "دقائق"));
  return parts.join(" و ");
}

export function effectiveDelay(delay, maxPerMinute) {
  const floor = maxPerMinute > 0 ? Math.ceil(60 / maxPerMinute) : 1;
  return Math.max(Number(delay) || 0, floor);
}

export function estimateSeconds(c, maxPerMinute) {
  const n = c.total_recipients || 0;
  const size = Number(c.batch_size) || 1;
  if (n < 2) return 0;
  const gap = effectiveDelay(c.message_delay_seconds, maxPerMinute);
  const breaks = Math.ceil(n / size) - 1;
  return (n - 1 - breaks) * gap + breaks * Math.max(gap, Number(c.batch_delay_seconds) || 0);
}

export function senderLabel(s) {
  if (!s) return "";
  return `${s.label || s.slug}${s.phone_number ? ` — ${s.phone_number}` : ""}`;
}

export function newKey() {
  return window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
