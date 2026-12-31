import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Container,
  Flex,
  Grid,
  Heading,
  Icon,
  Image,
  Modal,
  ModalBody,
  ModalContent,
  ModalOverlay,
  Select,
  Spinner,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  LuAlertCircle,
  LuArrowRight,
  LuBarChart3,
  LuBookOpen,
  LuHistory,
  LuListChecks,
  LuRotateCw,
  LuTarget,
  LuUserPlus,
  LuUsers,
  LuXCircle,
} from "react-icons/lu";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import BrandLoadingScreen from "../../components/loading/BrandLoadingScreen";
import UserType from "../../Hooks/auth/userType";
import { useTeacherCourseGroups } from "../../Hooks/course/useCourseGroups";
import {
  fetchCourseLevelExamReport,
  fetchLectureExamReport,
} from "../../api/courseAssignmentReportsApi";
import { fetchExamAttemptReport } from "../../api/courseExamsApi";
import { fetchPublicExamReport } from "../../api/publicExamsApi";
import { readAuthToken } from "../../utils/authStorage";
import {
  normalizeAttemptReport,
} from "../../utils/examAttemptResultUtils";
import ExamAttemptResultScreen from "./components/ExamAttemptResultScreen";
import {
  normalizeReportPayload,
  normalizeStudyGroups,
  resolveExamReportRoute,
  buildExamManagePath,
} from "./utils/examReportUtils";
import { EXAM_ACCENT, ExamButton, useExamSurface } from "./components/TeacherExamHeader";
import { AnswerDistribution, ProblemQuestions, QuestionDetails, QuestionPerformance } from "./components/ExamReportAnalytics";
import { EmptyState, Panel, Pill, REPORT_COLORS, StatTile, cq, questionStats, useFieldProps } from "./components/ExamReportUi";
import ExamEnrollmentSummary from "./components/ExamEnrollmentSummary";
import ExamReportGroupExportButtons from "./components/ExamReportGroupExportButtons";
import LateAccessGrantModal from "./components/LateAccessGrantModal";

const REPORT_FONT = "'Cairo', 'Segoe UI', Tahoma, sans-serif";

function courseExamsPath(courseId) {
  if (courseId == null || courseId === "") return null;
  return `/CourseDetailsPage/${courseId}?section=exams`;
}

