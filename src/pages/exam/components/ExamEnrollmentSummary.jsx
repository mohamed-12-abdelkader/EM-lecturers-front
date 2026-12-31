import { useEffect, useMemo, useState } from "react";
import { Box, Flex, Grid, Icon, Input, SimpleGrid, Text, VStack, useToast } from "@chakra-ui/react";
import { LuCheckCircle2, LuClock, LuUserCheck, LuUserX, LuUsers, LuXCircle } from "react-icons/lu";
import { FaFileExcel } from "react-icons/fa";
import { downloadNotExaminedExcel, notExaminedStatusLabel } from "../utils/exportNotExaminedStudents";
import { ExamButton, useExamSurface } from "./TeacherExamHeader";
import { EmptyState, Panel, PanelHeader, Pill, REPORT_COLORS, SearchField, Segmented, StackedBar, StatTile, cq, useFieldProps, useReportTones } from "./ExamReportUi";

const PASS_PRESETS = [50, 60, 70];
const EXAMINED_COLS = { narrow: "minmax(0,1fr) auto 52px", wide: "36px minmax(0,1fr) 100px 80px 80px" };
const PENDING_COLS = { narrow: "minmax(0,1fr) auto", wide: "36px minmax(0,1fr) 140px" };

function formatPct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0%";
  return `${Math.round(n * 10) / 10}%`;
}

function statusMeta(status) {
  if (status === "in_progress") {
    return { label: notExaminedStatusLabel(status), tone: "unanswered", icon: LuClock };
  }
  return { label: notExaminedStatusLabel(status), tone: "neutral", icon: LuUserX };
}

function formatStartedAt(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
}

