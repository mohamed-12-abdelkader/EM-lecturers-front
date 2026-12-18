import jsPDF from "jspdf";
import { fetchStudentQr } from "../../../api/centerMgmtApi";
import { field, studentCode, studentName } from "../centerMgmtUtils";
import { CARD_H_MM, CARD_W_MM } from "./cardDesignDefaults";
import { loadImage, renderStudentCardCanvas } from "./renderStudentCardCanvas";

const A4_W = 210;
const A4_H = 297;

const GRID_PRESETS = {
  1: { cols: 1, rows: 1, landscape: false },
  2: { cols: 1, rows: 2, landscape: false },
  4: { cols: 2, rows: 2, landscape: false },
  6: { cols: 2, rows: 3, landscape: false },
  8: { cols: 2, rows: 4, landscape: false },
  9: { cols: 3, rows: 3, landscape: true },
};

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

/**
 * تصدير كروت حسب تصميم المدرس بأبعاد حقيقية 85.6×54 مم.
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
  const landscape = Boolean(preset.landscape);
  const pageW = landscape ? A4_H : A4_W;
  const pageH = landscape ? A4_W : A4_H;

  const marginX = 6;
  const marginY = 6;
  const gapX = 3;
  const gapY = 3;

  const usableW = pageW - marginX * 2 - gapX * (preset.cols - 1);
  const usableH = pageH - marginY * 2 - gapY * (preset.rows - 1);

  // حافظ على الأبعاد الحقيقية للكارت (مم) مع تصغير موحّد إن لزم
  const scale = Math.min(
    1,
    usableW / (preset.cols * CARD_W_MM),
    usableH / (preset.rows * CARD_H_MM),
  );
  const cardW = CARD_W_MM * scale;
  const cardH = CARD_H_MM * scale;

  const pdf = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const bgImage = await loadImage(design.background_url);
  const qrCache = new Map();
  const renderW = Math.round(design.background_width_px || 1011);
  const renderH = Math.round(design.background_height_px || 638);

  const enriched = [];
  for (let i = 0; i < students.length; i += 1) {
    const student = students[i];
    onProgress?.(i, students.length);
    let withQr = student;
    try {
      if (student?.id && !String(student.id).startsWith("sample-")) {
        const qr = await fetchStudentQr(student.id);
        withQr = pickQrPayload(qr, student);
      }
    } catch {
      withQr = {
        ...student,
        full_name: studentName(student),
        student_code: studentCode(student),
      };
    }
    enriched.push(withQr);
  }

  for (let i = 0; i < enriched.length; i += 1) {
    const indexInPage = i % perPage;
    if (i > 0 && indexInPage === 0) pdf.addPage();

    const col = indexInPage % preset.cols;
    const row = Math.floor(indexInPage / preset.cols);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);

    const canvas = await renderStudentCardCanvas({
      design: {
        ...design,
        layout_json: (design.layout_json || []).filter((f) => f.enabled !== false),
      },
      student: enriched[i],
      fallbacks: { grade: gradeName, group: groupName },
      width: renderW,
      height: renderH,
      qrCache,
      backgroundImage: bgImage,
    });

    // PNG يحافظ على حواف الـ QR حادة وقابلة للمسح
    const img = canvas.toDataURL("image/png");
    pdf.addImage(img, "PNG", x, y, cardW, cardH, undefined, "FAST");
    onProgress?.(i + 1, students.length);
  }

  const safeName = String(fileName || groupName || "كروت-الطلاب")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .slice(0, 80);
  pdf.save(`${safeName}.pdf`);
}