export default function ExamReportPage() {
  const { id, examId: examIdParam } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const examId = id || examIdParam;
  const { kind } = resolveExamReportRoute(location.pathname);
  const examBasePath = buildExamManagePath(examId, {
    from: kind === "public" ? "public" : kind === "course-level" ? "course-level" : "lecture",
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const [, isAdmin, isTeacher, student] = UserType();
  const isStaff = Boolean(isAdmin || isTeacher);
  const { data: teacherGroupsRaw = [] } = useTeacherCourseGroups(undefined, {
    enabled: isStaff,
  });

  const [report, setReport] = useState(null);
  const [studentResult, setStudentResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [imageZoomSrc, setImageZoomSrc] = useState(null);
  const [tab, setTab] = useState("overview");
  const [focusedQuestion, setFocusedQuestion] = useState(null);
  const [passPercentage, setPassPercentage] = useState(50);
  const [groupId, setGroupId] = useState(() => {
    const fromUrl = Number(searchParams.get("groupId") || searchParams.get("group_id"));
    return Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : null;
  });
  const reportRef = useRef(null);

  const pageBg = useColorModeValue("#EEF3F9", "gray.950");
  const s = useExamSurface();
  const field = useFieldProps();

  const fetchReport = useCallback(async () => {
    if (!examId) return;
    const isRefresh = Boolean(reportRef.current);
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const token = readAuthToken();
      const raw =
        kind === "public"
          ? await fetchPublicExamReport(examId, { passPercentage }, token)
          : kind === "course-level"
            ? await fetchCourseLevelExamReport(examId, { passPercentage, groupId })
            : await fetchLectureExamReport(examId, { passPercentage, groupId });
      const normalized = normalizeReportPayload(raw);
      reportRef.current = normalized;
      setReport(normalized);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.msg ||
          "حدث خطأ أثناء تحميل التقرير",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [examId, kind, passPercentage, groupId]);

  const fetchStudentAttemptReport = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    setError(null);
    try {
      const token = readAuthToken() || localStorage.getItem("token");
      const raw = await fetchExamAttemptReport(examId, token);
      const normalized = normalizeAttemptReport(raw);
      if (!normalized) {
        throw new Error("لا توجد محاولة مكتملة لهذا الامتحان");
      }
      setStudentResult(normalized);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.msg ||
          err.message ||
          "حدث خطأ أثناء تحميل التقرير",
      );
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (isStaff) {
      fetchReport();
      return;
    }
    if (student) {
      fetchStudentAttemptReport();
      return;
    }
    setLoading(false);
  }, [fetchReport, fetchStudentAttemptReport, isStaff, student]);

  const reportExam = report?.exam || {};
  const overall = report?.overallStatistics || {};
  const enrollmentSummary = report?.enrollmentSummary;
  const notExaminedStudents = report?.notExaminedStudents || [];
  const examinedStudents = report?.examinedStudents || [];
  const [lateAccessOpen, setLateAccessOpen] = useState(false);
  const canGrantLateAccess =
    isStaff && (kind === "course-level" || kind === "public");
  const groupFilter = report?.groupFilter;
  const studyGroups = useMemo(() => {
    const merged = new Map();
    const addGroups = (list) => {
      normalizeStudyGroups(list).forEach((group) => {
        merged.set(String(group.id), group);
      });
    };
    addGroups(report?.availableStudyGroups);
    addGroups(teacherGroupsRaw);
    if (groupFilter?.groupId) {
      addGroups([
        { id: groupFilter.groupId, name: groupFilter.groupName || "مجموعة" },
      ]);
    }
    if (enrollmentSummary?.groupId) {
      addGroups([
        {
          id: enrollmentSummary.groupId,
          name: enrollmentSummary.groupName || "مجموعة",
        },
      ]);
    }
    return Array.from(merged.values());
  }, [
    report?.availableStudyGroups,
    teacherGroupsRaw,
    groupFilter,
    enrollmentSummary?.groupId,
    enrollmentSummary?.groupName,
  ]);
  const selectedGroupId =
    groupId === null || groupId === "" ? "" : String(groupId);
  const selectedGroupName = useMemo(() => {
    if (enrollmentSummary?.groupName) return enrollmentSummary.groupName;
    if (groupFilter?.groupName) return groupFilter.groupName;
    if (!selectedGroupId) return "";
    return studyGroups.find((group) => String(group.id) === selectedGroupId)?.name || "";
  }, [
    enrollmentSummary?.groupName,
    groupFilter?.groupName,
    selectedGroupId,
    studyGroups,
  ]);

  const applyGroupFilter = useCallback(
    (value) => {
      const next = new URLSearchParams(searchParams);
      if (!value) {
        setGroupId("");
        next.delete("groupId");
        next.delete("group_id");
      } else {
        const id = Number(value);
        setGroupId(id);
        next.set("groupId", String(id));
        next.delete("group_id");
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  const sourceQuestions = useMemo(
    () =>
      Array.isArray(report?.questions) && report.questions.length
        ? report.questions
        : Array.isArray(report?.sortedQuestions)
          ? report.sortedQuestions
          : [],
    [report],
  );

  const numberedQuestions = useMemo(
    () =>
      sourceQuestions.map((question, index) => ({
        ...question,
        displayNumber: index + 1,
        stats: questionStats(question),
      })),
    [sourceQuestions],
  );

  const problematic = useMemo(
    () =>
      Array.isArray(report?.mostProblematicQuestions)
        ? report.mostProblematicQuestions
        : [],
    [report],
  );

  const accuracy =
    (overall.totalCorrect ?? 0) + (overall.totalWrong ?? 0) > 0
      ? Math.round(
          ((overall.totalCorrect ?? 0) /
            ((overall.totalCorrect ?? 0) + (overall.totalWrong ?? 0))) *
            100,
        )
      : 0;

  const goToCourseExams = () => {
    if (kind === "public" || location.state?.fromPublic) {
      navigate(isStaff ? "/teacher-public-exams" : "/student-public-exams");
      return;
    }
    const courseId =
      location.state?.courseId ||
      studentResult?.courseId ||
      report?.exam?.courseId ||
      report?.exam?.course_id ||
      null;
    const path = courseExamsPath(courseId);
    if (path) navigate(path);
    else navigate(-1);
  };

  if (!isStaff) {
    if (!student) {
      return <Navigate to="/login" replace />;
    }
    if (loading) {
      return <BrandLoadingScreen />;
    }
    if (error) {
      return (
        <Box minH="100vh" bg={pageBg} pt={{ base: "4.75rem", md: "5.25rem" }} pb={12} dir="rtl">
          <Container maxW="3xl">
            <VStack spacing={4} py={16} textAlign="center">
              <Text color="red.500" fontWeight="semibold">
                {error}
              </Text>
              <Button colorScheme="blue" onClick={goToCourseExams}>
                العودة لصفحة الكورس
              </Button>
            </VStack>
          </Container>
        </Box>
      );
    }
    return (
      <>
        <ExamAttemptResultScreen
          result={studentResult}
          examTitle={studentResult?.examTitle}
          pageBg={pageBg}
          onBack={goToCourseExams}
          onZoomImage={setImageZoomSrc}
        />
        <Modal
          isOpen={Boolean(imageZoomSrc)}
          onClose={() => setImageZoomSrc(null)}
          size="4xl"
          isCentered
        >
          <ModalOverlay bg="blackAlpha.800" />
          <ModalContent bg="transparent" boxShadow="none">
            <ModalBody p={4} display="flex" justifyContent="center">
              {imageZoomSrc && (
                <Image
                  src={imageZoomSrc}
                  alt="صورة السؤال"
                  maxH="85vh"
                  objectFit="contain"
                  borderRadius="lg"
                  cursor="pointer"
                  onClick={() => setImageZoomSrc(null)}
                />
              )}
            </ModalBody>
          </ModalContent>
        </Modal>
      </>
    );
  }

  if (loading) {
    return <BrandLoadingScreen />;
  }

  if (error) {
    return (
      <Flex minH="60vh" align="center" justify="center" dir="rtl" fontFamily={REPORT_FONT}>
        <Panel p={8} maxW="md" w="full" textAlign="center">
          <Icon as={LuAlertCircle} boxSize={8} color={REPORT_COLORS.wrong} mb={3} />
          <Text color={s.heading} fontWeight="700" mb={5}>
            {error}
          </Text>
          <Flex gap={2} justify="center" wrap="wrap">
            <ExamButton tone="primary" icon={LuRotateCw} onClick={fetchReport}>
              إعادة المحاولة
            </ExamButton>
            <ExamButton as={Link} to={examBasePath}>
              العودة للامتحان
            </ExamButton>
          </Flex>
        </Panel>
      </Flex>
    );
  }

  const hasEnrollment = Boolean(enrollmentSummary || examinedStudents.length || notExaminedStudents.length);
  const tabs = [
    { value: "overview", label: "نظرة عامة", icon: LuBarChart3 },
    ...(numberedQuestions.length ? [{ value: "questions", label: "تفاصيل الأسئلة", icon: LuListChecks, count: numberedQuestions.length }] : []),
    ...(hasEnrollment && numberedQuestions.length ? [{ value: "students", label: "الطلاب", icon: LuUsers }] : []),
  ];
  const activeTab = tabs.some((t) => t.value === tab) ? tab : "overview";
  const openTab = (next, focus = null) => {
    setTab(next);
    setFocusedQuestion(focus);
    if (focus != null) {
      requestAnimationFrame(() => document.getElementById("report-content")?.scrollIntoView({ block: "start" }));
    }
  };
  const enrolledTotal = overall.enrolledTotal ?? enrollmentSummary?.enrolledTotal;
  const reportKind =
    kind === "course-level" ? "تقرير الامتحان الشامل" : kind === "public" ? "تقرير الامتحان العام" : "تقرير الواجب / امتحان المحاضرة";
  const meta = [
    reportExam.courseTitle && { icon: LuBookOpen, text: reportExam.courseTitle },
    reportExam.lectureTitle && { icon: LuBookOpen, text: reportExam.lectureTitle },
    { icon: LuListChecks, text: `${reportExam.questionsCount ?? overall.totalQuestions ?? 0} سؤال` },
    enrollmentSummary?.enrolledTotal != null && { icon: LuUsers, text: `${enrollmentSummary.enrolledTotal} مشترك` },
    { icon: LuHistory, text: "آخر محاولة لكل طالب" },
  ].filter(Boolean);

  const enrollment = hasEnrollment ? (
    <ExamEnrollmentSummary
      summary={enrollmentSummary}
      students={notExaminedStudents}
      examinedStudents={examinedStudents}
      passPercentage={passPercentage}
      onPassPercentageChange={setPassPercentage}
      isRefreshing={refreshing}
      examTitle={reportExam.title || ""}
      courseTitle={reportExam.courseTitle || ""}
      groupName={selectedGroupName}
    />
  ) : null;

  return (
    <Box dir="rtl" fontFamily={REPORT_FONT} pt={{ base: 1, md: 2 }} pb={{ base: 8, md: 12 }}>
      <Box maxW="1240px" mx="auto" sx={{ containerType: "inline-size", containerName: "report" }}>
        <Panel as="header" mb={{ base: 4, md: 5 }}>
          <Box px={{ base: 4, md: 6 }} pt={{ base: 3, md: 4 }} pb={{ base: 4, md: 5 }}>
            <Flex as={Link} to={examBasePath} display="inline-flex" align="center" gap={1.5} mb={3} fontSize="xs" fontWeight="700" color={s.muted} _hover={{ color: s.accent }}>
              <Icon as={LuArrowRight} boxSize={4} />
              العودة للامتحان
            </Flex>
            <Flex wrap="wrap" align="flex-end" justify="space-between" gap={4}>
              <Box minW={0} flex="1 1 320px">
                <Flex align="center" wrap="wrap" gap={2} mb={1}>
                  <Text fontSize="xs" fontWeight="700" color={s.accent}>
                    {reportKind}
                  </Text>
                  {reportExam.scope ? <Pill>{reportExam.scope === "lecture" ? "محاضرة" : "واجب كورس"}</Pill> : null}
                  {reportExam.type ? <Pill>{reportExam.type === "exam" ? "امتحان" : "واجب"}</Pill> : null}
                </Flex>
                <Heading as="h1" fontFamily="inherit" fontSize={{ base: "xl", md: "2xl" }} fontWeight="800" color={s.heading} lineHeight="1.45" overflowWrap="anywhere">
                  {reportExam.title || "امتحان"}
                </Heading>
                <Flex mt={2} wrap="wrap" columnGap={5} rowGap={1.5} fontSize="sm" color={s.muted} fontWeight="500">
                  {meta.map((m, i) => (
                    <Flex key={i} align="center" gap={1.5} minW={0}>
                      <Icon as={m.icon} boxSize={4} flexShrink={0} />
                      <Text as="span">{m.text}</Text>
                    </Flex>
                  ))}
                </Flex>
              </Box>
              {canGrantLateAccess ? (
                <ExamButton tone="primary" icon={LuUserPlus} onClick={() => setLateAccessOpen(true)} w={{ base: "full", sm: "auto" }}>
                  منح محاولة إضافية
                </ExamButton>
              ) : null}
            </Flex>

            <Flex mt={4} pt={4} borderTopWidth="1px" borderColor={s.border} wrap="wrap" align="center" justify="space-between" gap={3}>
              <Flex align="center" gap={3} flex="1 1 280px" minW={0}>
                <Text as="label" htmlFor="report-group" fontSize="sm" fontWeight="700" color={s.text} whiteSpace="nowrap">
                  المجموعة
                </Text>
                <Box flex="1 1 auto" maxW={{ md: "280px" }} minW={0}>
                  <Select {...field} id="report-group" value={selectedGroupId} onChange={(e) => applyGroupFilter(e.target.value)} isDisabled={refreshing}>
                    <option value="">كل المجموعات</option>
                    {studyGroups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </Select>
                </Box>
                {refreshing ? <Spinner size="sm" color={EXAM_ACCENT} label="جارٍ تحديث التقرير" /> : null}
              </Flex>
              <ExamReportGroupExportButtons
                examinedStudents={examinedStudents}
                notExaminedStudents={notExaminedStudents}
                examTitle={reportExam.title || ""}
                courseTitle={reportExam.courseTitle || ""}
                groupName={selectedGroupName}
                isDisabled={refreshing}
              />
            </Flex>
          </Box>

          {tabs.length > 1 ? (
            <Flex as="nav" aria-label="أقسام التقرير" borderTopWidth="1px" borderColor={s.border} px={{ base: 1, md: 6 }} gap={{ base: 0, md: 7 }}>
              {tabs.map((t) => {
                const active = t.value === activeTab;
                return (
                  <Flex
                    key={t.value}
                    as="button"
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => openTab(t.value)}
                    align="center"
                    justify="center"
                    gap={2}
                    h="50px"
                    px={{ base: 2, md: 1 }}
                    flex={{ base: 1, md: "none" }}
                    position="relative"
                    whiteSpace="nowrap"
                    fontSize={{ base: "13px", md: "sm" }}
                    fontWeight={active ? "700" : "600"}
                    color={active ? s.accent : s.muted}
                    _hover={{ color: active ? s.accent : s.heading }}
                    _after={active ? { content: '""', position: "absolute", insetInline: 0, bottom: "-1px", h: "2px", bg: EXAM_ACCENT } : undefined}
                  >
                    <Icon as={t.icon} boxSize={4} display={{ base: "none", sm: "block" }} />
                    {t.label}
                    {t.count != null ? (
                      <Box as="span" display={{ base: "none", sm: "inline-block" }} px={1.5} borderRadius="md" fontSize="xs" lineHeight="20px" bg={active ? s.accentSoft : s.hover}>
                        {t.count}
                      </Box>
                    ) : null}
                  </Flex>
                );
              })}
            </Flex>
          ) : null}
        </Panel>

        <VStack
          id="report-content"
          scrollMarginTop="100px"
          spacing={{ base: 4, md: 5 }}
          align="stretch"
          opacity={refreshing ? 0.6 : 1}
          transition="opacity 0.2s ease"
          aria-busy={refreshing}
        >
          {activeTab === "questions" ? (
            <QuestionDetails questions={numberedQuestions} focused={focusedQuestion} onClearFocus={() => setFocusedQuestion(null)} onZoom={setImageZoomSrc} />
          ) : activeTab === "students" ? (
            enrollment
          ) : numberedQuestions.length === 0 ? (
            <>
              <Panel p={4}>
                <EmptyState minH="160px">
                  {enrollmentSummary
                    ? "لا توجد تفاصيل أسئلة بعد — لم يُسلِّم أي طالب المحاولة."
                    : "لا توجد بيانات في التقرير بعد — لم يُسلِّم أي طالب المحاولة."}
                </EmptyState>
              </Panel>
              {enrollment}
            </>
          ) : (
            <>
              <Grid gap={{ base: 2.5, md: 4 }} sx={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))", ...cq(720, { gridTemplateColumns: "repeat(4, minmax(0,1fr))" }) }}>
                <StatTile label="عدد الطلاب" value={overall.totalStudents ?? 0} hint={enrolledTotal != null ? `من ${enrolledTotal} مشترك` : undefined} icon={LuUsers} />
                <StatTile label="عدد الأسئلة" value={overall.totalQuestions ?? numberedQuestions.length} hint={`${numberedQuestions.filter((q) => q.stats.difficulty.key === "hard").length} سؤال صعب`} icon={LuListChecks} />
                <StatTile label="نسبة الصحة" value={`${accuracy}%`} hint={`${overall.totalCorrect ?? 0} إجابة صحيحة`} tone="correct" icon={LuTarget} progress={accuracy} />
                <StatTile
                  label="أخطاء ومتروكة"
                  value={overall.totalWrong ?? 0}
                  hint={overall.totalUnanswered ? `منها ${overall.totalUnanswered} بدون إجابة` : "يشمل الأسئلة المتروكة"}
                  tone="wrong"
                  icon={LuXCircle}
                />
              </Grid>
              <Grid
                gap={{ base: 4, md: 5 }}
                alignItems="start"
                sx={{
                  gridTemplateColumns: "minmax(0,1fr)",
                  ...cq(940, {
                    gridTemplateColumns: "300px minmax(0,1fr)",
                    gridTemplateRows: "auto 1fr",
                    "& > :nth-of-type(2)": { gridColumn: 2, gridRow: "1 / span 2" },
                    "& > :nth-of-type(3)": { gridColumn: 1, gridRow: 2 },
                  }),
                }}
              >
                <AnswerDistribution questions={numberedQuestions} overall={overall} />
                <QuestionPerformance questions={numberedQuestions} onOpen={(n) => openTab("questions", n)} />
                {problematic.length > 0 ? (
                  <ProblemQuestions items={problematic} questions={numberedQuestions} onOpen={(n) => openTab("questions", n)} />
                ) : null}
              </Grid>
            </>
          )}
        </VStack>
      </Box>

      <LateAccessGrantModal
        isOpen={lateAccessOpen}
        onClose={() => setLateAccessOpen(false)}
        examId={examId}
        examTitle={reportExam.title}
        scope={kind === "public" ? "public" : "course"}
        students={[...examinedStudents, ...notExaminedStudents]}
      />

      <Modal
        isOpen={Boolean(imageZoomSrc)}
        onClose={() => setImageZoomSrc(null)}
        size="4xl"
        isCentered
      >
        <ModalOverlay bg="blackAlpha.800" />
        <ModalContent bg="transparent" boxShadow="none">
          <ModalBody p={4} display="flex" justifyContent="center">
            {imageZoomSrc && (
              <Image
                src={imageZoomSrc}
                alt="صورة السؤال"
                maxH="85vh"
                objectFit="contain"
                borderRadius="lg"
                cursor="pointer"
                onClick={() => setImageZoomSrc(null)}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}