function formatRemaining(seconds) {
  if (seconds == null || seconds === "") return null;
  const n = Math.max(0, Number(seconds));
  if (!Number.isFinite(n)) return null;
  if (n <= 0) return "انتهى الوقت";
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `متبقٍ ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function inProgressDetail(student) {
  if (student?.examStatus !== "in_progress") return "";
  const parts = [];
  const started = formatStartedAt(student.startedAt);
  if (started) parts.push(`بدأ ${started}`);
  if (student.answeredCount != null && student.answeredCount !== "") {
    const answered = Number(student.answeredCount) || 0;
    const total = Number(student.questionsCount);
    parts.push(
      Number.isFinite(total) && total > 0
        ? `أجاب ${answered}/${total}`
        : `أجاب ${answered}`,
    );
  }
  const remaining = formatRemaining(student.remainingSeconds);
  if (remaining) parts.push(remaining);
  return parts.join(" · ");
}

function StudentName({ student, meta, metaColor }) {
  const s = useExamSurface();
  return (
    <Box minW={0}>
      <Text fontSize="sm" fontWeight="700" color={s.heading} noOfLines={1}>
        {student.studentName}
      </Text>
      {student.studentEmail ? (
        <Text dir="ltr" style={{ textAlign: "right" }} fontSize="xs" color={s.muted} isTruncated title={student.studentEmail}>
          {student.studentEmail}
        </Text>
      ) : null}
      {meta ? (
        <Text fontSize="xs" color={metaColor || s.muted} mt={0.5}>
          {meta}
        </Text>
      ) : null}
    </Box>
  );
}

function StudentTable({ columns, head, rows, render }) {
  const s = useExamSurface();
  if (!rows.length) return <EmptyState minH="96px">لا يوجد طلاب في هذا التصنيف</EmptyState>;
  const row = {
    display: "grid",
    alignItems: "center",
    columnGap: "12px",
    gridTemplateColumns: columns.narrow,
    "& .wide-only": { display: "none" },
    ...cq(560, { gridTemplateColumns: columns.wide, "& .wide-only": { display: "block" }, "& .narrow-only": { display: "none" } }),
  };
  return (
    <Box borderWidth="1px" borderColor={s.border} borderRadius="xl" maxH="460px" overflowY="auto">
      <Box
        position="sticky"
        top={0}
        zIndex={1}
        px={3.5}
        py={2.5}
        bg={s.subtle}
        fontSize="xs"
        fontWeight="700"
        color={s.muted}
        sx={{ ...row, display: "none", ...cq(560, { display: "grid", gridTemplateColumns: columns.wide }) }}
      >
        {head.map((h) => (
          <span key={h}>{h}</span>
        ))}
      </Box>
      {rows.map((student, index) => (
        <Box key={student.studentId ?? `${student.studentEmail}-${index}`} px={3.5} py={3} borderTopWidth={index ? "1px" : 0} borderColor={s.border} _hover={{ bg: s.subtle }} sx={row}>
          <Text className="wide-only" fontSize="sm" color={s.muted}>
            {index + 1}
          </Text>
          {render(student)}
        </Box>
      ))}
    </Box>
  );
}

export default function ExamEnrollmentSummary({
  summary,
  students = [],
  examinedStudents = [],
  passPercentage,
  onPassPercentageChange,
  isRefreshing = false,
  examTitle = "",
  courseTitle = "",
  groupName: groupNameProp = "",
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [examinedFilter, setExaminedFilter] = useState("all");
  const [examinedQuery, setExaminedQuery] = useState("");
  const [draftPass, setDraftPass] = useState(String(passPercentage ?? 50));
  const toast = useToast();

  useEffect(() => {
    setDraftPass(String(passPercentage ?? 50));
  }, [passPercentage]);

  const s = useExamSurface();
  const tones = useReportTones();
  const field = useFieldProps();

  const enrolledTotal = summary?.enrolledTotal ?? 0;
  const groupName = groupNameProp || summary?.groupName || "";
  const examined = summary?.examined || { count: 0, percentage: 0 };
  const notExamined = summary?.notExamined || { count: 0, percentage: 0 };
  const startedNotSubmitted = summary?.startedNotSubmitted || { count: 0, percentage: 0 };
  const passed = summary?.passed || { count: 0, percentage: 0 };
  const failed = summary?.failed || { count: 0, percentage: 0 };
  const neverStartedCount = Math.max(
    0,
    (notExamined.count || 0) - (startedNotSubmitted.count || 0),
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((student) => {
      if (statusFilter === "in_progress" && student.examStatus !== "in_progress") return false;
      if (statusFilter === "never_started" && student.examStatus === "in_progress") return false;
      if (!q) return true;
      const name = String(student.studentName || "").toLowerCase();
      const email = String(student.studentEmail || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [students, statusFilter, query]);

  const filteredExamined = useMemo(() => {
    const q = examinedQuery.trim().toLowerCase();
    return examinedStudents.filter((student) => {
      if (examinedFilter === "passed" && !student.passed) return false;
      if (examinedFilter === "failed" && student.passed) return false;
      if (!q) return true;
      const name = String(student.studentName || "").toLowerCase();
      const email = String(student.studentEmail || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [examinedStudents, examinedFilter, examinedQuery]);

  const applyPassPercentage = (value) => {
    const n = Math.min(100, Math.max(0, Number(value)));
    if (!Number.isFinite(n)) return;
    setDraftPass(String(n));
    onPassPercentageChange?.(n);
  };

  const handleExportNotExaminedExcel = () => {
    const groupLabel = groupName || "كل المجموعات";
    const exported = downloadNotExaminedExcel(students, {
      title: examTitle || "الطلاب الذين لم يسلّموا",
      courseTitle,
      groupName: groupLabel,
      filename: examTitle
        ? `لم-يسلموا-${groupLabel}-${examTitle}`
        : `لم-يسلموا-${groupLabel}`,
    });
    if (exported) {
      toast({
        title: "تم تنزيل ملف Excel",
        description: `${groupLabel} · ${students.length} طالب لم يسلّموا`,
        status: "success",
      });
      return;
    }
    toast({
      title: "لا يوجد طلاب للتنزيل",
      description: "لا توجد أسماء في قائمة من لم يسلّموا.",
      status: "warning",
    });
  };

  const results = [
    { key: "passed", label: "ناجحون", tone: "correct", icon: LuCheckCircle2, data: passed },
    { key: "failed", label: "راسبون", tone: "wrong", icon: LuXCircle, data: failed },
  ];

  return (
    <VStack spacing={{ base: 4, md: 5 }} align="stretch">
      <Panel p={{ base: 4, md: 5 }}>
        <PanelHeader
          title="حضور الامتحان ونتائجه"
          subtitle={`${groupName ? `${enrolledTotal} طالب في مجموعة ${groupName}` : `${enrolledTotal} طالب مشترك`} · النجاح من ${passPercentage}%`}
        >
          <Flex align="center" wrap="wrap" gap={2}>
            <Text fontSize="xs" color={s.muted} fontWeight="700">
              حد النجاح
            </Text>
            <Segmented
              label="حد النجاح"
              value={Number(passPercentage)}
              onChange={applyPassPercentage}
              isDisabled={isRefreshing}
              options={PASS_PRESETS.map((p) => ({ value: p, label: `${p}%` }))}
            />
            <Flex gap={2}>
              <Input
                {...field}
                w="72px"
                dir="ltr"
                textAlign="center"
                type="number"
                min={0}
                max={100}
                aria-label="حد نجاح مخصص"
                value={draftPass}
                onChange={(e) => setDraftPass(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyPassPercentage(draftPass);
                }}
              />
              <ExamButton onClick={() => applyPassPercentage(draftPass)} isLoading={isRefreshing}>
                تطبيق
              </ExamButton>
            </Flex>
          </Flex>
        </PanelHeader>

        <Grid gap={{ base: 2.5, md: 3 }} mb={4} sx={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))", ...cq(760, { gridTemplateColumns: "repeat(4, minmax(0,1fr))" }) }}>
          <StatTile
            inset
            label={groupName ? "طلاب المجموعة" : "المشتركون"}
            value={enrolledTotal}
            hint={groupName ? `مجموعة ${groupName}` : "الإجمالي الذي تُحسب منه النسب"}
            tone="neutral"
            icon={LuUsers}
          />
          <StatTile inset label="سلّموا الامتحان" value={examined.count} hint={`${formatPct(examined.percentage)} من المشتركين`} icon={LuUserCheck} progress={examined.percentage || 0} />
          <StatTile inset label="لم يسلّموا" value={notExamined.count} hint={`${formatPct(notExamined.percentage)} من المشتركين · لم يبدأ ${neverStartedCount}`} tone="neutral" icon={LuUserX} progress={notExamined.percentage || 0} />
          <StatTile inset label="بدأ ولم يسلّم" value={startedNotSubmitted.count || 0} hint={`${formatPct(startedNotSubmitted.percentage)} من المشتركين`} tone="unanswered" icon={LuClock} progress={startedNotSubmitted.percentage || 0} />
        </Grid>

        <Box borderWidth="1px" borderColor={s.border} borderRadius="xl" p={{ base: 3.5, md: 4 }}>
          <Text fontSize="sm" fontWeight="700" color={s.heading} mb={3}>
            نتيجة الذين سلّموا ({examined.count || 0})
          </Text>
          <StackedBar h="10px" segments={results.map((r) => ({ key: r.key, value: r.data.count || 0, color: REPORT_COLORS[r.tone] }))} />
          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} mt={4}>
            {results.map((r) => (
              <Flex key={r.key} align="center" gap={3} p={3} borderRadius="xl" bg={tones[r.tone].bg}>
                <Icon as={r.icon} boxSize={5} color={tones[r.tone].fg} flexShrink={0} />
                <Box flex={1} minW={0}>
                  <Text fontSize="sm" fontWeight="700" color={tones[r.tone].fg}>
                    {r.label}
                  </Text>
                  <Text fontSize="xs" color={s.muted} lineHeight="1.7">
                    {formatPct(r.data.percentageOfExamined ?? 0)} من الذين سلّموا · {formatPct(r.data.percentage)} من المشتركين
                  </Text>
                </Box>
                <Text fontSize="2xl" fontWeight="800" color={s.heading}>
                  {r.data.count || 0}
                </Text>
              </Flex>
            ))}
          </SimpleGrid>
        </Box>
      </Panel>

      <Panel p={{ base: 4, md: 5 }}>
        <PanelHeader title="الطلاب الذين سلّموا" subtitle={`${examinedStudents.length} طالب · الدرجة ونسبة النجاح حسب حد ${passPercentage}%`} />
        <Flex wrap="wrap" gap={2} mb={3} justify="space-between">
          <Box maxW="full" minW={0}>
            <Segmented
              label="تصفية حسب النتيجة"
              value={examinedFilter}
              onChange={setExaminedFilter}
              options={[
                { value: "all", label: "الكل", count: examinedStudents.length },
                { value: "passed", label: "ناجحون", count: passed.count || 0, dot: REPORT_COLORS.correct },
                { value: "failed", label: "راسبون", count: failed.count || 0, dot: REPORT_COLORS.wrong },
              ]}
            />
          </Box>
          <SearchField value={examinedQuery} onChange={setExaminedQuery} placeholder="بحث بالاسم أو الإيميل" flex={{ base: "1 1 100%", md: "0 1 260px" }} />
        </Flex>
        <StudentTable
          columns={EXAMINED_COLS}
          head={["#", "اسم الطالب", "الدرجة", "النسبة", "النتيجة"]}
          rows={filteredExamined}
          render={(student) => (
            <>
              <StudentName student={student} meta={formatStartedAt(student.submittedAt) ? `سُلِّم ${formatStartedAt(student.submittedAt)}` : ""} />
              <Text className="wide-only" fontSize="sm" fontWeight="700" color={s.text} dir="ltr" textAlign="right">
                {student.obtainedGrade}/{student.totalGrade}
              </Text>
              <Box textAlign={{ base: "end", md: "start" }}>
                <Text fontSize="sm" fontWeight="800" color={s.heading}>
                  {formatPct(student.percentage)}
                </Text>
                <Text className="narrow-only" fontSize="xs" color={s.muted} dir="ltr">
                  {student.obtainedGrade}/{student.totalGrade}
                </Text>
              </Box>
              <Box>
                <Pill tone={student.passed ? "correct" : "wrong"}>{student.passed ? "ناجح" : "راسب"}</Pill>
              </Box>
            </>
          )}
        />
      </Panel>

      <Panel p={{ base: 4, md: 5 }}>
        <PanelHeader title="الطلاب الذين لم يسلّموا" subtitle={`${students.length} طالب${groupName ? ` في مجموعة ${groupName}` : ""}`}>
          <ExamButton icon={FaFileExcel} onClick={handleExportNotExaminedExcel} isDisabled={isRefreshing || students.length === 0} sx={{ "& svg": { color: "#16A34A" } }}>
            تنزيل Excel
          </ExamButton>
        </PanelHeader>
        <Flex wrap="wrap" gap={2} mb={3} justify="space-between">
          <Box maxW="full" minW={0}>
            <Segmented
              label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "الكل", count: students.length },
                { value: "never_started", label: "لم يبدأ", count: neverStartedCount },
                { value: "in_progress", label: "بدأ ولم يسلّم", count: startedNotSubmitted.count || 0, dot: REPORT_COLORS.unanswered },
              ]}
            />
          </Box>
          <SearchField value={query} onChange={setQuery} placeholder="بحث بالاسم أو الإيميل" flex={{ base: "1 1 100%", md: "0 1 260px" }} />
        </Flex>
        <StudentTable
          columns={PENDING_COLS}
          head={["#", "اسم الطالب", "الحالة"]}
          rows={filteredStudents}
          render={(student) => {
            const meta = statusMeta(student.examStatus);
            return (
              <>
                <StudentName student={student} meta={inProgressDetail(student)} metaColor={tones.unanswered.fg} />
                <Box>
                  <Pill tone={meta.tone} icon={meta.icon}>
                    {meta.label}
                  </Pill>
                </Box>
              </>
            );
          }}
        />
      </Panel>
    </VStack>
  );
}
