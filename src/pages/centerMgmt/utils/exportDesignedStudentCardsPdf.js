import jsPDF from "jspdf";
import { fetchStudentQr } from "../../../api/centerMgmtApi";
import { field, studentCode, studentName } from "../centerMgmtUtils";
import { CARD_ASPECT, CARD_H_MM, CARD_W_MM } from "./cardDesignDefaults";
import { loadImage, renderStudentCardCanvas } from "./renderStudentCardCanvas";

const A4_W = 210;
const A4_H = 297;

/** تخطيطات الصفحة — 9 أفقية تملأ A4 بأفضل شكل */
const GRID_PRESETS = {
  1: { cols: 1, rows: 1, landscape: false },
  2: { cols: 1, rows: 2, landscape: false },
  4: { cols: 2, rows: 2, landscape: false },
  6: { cols: 2, rows: 3, landscape: false },
  8: { cols: 2, rows: 4, landscape: false },
  9: { cols: 3, rows: 3, landscape: true },
  12: { cols: 3, rows: 4, landscape: false },
};

const QR_FETCH_CONCURRENCY = 8;
const RENDER_CONCURRENCY = 4;
/** دقة رسم كافية للطباعة بدون إبطاء التصدير */
const MAX_RENDER_W = 1100;

function pickQrPayload(qrData, student) {
  const src =
    qrData?.data && typeof qrData.data === "object"
      ? { ...qrData, ...qrData.data }
      : qrData || {};
  const firstGroup =
    (Array.isArray(student?.groups) && student.groups[0]) ||
    student?.group ||
    null;
  return {
    ...student,
    groups: student?.groups,
    group: firstGroup || student?.group,
    grade_name:
      student?.grade_name ||
      firstGroup?.grade_name ||
      firstGroup?.gradeName ||
      firstGroup?.grade?.name ||
      null,
    group_name:
      student?.group_name ||
      firstGroup?.name ||
      firstGroup?.group_name ||
      firstGroup?.groupName ||
      null,
    qr_token: field(src, "qr_token", "qrToken", "token") || student.qr_token,
    qr_payload: field(src, "qr_payload", "qrPayload", "payload") || student.qr_payload,
    qr_image_base64:
      field(src, "qr_image_base64", "qrImageBase64", "qr_image", "image_base64") ||
      student.qr_image_base64,
    barcode: field(src, "barcode") || studentCode(student),
    student_code: studentCode(student) || field(src, "student_code", "studentCode"),
    full_name: studentName(student),
  };
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

function computePageLayout(preset) {
  const landscape = Boolean(preset.landscape);
  const pageW = landscape ? A4_H : A4_W;
  const pageH = landscape ? A4_W : A4_H;

  // هوامش وفجوات ضيقة عشان الكروت تكبر وتملى الصفحة
  const marginX = preset.cols >= 3 ? 4 : 6;
  const marginY = preset.rows >= 3 ? 4 : 6;
  const gapX = 2.2;
  const gapY = 2.2;

  const usableW = pageW - marginX * 2 - gapX * (preset.cols - 1);
  const usableH = pageH - marginY * 2 - gapY * (preset.rows - 1);

  // كبّر الكارت لملء الصفحة مع الحفاظ على نسبة ID-1 (مش محدود بـ scale=1)
  const scale = Math.min(
    usableW / (preset.cols * CARD_W_MM),
    usableH / (preset.rows * CARD_H_MM),
  );
  let cardW = CARD_W_MM * scale;
  let cardH = CARD_H_MM * scale;

  // تأكيد النسبة لو التقريب أثّر
  if (Math.abs(cardW / cardH - CARD_ASPECT) > 0.01) {
    cardH = cardW / CARD_ASPECT;
  }

  const gridW = preset.cols * cardW + (preset.cols - 1) * gapX;
  const gridH = preset.rows * cardH + (preset.rows - 1) * gapY;
  const originX = (pageW - gridW) / 2;
  const originY = (pageH - gridH) / 2;

  return { pageW, pageH, landscape, cardW, cardH, gapX, gapY, originX, originY };
}

function resolveRenderSize(design) {
  const naturalW = Math.max(1, Math.round(design.background_width_px || 1011));
  const naturalH = Math.max(1, Math.round(design.background_height_px || 638));
  if (naturalW <= MAX_RENDER_W) {
    return { width: naturalW, height: naturalH };
  }
  const width = MAX_RENDER_W;
  const height = Math.max(1, Math.round((naturalH * width) / naturalW));
  return { width, height };
}

/**
 * تصدير كروت المجموعة — يملأ الصفحة + جلب QR متوازي أسرع.
 */
export async function exportDesignedStudentCardsPdf({
  design,
  students,
  groupName = "",
  gradeName = "",
  cardsPerPage,
  onProgress,
  fileName,
}) {
  if (!design?.background_url) {
    throw new Error("احفظ تصميم الكارت أولاً قبل التصدير");
  }
  if (!Array.isArray(students) || !students.length) {
    throw new Error("لا يوجد طلاب للتصدير");
  }

  const perPage = GRID_PRESETS[cardsPerPage] ? cardsPerPage : design.cards_per_page || 9;
  const preset = GRID_PRESETS[perPage] || GRID_PRESETS[9];
  const layout = computePageLayout(preset);

  const pdf = new jsPDF({
    orientation: layout.landscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const bgImage = await loadImage(design.background_url);
  const qrCache = new Map();
  const { width: renderW, height: renderH } = resolveRenderSize(design);
  const activeDesign = {
    ...design,
    layout_json: (design.layout_json || []).filter((f) => f.enabled !== false),
  };

  // 1) جهّز بيانات الطلاب — استخدم qr_token الموجود، وجيب الباقي بالتوازي
  const enriched = await mapPool(students, QR_FETCH_CONCURRENCY, async (student, index) => {
    onProgress?.(Math.min(index, students.length - 1), students.length * 2);

    const base = {
      ...student,
      full_name: studentName(student),
      student_code: studentCode(student),
      grade_name: student.grade_name || gradeName || null,
      group_name: student.group_name || groupName || null,
    };

    if (String(student?.id || "").startsWith("sample-")) return base;

    const hasToken = Boolean(student?.qr_token || student?.qrToken);
    if (hasToken) {
      return {
        ...base,
        qr_token: student.qr_token || student.qrToken,
        qr_payload: student.qr_payload || student.qrPayload || null,
      };
    }

    try {
      if (student?.id) {
        const qr = await fetchStudentQr(student.id);
        return pickQrPayload(qr, base);
      }
    } catch {
      /* استخدم البيانات المتاحة */
    }
    return base;
  });

  // 2) ارسم الكروت على دفعات متوازية ثم رصّها في الـ PDF
  const dataUrls = await mapPool(enriched, RENDER_CONCURRENCY, async (student, index) => {
    const canvas = await renderStudentCardCanvas({
      design: activeDesign,
      student,
      fallbacks: { grade: gradeName, group: groupName },
      width: renderW,
      height: renderH,
      qrCache,
      backgroundImage: bgImage,
    });
    // JPEG أسرع وأخف؛ الـ QR المختصر (UUID) يتحمّل الضغط مع تصحيح أخطاء عالي
    const url = canvas.toDataURL("image/jpeg", 0.93);
    onProgress?.(students.length + index + 1, students.length * 2);
    return url;
  });

  for (let i = 0; i < dataUrls.length; i += 1) {
    const indexInPage = i % perPage;
    if (i > 0 && indexInPage === 0) pdf.addPage();

    const col = indexInPage % preset.cols;
    const row = Math.floor(indexInPage / preset.cols);
    const x = layout.originX + col * (layout.cardW + layout.gapX);
    const y = layout.originY + row * (layout.cardH + layout.gapY);

    pdf.addImage(
      dataUrls[i],
      "JPEG",
      x,
      y,
      layout.cardW,
      layout.cardH,
      undefined,
      "FAST",
    );
  }

  onProgress?.(students.length * 2, students.length * 2);

  const safeName = String(fileName || groupName || "كروت-الطلاب")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .slice(0, 80);
  pdf.save(`${safeName}.pdf`);
}
