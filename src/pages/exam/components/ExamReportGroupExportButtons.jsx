import { useState } from "react";
import { Flex, Tooltip, useToast } from "@chakra-ui/react";
import { FaFileExcel, FaFilePdf } from "react-icons/fa";
import { ExamButton } from "./TeacherExamHeader";
import {
  downloadExamReportGroupExcel,
  downloadExamReportGroupPdf,
} from "../utils/exportExamReportGroup";

export default function ExamReportGroupExportButtons({
  examinedStudents = [],
  notExaminedStudents = [],
  examTitle = "",
  courseTitle = "",
  groupName = "",
  isDisabled = false,
}) {
  const toast = useToast();
  const [exporting, setExporting] = useState(null);
  const exportGroupLabel = groupName || "كل المجموعات";
  const canExport = examinedStudents.length > 0 || notExaminedStudents.length > 0;
  const exportFileName = examTitle
    ? `تقرير-طلاب-${exportGroupLabel}-${examTitle}`
    : `تقرير-طلاب-${exportGroupLabel}`;

  const handleExport = async (kind) => {
    if (!canExport) {
      toast({
        title: "لا يوجد طلاب للتنزيل",
        description: "اختر مجموعة أو تأكد أن التقرير يحتوي على طلاب.",
        status: "warning",
      });
      return;
    }
    setExporting(kind);
    try {
      const options = {
        examinedStudents,
        notExaminedStudents,
        title: examTitle || "تقرير الامتحان",
        courseTitle,
        groupName: exportGroupLabel,
        filename: exportFileName,
      };
      const ok =
        kind === "excel"
          ? downloadExamReportGroupExcel(options)
          : await downloadExamReportGroupPdf(options);
      if (ok) {
        toast({
          title: kind === "excel" ? "تم تنزيل ملف Excel" : "تم تنزيل ملف PDF",
          description: `${exportGroupLabel} · حلوا ${examinedStudents.length} · لم يحلوا ${notExaminedStudents.length}`,
          status: "success",
        });
      }
    } catch (err) {
      toast({
        title: "تعذر التنزيل",
        description: err?.message || "حدث خطأ أثناء إنشاء الملف",
        status: "error",
      });
    } finally {
      setExporting(null);
    }
  };

  const buttons = [
    { kind: "excel", label: "Excel", icon: FaFileExcel, color: "#16A34A", tip: "اسم الطالب ودرجته، والطلاب الذين لم يحلوا، مع اسم المجموعة" },
    { kind: "pdf", label: "PDF", icon: FaFilePdf, color: "#E5484D", tip: "كشف PDF للطباعة يشمل من حل ومن لم يحل" },
  ];

  return (
    <Flex gap={2} flex={{ base: "1 1 100%", sm: "none" }}>
      {buttons.map((b) => (
        <Tooltip key={b.kind} label={b.tip} hasArrow fontSize="xs" openDelay={300}>
          <ExamButton
            icon={b.icon}
            aria-label={`تصدير تقرير الطلاب ${b.label}`}
            onClick={() => handleExport(b.kind)}
            isLoading={exporting === b.kind}
            isDisabled={!canExport || isDisabled || Boolean(exporting)}
            flex={{ base: 1, sm: "none" }}
            sx={{ "& svg": { color: b.color } }}
          >
            {b.label}
          </ExamButton>
        </Tooltip>
      ))}
    </Flex>
  );
}
