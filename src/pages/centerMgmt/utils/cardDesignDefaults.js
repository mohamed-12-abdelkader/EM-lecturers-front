/** أبعاد كارت السنتر القياسية (ISO ID-1) */
export const CARD_W_MM = 85.6;
export const CARD_H_MM = 54;
export const CARD_ASPECT = CARD_W_MM / CARD_H_MM; // ≈ 1.585
export const SUGGESTED_PX = { w: 1011, h: 638 };
export const ASPECT_TOLERANCE = 0.08;

export const FIELD_TYPES = [
  { type: "name", label: "اسم الطالب" },
  { type: "grade", label: "الصف الدراسي" },
  { type: "group", label: "المجموعة" },
  { type: "code", label: "كود الطالب" },
  { type: "qr", label: "QR Code" },
  { type: "barcode", label: "Barcode" },
  { type: "label", label: "نص ثابت" },
];

export function uid(prefix = "f") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

/** تخطيط افتراضي كنسب مئوية من أبعاد الكارت */
export function createDefaultLayout() {
  return [
    {
      id: uid("name"),
      type: "name",
      x: 18,
      y: 20,
      w: 48,
      h: 11,
      fontSize: 22,
      color: "#1A365D",
      align: "right",
      fontFamily: "Tahoma",
      fontWeight: "bold",
      bgColor: null,
      maxChars: 28,
    },
    {
      id: uid("grade"),
      type: "grade",
      x: 18,
      y: 34,
      w: 48,
      h: 9,
      fontSize: 16,
      color: "#2C5282",
      align: "right",
      fontFamily: "Tahoma",
      fontWeight: "normal",
      bgColor: null,
      maxChars: 30,
    },
    {
      id: uid("group"),
      type: "group",
      x: 18,
      y: 46,
      w: 48,
      h: 9,
      fontSize: 16,
      color: "#2C5282",
      align: "right",
      fontFamily: "Tahoma",
      fontWeight: "normal",
      bgColor: null,
      maxChars: 30,
    },
    {
      id: uid("code"),
      type: "code",
      x: 18,
      y: 58,
      w: 48,
      h: 10,
      fontSize: 22,
      color: "#DD6B20",
      align: "right",
      fontFamily: "Tahoma",
      fontWeight: "bold",
      bgColor: null,
      maxChars: 16,
    },
    {
      id: uid("qr"),
      type: "qr",
      // مربع تقريباً داخل الإطار الأبيض يمين القالب
      x: 68,
      y: 22,
      w: 26,
      h: 42,
      fontSize: 10,
      color: "#000000",
      align: "center",
      fontFamily: "Tahoma",
      fontWeight: "normal",
      bgColor: "#FFFFFF",
    },
    {
      id: uid("barcode"),
      type: "barcode",
      x: 8,
      y: 72,
      w: 52,
      h: 14,
      fontSize: 10,
      color: "#111111",
      align: "center",
      fontFamily: "Tahoma",
      fontWeight: "normal",
      bgColor: null,
    },
  ];
}

export function clampField(field) {
  const w = Math.min(100, Math.max(2, Number(field.w) || 10));
  const h = Math.min(100, Math.max(2, Number(field.h) || 8));
  const x = Math.min(100 - w, Math.max(0, Number(field.x) || 0));
  const y = Math.min(100 - h, Math.max(0, Number(field.y) || 0));
  return {
    ...field,
    x,
    y,
    w,
    h,
    enabled: field.enabled === false ? false : true,
  };
}

export function checkAspectRatio(width, height) {
  if (!width || !height) return { ok: false, ratio: 0, delta: 1 };
  const ratio = width / height;
  const delta = Math.abs(ratio - CARD_ASPECT) / CARD_ASPECT;
  return { ok: delta <= ASPECT_TOLERANCE, ratio, delta };
}

export const SAMPLE_STUDENTS = [
  {
    id: "sample-1",
    full_name: "محمد أحمد علي",
    student_code: "1024",
    grade_name: "الصف الثالث الثانوي",
    group_name: "مجموعة السبت صباحاً",
  },
  {
    id: "sample-2",
    full_name: "فاطمة محمود عبد الرحمن حسن",
    student_code: "2048",
    grade_name: "إعدادي",
    group_name: "أ",
  },
  {
    id: "sample-3",
    full_name: "يوسف",
    student_code: "9",
    grade_name: "ثانوي عام",
    group_name: "مجموعة الأحد مساءً — لغة عربية",
  },
];

function firstGroup(student) {
  if (Array.isArray(student?.groups) && student.groups.length) {
    return student.groups[0];
  }
  return student?.group || student?.course_group || null;
}

export function resolveStudentFields(student, fallbacks = {}) {
  const g = firstGroup(student);
  const name =
    student?.full_name ||
    student?.name ||
    fallbacks.name ||
    "—";
  const grade =
    student?.grade_name ||
    student?.grade?.name ||
    g?.grade_name ||
    g?.gradeName ||
    g?.grade?.name ||
    fallbacks.grade ||
    "—";
  const group =
    student?.group_name ||
    student?.group?.name ||
    g?.name ||
    g?.group_name ||
    g?.groupName ||
    fallbacks.group ||
    "—";
  const code = String(
    student?.student_code ||
      student?.code ||
      student?.barcode ||
      g?.member_no ||
      fallbacks.code ||
      "",
  ).trim();
  return { name, grade, group, code };
}
