import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  Box,
  VStack,
  Heading,
  Text,
  Spinner,
  Center,
  RadioGroup,
  Radio,
  Stack,
  Alert,
  AlertIcon,
  Badge,
  IconButton,
  HStack,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  Input,
  Divider,
  Checkbox,
  CheckboxGroup,
  Image,
  FormControl,
  FormLabel,
  Icon,
  useColorModeValue,
  Container,
  Flex,
  Textarea,
  SimpleGrid,
} from "@chakra-ui/react";
// استبدال أيقونات chakra-ui بأيقونات react-icons
import {
  AiFillEdit,
  AiFillDelete,
  AiFillCheckCircle,
  AiOutlineCheckCircle,
  AiOutlineCloseCircle,
  AiFillStar,
  AiFillPicture,
} from "react-icons/ai";
import { FaBookOpen } from "react-icons/fa";
import AiQuestionExtractionModal from "./components/AiQuestionExtractionModal";
import ExamReadyScreen from "./components/ExamReadyScreen";
import StudentExamBackBar from "./components/StudentExamBackBar";
import ExamStudentSessionHeader from "./components/ExamStudentSessionHeader";
import ExamTakingActionBar from "./components/ExamTakingActionBar";
import ExamResultPanel from "./components/ExamResultPanel";
import TeacherExamShell, {
  TeacherExamEmptyState,
} from "./components/TeacherExamShell";
import {
  TeacherQuestionCard,
  StudentQuestionPanel,
} from "./components/ExamQuestionDisplay";
import ExamSubmissionsView from "./components/ExamSubmissionsView";
import TeacherExamTour from "../../components/onboarding/TeacherExamTour";
import EssayQuestionModal from "../../components/exam/EssayQuestionModal";
import {
  TOUR_CLOSE_AI,
  TOUR_CLOSE_ALL,
  TOUR_CLOSE_BULK,
  TOUR_CLOSE_DELETE,
  TOUR_CLOSE_EDIT,
  TOUR_CLOSE_IMAGES,
  TOUR_CLOSE_PASSAGE,
  TOUR_CLOSE_Q_IMAGE,
  TOUR_OPEN_AI,
  TOUR_OPEN_BULK,
  TOUR_OPEN_DELETE,
  TOUR_OPEN_EDIT,
  TOUR_OPEN_IMAGES,
  TOUR_OPEN_PASSAGE,
  TOUR_OPEN_Q_IMAGE,
} from "../../utils/teacherExamTour";
import baseUrl from "../../api/baseUrl";
import BrandLoadingScreen from "../../components/loading/BrandLoadingScreen";
import { useParams, useNavigate } from "react-router-dom";
import UserType from "../../Hooks/auth/userType";
import { useTeacherCourseGroups } from "../../Hooks/course/useCourseGroups";
import { fetchExamGrades } from "../../api/courseAssignmentReportsApi";
import { normalizeStudyGroups } from "./utils/examReportUtils";
import {
  extractExamAttemptId,
  isLectureExamFinishedPayload,
  normalizeSingleExamQuestion,
  remainingFromEndsAt,
  resolveLectureExamServerTimer,
  savedLectureExamAnswersToMap,
  toPositiveAttemptId,
} from "../../utils/examFlowUtils";
import {
  clearExamProgress,
  clearPersistedAttemptId,
  mergeTimerWithLocalProgress,
  persistAttemptId,
  readExamProgress,
  resolveResumeQuestionIndex,
  writeExamProgress,
} from "../../utils/examAttemptProgress";
import { normalizeExamAttemptResult } from "../../utils/examAttemptResultUtils";
import ExamAttemptResultScreen from "./components/ExamAttemptResultScreen";
import {
  fetchExamAttemptReport,
  patchLectureExamQuestionCorrectAnswers,
  normalizeCorrectAnswerLetters,
  toggleCorrectAnswerLetter,
} from "../../api/courseExamsApi";
import useExamTakingProtection, {
  clearExamTakingFlag,
} from "../../Hooks/exam/useExamTakingProtection";
import {
  exportExamQuestionsAsPdf,
  exportExamQuestionsAsWord,
} from "./utils/exportExamQuestionsDocument";

function countLectureAnswered(questions, answers) {
  return (questions || []).filter((q) => {
    const id = q?.type === "passage_sub" ? q.sub_question?.id : q?.id;
    const ans = answers?.[id];
    if (ans && typeof ans === "object") {
      return Boolean(String(ans.text || "").trim() || (ans.images || []).length);
    }
    return ans != null && ans !== "";
  }).length;
}

const ComprehensiveExam = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userData, isAdmin, isTeacher, student] = UserType();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editModal, setEditModal] = useState({ open: false, question: null });
  const [editForm, setEditForm] = useState({
    text: "",
    choices: [],
    image: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ open: false, qid: null });
  const toast = useToast();
  const [studentAnswers, setStudentAnswers] = useState({}); // { [questionId]: choiceId }
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);

  useEffect(() => {
    if (!submitResult?.essayNotice || !id) return undefined;
    let stopped = false;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      if (tries > 6) {
        clearInterval(timer);
        return;
      }
      try {
        const token = localStorage.getItem("token");
        const report = await fetchExamAttemptReport(id, token);
        if (stopped || !report) return;
        const attempt = report.attempt || {};
        const essayQuestions = report.essayQuestions || [];
        setSubmitResult((prev) =>
          prev && {
            ...prev,
            totalGrade: attempt.totalGrade ?? prev.totalGrade,
            maxGrade: attempt.maxGrade ?? prev.maxGrade,
            essayQuestions,
            essayNotice: report.essayNotice || null,
          },
        );
        if (!essayQuestions.some((item) => item.pending)) clearInterval(timer);
      } catch {
        /* تبقى النتيجة الحالية حتى تنتهي المراجعة */
      }
    }, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, submitResult?.essayNotice]);

  // State لعرض درجات الطلاب
  const [showGrades, setShowGrades] = useState(false);
  const [gradesData, setGradesData] = useState(null);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesError, setGradesError] = useState(null);
  const [gradesGroupId, setGradesGroupId] = useState("");
  // State للتنقل بين الأسئلة
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // State لعرض/إخفاء الباجنيشن
  const [showPagination, setShowPagination] = useState(false);
  // States للامتحان الجديد
  const [examData, setExamData] = useState(null);
  const [examStatus, setExamStatus] = useState(null); // hidden, not_open_yet, closed, already_submitted, ready
  const [currentAttempt, setCurrentAttempt] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [examEndsAt, setExamEndsAt] = useState(null);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [startingAttempt, setStartingAttempt] = useState(false);
  const [questionsLoadError, setQuestionsLoadError] = useState(null);
  const [questionsReloading, setQuestionsReloading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [blockedAttemptResult, setBlockedAttemptResult] = useState(null);
  // State لإضافة الأسئلة كصور
  const [addImageModal, setAddImageModal] = useState({ open: false });
  const [essayModalOpen, setEssayModalOpen] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  // State لإضافة صورة لسؤال محدد
  const [addQuestionImageModal, setAddQuestionImageModal] = useState({
    open: false,
    questionId: null,
  });
  const [selectedQuestionImage, setSelectedQuestionImage] = useState(null);
  const [questionImagePreview, setQuestionImagePreview] = useState("");
  const [uploadingQuestionImage, setUploadingQuestionImage] = useState(false);
  // State لإضافة مجموعة أسئلة كنص (Bulk) — امتحان المحاضرة
  const [bulkTextModalOpen, setBulkTextModalOpen] = useState(false);
  const [bulkTextInput, setBulkTextInput] = useState("");
  const [bulkCorrectAnswers, setBulkCorrectAnswers] = useState("");
  const [bulkTextLoading, setBulkTextLoading] = useState(false);
  // State لإضافة أسئلة من قطعة
  const [passageModalOpen, setPassageModalOpen] = useState(false);
  const [passageForm, setPassageForm] = useState({
    title: "",
    content: "",
    questionsBulkText: "",
  });
  const [passageLoading, setPassageLoading] = useState(false);
  // استخراج الأسئلة بالذكاء الاصطناعي
  const [aiExtractionModalOpen, setAiExtractionModalOpen] = useState(false);
  const [attemptSummary, setAttemptSummary] = useState(null);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  const [imageZoomSrc, setImageZoomSrc] = useState(null);
  const [questionSearch, setQuestionSearch] = useState("");
  const [examTourOpen, setExamTourOpen] = useState(false);

  // ألوان الصفحة
  const pageBg = useColorModeValue("#E8EEF5", "gray.950");
  const studentTakingBg = useColorModeValue(
    "linear-gradient(180deg, #EBF8FF 0%, #F7FAFC 28%, #EDF2F7 100%)",
    "gray.900"
  );
  const cardBg = useColorModeValue("white", "gray.900");
  const cardBorder = useColorModeValue("rgba(15,23,42,0.08)", "whiteAlpha.120");
  const headingColor = useColorModeValue("gray.900", "white");
  const subtextColor = useColorModeValue("gray.500", "gray.400");
  const isStaff = Boolean(isTeacher || isAdmin);
  const { data: teacherGroupsRaw = [] } = useTeacherCourseGroups(undefined, {
    enabled: isStaff,
  });
  const studyGroups = useMemo(
    () => normalizeStudyGroups(teacherGroupsRaw),
    [teacherGroupsRaw],
  );

  const filteredQuestions = useMemo(() => {
    const term = questionSearch.trim().toLowerCase();
    if (!term) return questions;
    return questions.filter((q, idx) => {
      const isPassageSub = q.type === "passage_sub";
      const text = (isPassageSub ? q.sub_question?.text : q.text) || "";
      const passage = q.passage?.content || "";
      const haystack = `${idx + 1} ${text} ${passage}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [questions, questionSearch]);

  const fetchGrades = useCallback(
    async (groupFilter = gradesGroupId) => {
      if (!id) return;
      setGradesLoading(true);
      setGradesError(null);
      try {
        const result = await fetchExamGrades(id, {
          groupId: groupFilter,
          groupType: groupFilter ? "study" : undefined,
        });
        setGradesData(result.students || []);
      } catch (err) {
        setGradesError("حدث خطأ أثناء تحميل الدرجات");
      } finally {
        setGradesLoading(false);
      }
    },
    [id, gradesGroupId],
  );

  const openGrades = useCallback(() => {
    setShowGrades(true);
    if (gradesData == null && !gradesLoading) fetchGrades();
  }, [fetchGrades, gradesData, gradesLoading]);

  // استخدام useRef لتتبع الـ ID السابق
  const prevExamIdRef = useRef(null);
  const questionsRef = useRef([]);
  const questionsAutoRetryRef = useRef(false);
  const studentAnswersRef = useRef({});
  const attemptIdRef = useRef(null);
  const examEndsAtRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const timerExpiredRef = useRef(false);
  const submitInFlightRef = useRef(false);
  const allowTimerSubmitRef = useRef(false);
  const sessionAppliedAtRef = useRef(0);
  const currentQuestionIndexRef = useRef(0);
  const handleSubmitExamRef = useRef(null);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    studentAnswersRef.current = studentAnswers;
  }, [studentAnswers]);

  useEffect(() => {
    currentQuestionIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  useEffect(() => {
    if (id) {
      // التحقق من أن الـ ID تغير فعلياً
      if (prevExamIdRef.current !== null && prevExamIdRef.current !== id) {
        // إعادة تعيين جميع الـ states عند تغيير الامتحان
        setQuestions([]);
        setExamData(null);
        setExamStatus(null);
        setCurrentAttempt(null);
        setRemainingSeconds(null);
        setExamEndsAt(null);
        setAttemptHistory([]);
        setFeedback(null);
        setError(null);
        setStudentAnswers({});
        setSubmitResult(null);
        setCurrentQuestionIndex(0);
        setGradesData(null);
        setShowGrades(false);
        setGradesError(null);
        setQuestionsLoadError(null);
        setBlockedAttemptResult(null);
        questionsAutoRetryRef.current = false;
      }

      // تحديث الـ ref
      prevExamIdRef.current = id;

      // الانتظار حتى يكون isTeacher و isAdmin جاهزين
      if (isTeacher !== undefined && isAdmin !== undefined) {
        fetchExamData();
      }
    }
    // eslint-disable-next-line
  }, [id, isTeacher, isAdmin]);

  useEffect(() => {
    if (!id || !(isTeacher || isAdmin)) return undefined;
    fetchGrades();
    return undefined;
  }, [id, isTeacher, isAdmin, fetchGrades]);

  const persistLectureProgress = useCallback(
    (overrides = {}) => {
      const attemptId = toPositiveAttemptId(attemptIdRef.current);
      if (!id || !attemptId || submitResult) return;
      writeExamProgress(id, attemptId, {
        answers: overrides.answers ?? studentAnswersRef.current,
        current: overrides.current ?? currentQuestionIndexRef.current,
        endsAt: overrides.endsAt ?? examEndsAtRef.current,
      });
    },
    [id, submitResult],
  );

  const isStudentTakingExam =
    Boolean(student) &&
    !isTeacher &&
    !isAdmin &&
    !submitResult &&
    !blockedAttemptResult &&
    Boolean(currentAttempt) &&
    questions.length > 0;

  useExamTakingProtection({
    enabled: isStudentTakingExam,
    onPersist: () => persistLectureProgress(),
  });

  useEffect(() => {
    if (submitResult) clearExamTakingFlag();
  }, [submitResult]);

  useEffect(() => {
    if (!isStudentTakingExam) return;
    persistLectureProgress({ current: currentQuestionIndex });
  }, [currentQuestionIndex, isStudentTakingExam, persistLectureProgress]);

  const applyLectureAttemptSession = useCallback(
    (payload = {}, { wipeAnswers = false } = {}) => {
      if (isLectureExamFinishedPayload(payload) && !payload.questions?.length) {
        setSubmitResult(payload);
        return { remaining: 0, finished: true, resumeIndex: 0 };
      }
      const attempt = payload.attempt || payload;
      const resolvedAttemptId =
        extractExamAttemptId(payload, id) ||
        toPositiveAttemptId(attempt.attemptId ?? attempt.attempt_id ?? attempt.id);
      if (resolvedAttemptId) {
        persistAttemptId(id, resolvedAttemptId);
        attemptIdRef.current = resolvedAttemptId;
      }
      const localProgress = resolvedAttemptId ? readExamProgress(id, resolvedAttemptId) : null;
      const serverTimer = resolveLectureExamServerTimer(payload, {
        isNewAttempt: wipeAnswers,
      });
      const { endsAt, remaining } = mergeTimerWithLocalProgress(serverTimer, localProgress, {
        allowLocal: !wipeAnswers,
      });
      examEndsAtRef.current = endsAt;
      setExamEndsAt(endsAt);
      setRemainingSeconds(remaining);
      submitInFlightRef.current = false;
      allowTimerSubmitRef.current = remaining != null;
      timerExpiredRef.current = false;
      sessionAppliedAtRef.current = Date.now();
      setSubmitResult(null);
      if (wipeAnswers) {
        setFeedback(null);
        setBlockedAttemptResult(null);
      }

      const serverAnswers = savedLectureExamAnswersToMap(
        payload.savedAnswers || payload.saved_answers,
      );
      const localAnswers =
        localProgress?.answers && typeof localProgress.answers === "object"
          ? localProgress.answers
          : {};
      const merged = wipeAnswers
        ? { ...serverAnswers }
        : { ...serverAnswers, ...localAnswers };
      studentAnswersRef.current = merged;
      setStudentAnswers(merged);
      persistLectureProgress({ answers: merged, endsAt });
      return {
        remaining,
        finished: false,
        attemptId: resolvedAttemptId,
        resumeIndex: wipeAnswers
          ? 0
          : resolveResumeQuestionIndex(localProgress, null, merged),
        localProgress,
        mergedAnswers: merged,
      };
    },
    [id, persistLectureProgress],
  );

  // عداد الوقت للمحاولة النشطة — مصدر الوقت هو السيرفر فقط
  useEffect(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (
      submitResult ||
      blockedAttemptResult ||
      examEndsAt == null ||
      isTeacher ||
      isAdmin
    ) {
      return undefined;
    }

    const tick = () => {
      const left = remainingFromEndsAt(examEndsAtRef.current) ?? 0;
      setRemainingSeconds(left);
      if (left > 0 || timerExpiredRef.current || submitInFlightRef.current) return;
      if (!allowTimerSubmitRef.current) return;
      const appliedAgo = Date.now() - (sessionAppliedAtRef.current || 0);
      if (appliedAgo < 800) return;
      timerExpiredRef.current = true;
      toast({
        title: "انتهى الوقت!",
        description: "يتم تسليم الامتحان تلقائياً.",
        status: "warning",
      });
      handleSubmitExamRef.current?.(true);
    };

    tick();
    timerIntervalRef.current = setInterval(tick, 1000);
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [examEndsAt, submitResult, blockedAttemptResult, isTeacher, isAdmin, toast]);

  /**
   * تسوية مصفوفة الأسئلة من الـ API:
   * - تدعم صيغة sub_questions القديمة (type: "passage")
   * - وتدعم الصيغة الجديدة حيث كل سؤال يحتوي passage مباشرة.
   */
  const normalizeQuestions = (questionsArray) => {
    if (!questionsArray || !Array.isArray(questionsArray)) return [];
    const result = [];
    for (const q of questionsArray) {
      if (q.type === "passage" && q.passage && Array.isArray(q.sub_questions)) {
        for (const sq of q.sub_questions) {
          result.push({
            type: "passage_sub",
            passage: q.passage,
            sub_question: {
              id: sq.id ?? sq.questionId,
              text: sq.text || sq.questionText || null,
              image: sq.image || sq.questionImage || null,
              grade: sq.grade ?? 1,
              choices: Array.isArray(sq.choices)
                ? sq.choices.map((c, idx) => ({
                    id: c.id ?? idx + 1,
                    text: c.text || "",
                    image: c.image || c.image_url || null,
                    is_correct: c.is_correct || false,
                  }))
                : [],
            },
            grade: q.grade,
          });
        }
      } else {
        const normalized = normalizeSingleExamQuestion(q);
        if (normalized && (normalized.id != null || normalized.text || normalized.image)) {
          result.push(normalized);
        }
      }
    }
    return result;
  };

  const reloadQuestionsForAttempt = useCallback(async () => {
    if (!id) return false;

    setQuestionsReloading(true);
    setQuestionsLoadError(null);
    try {
      const token = localStorage.getItem("token");
      const authConfig = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      const startRes = await baseUrl.post(`/api/exams/${id}/start`, {}, authConfig);
      const startData = startRes.data || {};
      if (isLectureExamFinishedPayload(startData) && !startData.questions?.length) {
        setSubmitResult(startData);
        return false;
      }
      let rawQuestions = startData.questions ?? [];
      let sessionPayload = startData;

      if (!rawQuestions.length) {
        const getRes = await baseUrl.get(`/api/exams/${id}`, authConfig);
        const getData = getRes.data || {};
        rawQuestions = getData.questions ?? [];
        sessionPayload = { ...startData, ...getData };
      }

      if (sessionPayload.attempt || sessionPayload.attemptId || sessionPayload.savedAnswers) {
        applyLectureAttemptSession(sessionPayload, { wipeAnswers: false });
        const attempt = sessionPayload.attempt || sessionPayload;
        setCurrentAttempt({
          ...attempt,
          remainingSeconds: attempt.remainingSeconds ?? sessionPayload.remainingSeconds,
        });
      }

      const formattedQuestions = normalizeQuestions(rawQuestions);
      if (!formattedQuestions.length) {
        const message =
          rawQuestions.length > 0
            ? "تعذر عرض أسئلة الامتحان (صيغة غير مدعومة). تواصل مع المدرس."
            : "لم يتم تحميل أسئلة الامتحان. تأكد من اتصال الشبكة وحاول مرة أخرى.";
        setQuestionsLoadError(message);
        return false;
      }

      setQuestions(formattedQuestions);
      setQuestionsLoadError(null);
      setExamStatus("ready");
      return true;
    } catch (err) {
      const responseData = err.response?.data || {};
      const normalized = normalizeExamAttemptResult(responseData);
      if (normalized) {
        setBlockedAttemptResult(normalized);
        setQuestionsLoadError(null);
        return false;
      }
      const message =
        responseData.message || "حدث خطأ أثناء تحميل أسئلة الامتحان";
      setQuestionsLoadError(message);
      return false;
    } finally {
      setQuestionsReloading(false);
    }
  }, [id, applyLectureAttemptSession]);

  useEffect(() => {
    if (
      !student ||
      isTeacher ||
      isAdmin ||
      !currentAttempt ||
      questions.length > 0 ||
      loading ||
      questionsReloading ||
      blockedAttemptResult ||
      questionsAutoRetryRef.current
    ) {
      return;
    }

    questionsAutoRetryRef.current = true;
    reloadQuestionsForAttempt();
  }, [
    student,
    isTeacher,
    isAdmin,
    currentAttempt,
    questions.length,
    loading,
    questionsReloading,
    blockedAttemptResult,
    reloadQuestionsForAttempt,
  ]);

  // جلب بيانات الامتحان
  const fetchExamData = async () => {
    if (!id) {
      return;
    }

    const currentExamId = id; // حفظ الـ ID الحالي للتحقق من race conditions

    try {
      setLoading(true);
      setError(null);
      // إعادة تعيين الأسئلة فقط إذا تغير الـ ID
      if (
        prevExamIdRef.current !== null &&
        prevExamIdRef.current !== currentExamId
      ) {
        setQuestions([]);
      }

      const token = localStorage.getItem("token");
      const res = await baseUrl.get(
        `/api/exams/${currentExamId}`,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      // التحقق من أن الـ ID لم يتغير أثناء الطلب
      if (currentExamId !== id) {
        return;
      }

      const data = res.data;
      if (isLectureExamFinishedPayload(data) && !data.questions?.length && student && !isTeacher && !isAdmin) {
        setSubmitResult(data);
      }
      const exam = data.exam;
      const attempt = data.attempt;
      setExamData(exam);
      setExamStatus(data.status);
      const appliedAttempt = attempt
        ? applyLectureAttemptSession(
            {
              ...data,
              attempt,
            },
            { wipeAnswers: false },
          )
        : null;
      setCurrentAttempt(
        attempt
          ? {
              ...attempt,
              remainingSeconds: appliedAttempt?.remaining ?? attempt.remainingSeconds,
            }
          : null,
      );
      if (!attempt) {
        setRemainingSeconds(null);
        setExamEndsAt(null);
        examEndsAtRef.current = null;
      }
      setAttemptHistory(data.attemptHistory || []);
      setFeedback(data.feedback || null);
      setAttemptSummary(data.attemptSummary || null);

      // للمدرسين والإداريين: جلب الأسئلة من نفس API response
      if (isTeacher || isAdmin) {
        let questionsFound = false;

        // أولاً: التحقق من data.questions (المستوى العلوي) - يدعم الأسئلة العادية وقطعة القراءة
        if (data.questions && Array.isArray(data.questions)) {
          const formattedQuestions = normalizeQuestions(data.questions);
          if (formattedQuestions.length > 0) {
            setQuestions(formattedQuestions);
            questionsFound = true;
          }
        }
        // ثانياً: التحقق من exam.questions
        else if (
          data.exam &&
          data.exam.questions &&
          Array.isArray(data.exam.questions)
        ) {
          const formattedQuestions = normalizeQuestions(data.exam.questions);
          if (formattedQuestions.length > 0) {
            setQuestions(formattedQuestions);
            questionsFound = true;
          }
        }
        // ثالثاً: التحقق من feedback.wrongQuestions
        else if (
          data.feedback &&
          data.feedback.wrongQuestions &&
          Array.isArray(data.feedback.wrongQuestions)
        ) {
          const questionsFromFeedback = data.feedback.wrongQuestions.map(
            (wq) => ({
              id: wq.questionId,
              text: wq.questionText || null,
              image: wq.questionImage || null,
              choices: Array.isArray(wq.choices) ? wq.choices : [],
              correctChoice: wq.correctChoice,
              yourChoice: wq.yourChoice,
            })
          );

          if (questionsFromFeedback.length > 0) {
            setQuestions(questionsFromFeedback);
            questionsFound = true;
          }
        }

        if (!questionsFound) {
          await fetchQuestionsForTeacher();
        }
      } else {
        // للطلاب: الأسئلة تُعرض فقط مع محاولة نشطة من GET /api/exams/:id
        const rawQuestions = Array.isArray(data.questions) ? data.questions : [];

        if (rawQuestions.length > 0) {
          const formattedQuestions = normalizeQuestions(rawQuestions);
          if (formattedQuestions.length > 0) {
            setQuestions(formattedQuestions);
            setQuestionsLoadError(null);
            if (data.attempt && appliedAttempt) {
              const resumeIndex = resolveResumeQuestionIndex(
                appliedAttempt.localProgress,
                formattedQuestions,
                appliedAttempt.mergedAnswers || studentAnswersRef.current,
              );
              currentQuestionIndexRef.current = resumeIndex;
              setCurrentQuestionIndex(resumeIndex);
              persistLectureProgress({
                current: resumeIndex,
                answers: appliedAttempt.mergedAnswers || studentAnswersRef.current,
                endsAt: examEndsAtRef.current,
              });
            }
          } else if (!data.attempt) {
            setQuestions([]);
            setQuestionsLoadError(
              "تعذر قراءة أسئلة الامتحان من الخادم. حاول إعادة التحميل."
            );
          } else if (questionsRef.current.length === 0) {
            setQuestionsLoadError(
              "تعذر قراءة أسئلة الامتحان من الخادم. حاول إعادة التحميل."
            );
          }
        } else if (data.feedback && data.feedback.wrongQuestions) {
          const questionsFromFeedback = data.feedback.wrongQuestions.map(
            (wq) => ({
              id: wq.questionId,
              text: wq.questionText,
              image: wq.questionImage || null,
              choices: [],
            })
          );
          setQuestions(questionsFromFeedback);
          setQuestionsLoadError(null);
        } else if (data.attempt) {
          // محاولة نشطة لكن GET لم يُرجع أسئلة — لا نمسح الأسئلة المحمّلة مسبقاً
          if (questionsRef.current.length === 0) {
            setQuestionsLoadError(
              "لم يتم تحميل أسئلة الامتحان. اضغط إعادة المحاولة لإعادة التحميل."
            );
          }
        } else {
          setQuestions([]);
          setQuestionsLoadError(null);
        }
      }

      // عرض رسالة حسب الحالة
      if (data.message) {
        toast({
          title: data.message,
          status: data.status === "ready" ? "info" : "warning",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (err) {
      // التحقق من أن الـ ID لم يتغير أثناء الطلب
      if (currentExamId !== id) {
        return;
      }

      const errorMessage =
        err.response?.data?.message || "حدث خطأ أثناء تحميل بيانات الامتحان";
      setError(errorMessage);
      setQuestions([]); // إعادة تعيين الأسئلة في حالة الخطأ

      toast({
        title: "خطأ في تحميل الامتحان",
        description: errorMessage,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      // التحقق من أن الـ ID لم يتغير قبل إيقاف الـ loading
      if (currentExamId === id) {
        setLoading(false);
      }
    }
  };

  // جلب الأسئلة للمدرس
  const fetchQuestionsForTeacher = async () => {
    if (!id) {
      return;
    }

    const currentExamId = id; // حفظ الـ ID الحالي للتحقق من race conditions

    try {
      const token = localStorage.getItem("token");
      const res = await baseUrl.get(
        `/api/questions/lecture-exam/${currentExamId}/details`,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      // التحقق من أن الـ ID لم يتغير أثناء الطلب
      if (currentExamId !== id) {
        return;
      }

      const questionsData = res.data.questions || [];
      const formattedQuestions = normalizeQuestions(questionsData);
      setQuestions(formattedQuestions);
    } catch (err) {
      // التحقق من أن الـ ID لم يتغير أثناء الطلب
      if (currentExamId !== id) {
        return;
      }

      toast({
        title: "خطأ في جلب الأسئلة",
        description:
          err.response?.data?.message || "حدث خطأ أثناء تحميل الأسئلة",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setQuestions([]); // إعادة تعيين الأسئلة في حالة الخطأ
    }
  };

  // بدء محاولة جديدة — الأسئلة من POST /api/exams/:id/start (أو GET بعدها)
  const startAttempt = async () => {
    setStartingAttempt(true);
    try {
      const token = localStorage.getItem("token");
      const res = await baseUrl.post(
        `/api/exams/${id}/start`,
        {},
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      const attemptData = res.data || {};
      if (isLectureExamFinishedPayload(attemptData) && !attemptData.questions?.length) {
        setSubmitResult(attemptData);
        setStartingAttempt(false);
        return;
      }
      let rawQuestions = attemptData.questions ?? [];
      let sessionData = attemptData;

      if (!rawQuestions.length) {
        const getRes = await baseUrl.get(
          `/api/exams/${id}`,
          token ? { headers: { Authorization: `Bearer ${token}` } } : {}
        );
        sessionData = getRes.data || {};
        rawQuestions = sessionData.questions ?? [];
        if (sessionData.exam) setExamData(sessionData.exam);
      }

      const resumed = Boolean(attemptData.resumed ?? sessionData.resumed);
      const durationUnlimited = Boolean(
        attemptData.durationUnlimited ??
          attemptData.duration_unlimited ??
          sessionData.exam?.durationUnlimited,
      );
      const durationMinutes =
        attemptData.durationMinutes ??
        attemptData.timeLimitMinutes ??
        attemptData.duration ??
        sessionData.exam?.durationMinutes ??
        sessionData.exam?.duration;
      const attempt = sessionData.attempt || attemptData.attempt || attemptData;
      const applied = applyLectureAttemptSession(
        {
          ...attemptData,
          ...sessionData,
          attempt,
          resumed,
          durationMinutes,
          durationUnlimited,
        },
        { wipeAnswers: !resumed },
      );

      setCurrentAttempt({
        ...attempt,
        remainingSeconds:
          applied?.remaining ??
          attempt?.remainingSeconds ??
          attemptData.remainingSeconds ??
          sessionData.remainingSeconds,
      });
      setExamStatus("ready");

      const formattedQuestions = normalizeQuestions(rawQuestions);
      if (!formattedQuestions.length) {
        const message =
          rawQuestions.length > 0
            ? "تعذر عرض أسئلة الامتحان (صيغة غير مدعومة). تواصل مع المدرس."
            : "لم يتم تحميل أسئلة الامتحان. تأكد من اتصال الشبكة وحاول مرة أخرى.";
        setQuestionsLoadError(message);
        toast({
          title: "لم يتم تحميل أسئلة الامتحان",
          description: message,
          status: "error",
          duration: 5000,
          isClosable: true,
        });
        return;
      }

      setQuestions(formattedQuestions);
      setQuestionsLoadError(null);
      const resumeIndex = resumed
        ? resolveResumeQuestionIndex(
            applied?.localProgress,
            formattedQuestions,
            applied?.mergedAnswers || studentAnswersRef.current,
          )
        : 0;
      currentQuestionIndexRef.current = resumeIndex;
      setCurrentQuestionIndex(resumeIndex);
      persistLectureProgress({
        current: resumeIndex,
        answers: applied?.mergedAnswers || studentAnswersRef.current,
        endsAt: examEndsAtRef.current,
      });

      toast({
        title: resumed ? "تم استئناف المحاولة" : "تم بدء المحاولة بنجاح",
        description: durationUnlimited
          ? "بدون حد زمني"
          : durationMinutes != null
            ? `المدة: ${durationMinutes} دقيقة`
            : "بدون مدة محددة",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (err) {
      console.error("Error starting attempt:", err);
      const responseData = err.response?.data || {};
      const normalized = normalizeExamAttemptResult(responseData);
      if (normalized) {
        setBlockedAttemptResult(normalized);
        setQuestionsLoadError(null);
        return;
      }
      const message = responseData.message || "حدث خطأ غير متوقع";
      setQuestionsLoadError(message);
      toast({
        title: "فشل بدء المحاولة",
        description: message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setStartingAttempt(false);
    }
  };

  // Delete question
  const handleDelete = async () => {
    if (!deleteModal.qid) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem("token");
      await baseUrl.delete(
        `/api/course/course-exam/question/${deleteModal.qid}`,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      // حذف السؤال محلياً
      setQuestions((prev) => prev.filter((q) => q.id !== deleteModal.qid));
      toast({ title: "تم حذف السؤال", status: "success" });
      setDeleteModal({ open: false, qid: null });
      // إعادة جلب الأسئلة للتأكد من التحديث
      if (isTeacher || isAdmin) {
        await fetchQuestionsForTeacher();
      }
    } catch (error) {
      toast({
        title: "فشل الحذف",
        description:
          error.response?.data?.message || "حدث خطأ أثناء حذف السؤال",
        status: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  // Open edit modal
  const openEditModal = (q) => {
    setEditForm({
      text: q.text || "",
      choices: (q.choices || []).map((c) => ({ ...c })),
      image: q.image || "",
    });
    setImagePreview(q.image || "");
    setSelectedFile(null);
    setEditModal({ open: true, question: q });
  };

  const getTourQuestionRef = useCallback(() => {
    const q = questions[0];
    if (!q) return null;
    if (q.type === "passage_sub" && q.sub_question) return q.sub_question;
    return q;
  }, [questions]);

  useEffect(() => {
    if (!isStaff) return undefined;

    const closeAll = () => {
      setAiExtractionModalOpen(false);
      setBulkTextModalOpen(false);
      setBulkTextInput("");
      setBulkCorrectAnswers("");
      setPassageModalOpen(false);
      setAddImageModal({ open: false });
      setEditModal({ open: false, question: null });
      setDeleteModal({ open: false, qid: null });
      setAddQuestionImageModal({ open: false, questionId: null });
      setSelectedQuestionImage(null);
      setQuestionImagePreview("");
    };

    const openAi = () => setAiExtractionModalOpen(true);
    const closeAi = () => setAiExtractionModalOpen(false);
    const openBulk = () => setBulkTextModalOpen(true);
    const closeBulk = () => {
      setBulkTextModalOpen(false);
      setBulkTextInput("");
      setBulkCorrectAnswers("");
    };
    const openPassage = () => setPassageModalOpen(true);
    const closePassage = () => setPassageModalOpen(false);
    const openImages = () => {
      setSelectedImages([]);
      setImagePreviews([]);
      setAddImageModal({ open: true });
    };
    const closeImages = () => {
      setAddImageModal({ open: false });
      setSelectedImages([]);
      setImagePreviews([]);
    };
    const openEdit = () => {
      const ref = getTourQuestionRef();
      if (ref) openEditModal(ref);
    };
    const closeEdit = () => setEditModal({ open: false, question: null });
    const openDelete = () => {
      const ref = getTourQuestionRef();
      if (ref?.id != null) setDeleteModal({ open: true, qid: ref.id });
    };
    const closeDelete = () => setDeleteModal({ open: false, qid: null });
    const openQImage = () => {
      const ref = getTourQuestionRef();
      if (ref?.id != null) openAddQuestionImageModal(ref.id);
    };
    const closeQImage = () => closeAddQuestionImageModal();

    window.addEventListener(TOUR_CLOSE_ALL, closeAll);
    window.addEventListener(TOUR_OPEN_AI, openAi);
    window.addEventListener(TOUR_CLOSE_AI, closeAi);
    window.addEventListener(TOUR_OPEN_BULK, openBulk);
    window.addEventListener(TOUR_CLOSE_BULK, closeBulk);
    window.addEventListener(TOUR_OPEN_PASSAGE, openPassage);
    window.addEventListener(TOUR_CLOSE_PASSAGE, closePassage);
    window.addEventListener(TOUR_OPEN_IMAGES, openImages);
    window.addEventListener(TOUR_CLOSE_IMAGES, closeImages);
    window.addEventListener(TOUR_OPEN_EDIT, openEdit);
    window.addEventListener(TOUR_CLOSE_EDIT, closeEdit);
    window.addEventListener(TOUR_OPEN_DELETE, openDelete);
    window.addEventListener(TOUR_CLOSE_DELETE, closeDelete);
    window.addEventListener(TOUR_OPEN_Q_IMAGE, openQImage);
    window.addEventListener(TOUR_CLOSE_Q_IMAGE, closeQImage);

    return () => {
      window.removeEventListener(TOUR_CLOSE_ALL, closeAll);
      window.removeEventListener(TOUR_OPEN_AI, openAi);
      window.removeEventListener(TOUR_CLOSE_AI, closeAi);
      window.removeEventListener(TOUR_OPEN_BULK, openBulk);
      window.removeEventListener(TOUR_CLOSE_BULK, closeBulk);
      window.removeEventListener(TOUR_OPEN_PASSAGE, openPassage);
      window.removeEventListener(TOUR_CLOSE_PASSAGE, closePassage);
      window.removeEventListener(TOUR_OPEN_IMAGES, openImages);
      window.removeEventListener(TOUR_CLOSE_IMAGES, closeImages);
      window.removeEventListener(TOUR_OPEN_EDIT, openEdit);
      window.removeEventListener(TOUR_CLOSE_EDIT, closeEdit);
      window.removeEventListener(TOUR_OPEN_DELETE, openDelete);
      window.removeEventListener(TOUR_CLOSE_DELETE, closeDelete);
      window.removeEventListener(TOUR_OPEN_Q_IMAGE, openQImage);
      window.removeEventListener(TOUR_CLOSE_Q_IMAGE, closeQImage);
    };
  }, [isStaff, getTourQuestionRef]);

  // Handle edit form change
  const handleEditChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  // Handle file change for question image
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      // إنشاء معاينة للصورة
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };
  const handleChoiceChange = (idx, value) => {
    setEditForm((prev) => {
      const choices = [...prev.choices];
      choices[idx].text = value;
      return { ...prev, choices };
    });
  };

  // Save edit
  const handleEditSave = async () => {
    const { question } = editModal;
    try {
      const token = localStorage.getItem("token");

      // التحقق من وجود نص السؤال
      if (!editForm.text || !editForm.text.trim()) {
        toast({
          title: "خطأ في البيانات",
          description: "يرجى إدخال نص السؤال",
          status: "error",
        });
        return;
      }

      // التحقق من وجود 4 اختيارات
      if (!editForm.choices || editForm.choices.length !== 4) {
        toast({
          title: "خطأ في البيانات",
          description: "يجب أن يحتوي السؤال على 4 اختيارات",
          status: "error",
        });
        return;
      }

      // التحقق من وجود إجابة صحيحة واحدة على الأقل
      const hasCorrectAnswer = editForm.choices.some((c) => c.is_correct);
      if (!hasCorrectAnswer) {
        toast({
          title: "خطأ في البيانات",
          description: "يجب تحديد إجابة صحيحة واحدة على الأقل",
          status: "error",
        });
        return;
      }

      let requestData;
      let config = token
        ? {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        : { headers: { "Content-Type": "application/json" } };

      // إعداد البيانات حسب الصيغة المطلوبة
      requestData = {
        text: editForm.text.trim(),
        choices: editForm.choices.map((c) => ({
          text: c.text.trim(),
          is_correct: c.is_correct || false,
        })),
      };

      // إضافة الصورة إذا كانت موجودة (اختياري)
      if (selectedFile) {
        // محاولة رفع الصورة أولاً
        try {
          const imageFormData = new FormData();
          imageFormData.append("image", selectedFile);

          const imageResponse = await baseUrl.post(
            "/api/upload/image",
            imageFormData,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (imageResponse.data?.image_url || imageResponse.data?.url) {
            requestData.image =
              imageResponse.data.image_url || imageResponse.data.url;
          } else {
            // إذا لم يتم إرجاع رابط، استخدم base64
            const base64Image = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = (e) => resolve(e.target.result);
              reader.readAsDataURL(selectedFile);
            });
            requestData.image = base64Image;
          }
        } catch (imageError) {
          console.log(
            "Image upload failed, using existing image or base64:",
            imageError
          );
          // إذا فشل رفع الصورة، استخدم الصورة الحالية أو base64
          if (editForm.image) {
            requestData.image = editForm.image;
          } else if (selectedFile) {
            const base64Image = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = (e) => resolve(e.target.result);
              reader.readAsDataURL(selectedFile);
            });
            requestData.image = base64Image;
          }
        }
      } else if (editForm.image) {
        // استخدام الصورة الحالية إذا لم يتم اختيار ملف جديد
        requestData.image = editForm.image;
      }

      console.log(
        "API Endpoint:",
        `/api/course/course-exam/question/${question.id}`
      );
      console.log("Request Data:", requestData);

      const response = await baseUrl.put(
        `/api/course/course-exam/question/${question.id}`,
        requestData,
        config
      );

      console.log("Response:", response.data);

      const matchId = (q) =>
        (q.type === "passage_sub" ? q.sub_question?.id : q.id) === question.id;
      const updatedChoices = editForm.choices.map((c) => ({
        ...c,
        text: c.text.trim(),
        is_correct: c.is_correct || false,
      }));
      const updatedImage = requestData.image || imagePreview || editForm.image;
      setQuestions((prev) =>
        prev.map((q) => {
          if (!matchId(q)) return q;
          if (q.type === "passage_sub") {
            return {
              ...q,
              sub_question: {
                ...q.sub_question,
                text: editForm.text.trim(),
                choices: updatedChoices,
                image: updatedImage,
              },
            };
          }
          return {
            ...q,
            text: editForm.text.trim(),
            choices: updatedChoices,
            image: updatedImage,
          };
        })
      );

      toast({ title: "تم التعديل بنجاح", status: "success" });
      setEditModal({ open: false, question: null });
      setSelectedFile(null);
      setImagePreview("");

      // إعادة جلب الأسئلة للتأكد من التحديث
      if (isTeacher || isAdmin) {
        await fetchQuestionsForTeacher();
      }
    } catch (error) {
      console.error("Error updating question:", error);
      console.error("Error response:", error.response?.data);
      toast({
        title: "فشل التعديل",
        description: error.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    }
  };

  // تحديد إجابة أو إجابتين صحيحتين
  const [pendingCorrect, setPendingCorrect] = useState({}); // { [qid]: true }
  const [draftCorrectLetters, setDraftCorrectLetters] = useState({});
  const LETTER_KEYS = ["A", "B", "C", "D"];

  const getChoiceLetter = (choice, index = 0) => {
    const raw = choice?.letter || LETTER_KEYS[index] || String.fromCharCode(65 + index);
    return String(raw).trim().toUpperCase();
  };

  const getQuestionCorrectLetters = (questionNode) => {
    const choices = questionNode?.choices || [];
    const fromFlags = choices
      .map((c, i) => (c.is_correct ? getChoiceLetter(c, i) : null))
      .filter(Boolean);
    if (fromFlags.length) return normalizeCorrectAnswerLetters(fromFlags);
    if (Array.isArray(questionNode?.correctAnswers)) {
      return normalizeCorrectAnswerLetters(questionNode.correctAnswers);
    }
    if (questionNode?.correctAnswer) {
      return normalizeCorrectAnswerLetters([questionNode.correctAnswer]);
    }
    return [];
  };

  const applyCorrectLetters = (q, letters) => {
    const set = new Set(normalizeCorrectAnswerLetters(letters));
    if (q.type === "passage_sub") {
      return {
        ...q,
        sub_question: {
          ...q.sub_question,
          correctAnswers: [...set],
          choices: (q.sub_question?.choices || []).map((c, i) => ({
            ...c,
            is_correct: set.has(getChoiceLetter(c, i)),
          })),
        },
      };
    }
    return {
      ...q,
      correctAnswers: [...set],
      choices: (q.choices || []).map((c, i) => ({
        ...c,
        is_correct: set.has(getChoiceLetter(c, i)),
      })),
    };
  };

  const handleSetCorrect = async (qid, cid) => {
    const matchQuestion = (q) =>
      (q.type === "passage_sub" ? q.sub_question?.id : q.id) === qid;
    const question = questions.find(matchQuestion);
    if (!question) return;

    const node =
      question.type === "passage_sub" ? question.sub_question : question;
    const choiceIndex = (node?.choices || []).findIndex((c) => c.id === cid);
    if (choiceIndex < 0) return;
    const letter = getChoiceLetter(node.choices[choiceIndex], choiceIndex);

    const current =
      draftCorrectLetters[qid] ?? getQuestionCorrectLetters(node);
    const next = toggleCorrectAnswerLetter(current, letter, 2);

    setDraftCorrectLetters((prev) => ({ ...prev, [qid]: next }));
    setQuestions((prev) =>
      prev.map((q) => (matchQuestion(q) ? applyCorrectLetters(q, next) : q)),
    );

    if (next.length === 0) {
      toast({
        title: "يجب اختيار إجابة صحيحة واحدة على الأقل",
        status: "warning",
        duration: 2500,
      });
      return;
    }

    setPendingCorrect((prev) => ({ ...prev, [qid]: true }));
    try {
      const token = localStorage.getItem("token");
      const patchRes = await patchLectureExamQuestionCorrectAnswers(
        id,
        qid,
        next,
        token,
      );
      const saved = normalizeCorrectAnswerLetters(
        patchRes?.correctAnswers || next,
      );
      setQuestions((prev) =>
        prev.map((q) => (matchQuestion(q) ? applyCorrectLetters(q, saved) : q)),
      );
      setDraftCorrectLetters((prev) => {
        const copy = { ...prev };
        delete copy[qid];
        return copy;
      });
      toast({
        title:
          patchRes?.message ||
          (saved.length === 2
            ? "تم تحديث الإجابتين الصحيحتين"
            : "تم تحديث الإجابة الصحيحة"),
        status: "success",
      });
    } catch (error) {
      console.error("Error setting correct answer:", error);
      toast({
        title: "فشل تحديد الإجابة",
        description:
          error.response?.data?.message ||
          error?.message ||
          "حدث خطأ أثناء تحديد الإجابة الصحيحة",
        status: "error",
      });
      setQuestions((prev) =>
        prev.map((q) =>
          matchQuestion(q)
            ? applyCorrectLetters(q, getQuestionCorrectLetters(node))
            : q,
        ),
      );
      setDraftCorrectLetters((prev) => {
        const copy = { ...prev };
        delete copy[qid];
        return copy;
      });
    } finally {
      setPendingCorrect((prev) => {
        const copy = { ...prev };
        delete copy[qid];
        return copy;
      });
    }
  };

  const doAutosave = useCallback(async () => {
    if (submitInFlightRef.current || submitResult || isTeacher || isAdmin) return;
    const token = localStorage.getItem("token");
    const attemptId = toPositiveAttemptId(attemptIdRef.current);
    if (!token || !attemptId || !id) return;
    const answers = Object.entries(studentAnswersRef.current || {})
      .map(([questionId, choiceId]) => {
        if (choiceId && typeof choiceId === "object") {
          const text = String(choiceId.text || "");
          const images = Array.isArray(choiceId.images) ? choiceId.images.filter(Boolean) : [];
          if (!text.trim() && !images.length) return null;
          return {
            questionId: Number(questionId),
            essay: true,
            answerText: text,
            answerImages: images,
            ocrText: choiceId.ocrText || "",
          };
        }
        const numericChoice = Number(choiceId);
        if (!Number.isFinite(numericChoice) || numericChoice === 0) return null;
        return { questionId: Number(questionId), choiceId: numericChoice };
      })
      .filter(Boolean);
    try {
      const res = await baseUrl.post(
        `/api/exams/${id}/autosave`,
        { attemptId, answers },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const result = res.data;
      if (isLectureExamFinishedPayload(result) && !result.questions?.length) {
        setSubmitResult(result);
        setExamEndsAt(null);
        examEndsAtRef.current = null;
        clearExamProgress(id, attemptId);
        clearPersistedAttemptId(id);
        clearExamTakingFlag();
        return;
      }
      if (result?.remainingSeconds != null || result?.attemptExpiresAt || result?.attempt_expires_at) {
        const { endsAt, remaining } = resolveLectureExamServerTimer(result);
        examEndsAtRef.current = endsAt;
        setExamEndsAt(endsAt);
        setRemainingSeconds(remaining);
        persistLectureProgress({ endsAt });
      }
    } catch {
      /* silent — next interval retries */
    }
  }, [id, submitResult, isTeacher, isAdmin, persistLectureProgress]);

  useEffect(() => {
    if (submitResult || !questions.length || isTeacher || isAdmin) return undefined;
    const intervalId = setInterval(doAutosave, 18000);
    return () => clearInterval(intervalId);
  }, [doAutosave, questions.length, submitResult, isTeacher, isAdmin]);

  useEffect(() => {
    return () => {
      if (!submitInFlightRef.current && attemptIdRef.current) {
        doAutosave();
      }
    };
  }, [doAutosave]);

  // للطالب: عند اختيار إجابة
  const handleStudentChoice = (qid, cid) => {
    if (submitResult) return;
    setStudentAnswers((prev) => {
      const next = { ...prev, [qid]: cid };
      studentAnswersRef.current = next;
      persistLectureProgress({ answers: next });
      return next;
    });
    doAutosave();
  };

  // دوال التنقل بين الأسئلة
  const goToNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      const next = currentQuestionIndex + 1;
      currentQuestionIndexRef.current = next;
      setCurrentQuestionIndex(next);
      persistLectureProgress({ current: next });
    }
  };

  const goToPreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      const prev = currentQuestionIndex - 1;
      currentQuestionIndexRef.current = prev;
      setCurrentQuestionIndex(prev);
      persistLectureProgress({ current: prev });
    }
  };

  const goToQuestion = (index) => {
    if (index < 0 || index >= questions.length) return;
    currentQuestionIndexRef.current = index;
    setCurrentQuestionIndex(index);
    persistLectureProgress({ current: index });
  };

  // للطالب: تسليم الامتحان
  const handleSubmitExam = async (autoSubmit = false) => {
    const isAuto = autoSubmit === true;
    if (submitInFlightRef.current || submitResult) return;
    submitInFlightRef.current = true;
    setSubmitLoading(true);
    try {
      const token = localStorage.getItem("token");
      const answersArr = Object.entries(studentAnswersRef.current || {})
        .map(([questionId, choiceId]) => {
          if (choiceId && typeof choiceId === "object") {
            const text = String(choiceId.text || "");
            const images = Array.isArray(choiceId.images) ? choiceId.images.filter(Boolean) : [];
            if (!text.trim() && !images.length) return null;
            return {
              questionId: Number(questionId),
              essay: true,
              answerText: text,
              answerImages: images,
              ocrText: choiceId.ocrText || "",
            };
          }
          const numericChoice = Number(choiceId);
          if (!Number.isFinite(numericChoice) || numericChoice === 0) return null;
          return {
            questionId: Number(questionId),
            choiceId: numericChoice,
          };
        })
        .filter(Boolean);
      const attemptId = toPositiveAttemptId(attemptIdRef.current);
      const res = await baseUrl.post(
        `/api/exams/${id}/submit`,
        { answers: answersArr, attemptId },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      const result = res.data;
      setSubmitResult(result);

      setExamStatus(
        result.status === "submitted" || result.status === "late"
          ? "already_submitted"
          : examStatus
      );
      setCurrentAttempt(null);
      setRemainingSeconds(null);
      setExamEndsAt(null);
      examEndsAtRef.current = null;
      if (attemptId) {
        clearExamProgress(id, attemptId);
        clearPersistedAttemptId(id);
      }
      clearExamTakingFlag();

      if (result.wrongQuestions && result.wrongQuestions.length > 0) {
        setFeedback({
          wrongQuestions: result.wrongQuestions,
          releaseReason: result.releaseReason || "immediate",
          showAnswers: result.showAnswers,
          wrongCount: result.wrongCount,
        });
      }

      toast({
        title: result.timedOut || isAuto ? "انتهى الوقت — تم التسليم" : "تم تسليم الامتحان!",
        description: `الدرجة: ${result.totalGrade}/${result.maxGrade}`,
        status: result.timedOut || isAuto ? "warning" : "success",
        duration: 4000,
        isClosable: true,
      });

      await fetchExamData();
    } catch (err) {
      console.error("Error submitting exam:", err);
      toast({
        title: "فشل تسليم الامتحان",
        description: err.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSubmitLoading(false);
      submitInFlightRef.current = false;
    }
  };
  handleSubmitExamRef.current = handleSubmitExam;

  // فتح مودال إضافة الصور
  const openAddImageModal = () => {
    setSelectedImages([]);
    setImagePreviews([]);
    setAddImageModal({ open: true });
  };

  // إغلاق مودال إضافة الصور
  const closeAddImageModal = () => {
    setAddImageModal({ open: false });
    setSelectedImages([]);
    setImagePreviews([]);
  };

  // التعامل مع اختيار الصور
  const handleImageSelection = (e) => {
    const files = Array.from(e.target.files);

    // التحقق من عدد الصور (حد أقصى 10)
    if (files.length > 10) {
      toast({
        title: "خطأ",
        description: "يمكن رفع حتى 10 صور فقط",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // التحقق من نوع الملفات
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif"];
    const invalidFiles = files.filter(
      (file) => !validTypes.includes(file.type)
    );

    if (invalidFiles.length > 0) {
      toast({
        title: "خطأ",
        description: "يرجى اختيار ملفات صورة صالحة (JPG, PNG, GIF)",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // التحقق من حجم الملفات (حد أقصى 5MB لكل صورة)
    const maxSize = 5 * 1024 * 1024; // 5MB
    const oversizedFiles = files.filter((file) => file.size > maxSize);

    if (oversizedFiles.length > 0) {
      toast({
        title: "خطأ",
        description: "حجم كل صورة يجب أن يكون أقل من 5MB",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSelectedImages(files);

    // إنشاء معاينة للصور
    const previews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);
  };

  // إزالة صورة من القائمة
  const removeImage = (index) => {
    const newImages = selectedImages.filter((_, i) => i !== index);
    const newPreviews = imagePreviews.filter((_, i) => i !== index);

    // تحرير الذاكرة
    URL.revokeObjectURL(imagePreviews[index]);

    setSelectedImages(newImages);
    setImagePreviews(newPreviews);
  };

  // رفع الصور كأسئلة
  const uploadImagesAsQuestions = async () => {
    if (selectedImages.length === 0) {
      toast({
        title: "خطأ",
        description: "يرجى اختيار صور أولاً",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setUploadingImages(true);
    try {
      const token = localStorage.getItem("token");

      const formData = new FormData();
      formData.append("exam_id", id);

      // إضافة كل صورة
      selectedImages.forEach((image, index) => {
        formData.append("images", image);
      });

      const response = await baseUrl.post(
        "/api/questions/lecture-exam-question",
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      console.log("Images uploaded successfully:", response.data);

      toast({
        title: "تم رفع الصور بنجاح",
        description: `تم رفع ${selectedImages.length} صورة كأسئلة`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      // إعادة تحميل الأسئلة
      if (isTeacher || isAdmin) {
        await fetchQuestionsForTeacher();
      } else {
        await fetchExamData();
      }

      // إغلاق المودال
      closeAddImageModal();
    } catch (error) {
      console.error("Error uploading images:", error);
      toast({
        title: "خطأ في رفع الصور",
        description: error.response?.data?.message || "حدث خطأ أثناء رفع الصور",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setUploadingImages(false);
    }
  };

  // إضافة مجموعة أسئلة كنص — POST /api/exams/lecture/:examId/questions/bulk
  const submitBulkTextQuestions = async () => {
    const text = bulkTextInput.trim();
    if (!text) {
      toast({ title: "يرجى إدخال نص الأسئلة", status: "warning", isClosable: true });
      return;
    }
    const payload = { text };
    if (bulkCorrectAnswers.trim()) {
      const answers = bulkCorrectAnswers
        .split(/[\s,،]+/)
        .map((a) => a.trim().toUpperCase())
        .filter((a) => ["A", "B", "C", "D"].includes(a));
      if (answers.length > 0) payload.correctAnswers = answers;
    }
    setBulkTextLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await baseUrl.post(
        `/api/exams/lecture/${id}/questions/bulk`,
        payload,
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
      const count = res.data?.count ?? 0;
      toast({
        title: res.data?.message || `تمت إضافة ${count} سؤال`,
        status: "success",
        isClosable: true,
      });
      setBulkTextInput("");
      setBulkCorrectAnswers("");
      setBulkTextModalOpen(false);
      if (isTeacher || isAdmin) await fetchQuestionsForTeacher();
      else await fetchExamData();
    } catch (err) {
      toast({
        title: "تعذر إضافة الأسئلة",
        description: err.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
        isClosable: true,
      });
    } finally {
      setBulkTextLoading(false);
    }
  };

  const resetPassageForm = () => {
    setPassageForm({
      title: "",
      content: "",
      questionsBulkText: "",
    });
  };

  // إنشاء قطعة + أسئلة bulk وربطها بالامتحان — POST /api/exams/lecture/:examId/questions/passage/bulk
  const submitPassageQuestions = async () => {
    if (
      !passageForm.content.trim() ||
      !passageForm.questionsBulkText.trim()
    ) {
      toast({
        title: "يرجى إدخال المحتوى ونص الأسئلة",
        status: "warning",
        isClosable: true,
      });
      return;
    }

    setPassageLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await baseUrl.post(
        `/api/exams/lecture/${id}/questions/passage/bulk`,
        {
          title: passageForm.title.trim(),
          content: passageForm.content.trim(),
          passage: passageForm.content.trim(),
          text: passageForm.questionsBulkText.trim(),
          questionText: passageForm.questionsBulkText.trim(),
          questionsBulkText: passageForm.questionsBulkText.trim(),
          bulkQuestionsText: passageForm.questionsBulkText.trim(),
          mcqText: passageForm.questionsBulkText.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      toast({
        title: res.data?.message || "تمت إضافة أسئلة القطعة بنجاح",
        status: "success",
        isClosable: true,
      });

      resetPassageForm();
      setPassageModalOpen(false);

      if (isTeacher || isAdmin) await fetchQuestionsForTeacher();
      else await fetchExamData();
    } catch (err) {
      toast({
        title: "تعذر إضافة أسئلة القطعة",
        description: err.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
        isClosable: true,
      });
    } finally {
      setPassageLoading(false);
    }
  };

  // فتح مودال إضافة صورة لسؤال محدد
  const openAddQuestionImageModal = (questionId) => {
    setAddQuestionImageModal({ open: true, questionId });
    setSelectedQuestionImage(null);
    setQuestionImagePreview("");
  };

  // إغلاق مودال إضافة صورة لسؤال محدد
  const closeAddQuestionImageModal = () => {
    setAddQuestionImageModal({ open: false, questionId: null });
    setSelectedQuestionImage(null);
    setQuestionImagePreview("");
  };

  // التعامل مع اختيار صورة لسؤال محدد
  const handleQuestionImageSelection = (e) => {
    const file = e.target.files[0];
    if (file) {
      // التحقق من نوع الملف
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif"];
      if (!validTypes.includes(file.type)) {
        toast({
          title: "خطأ",
          description: "يرجى اختيار ملف صورة صالح (JPG, PNG, GIF)",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      // التحقق من حجم الملف (حد أقصى 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        toast({
          title: "خطأ",
          description: "حجم الصورة يجب أن يكون أقل من 5MB",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      setSelectedQuestionImage(file);

      // إنشاء معاينة للصورة
      const reader = new FileReader();
      reader.onload = (e) => {
        setQuestionImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // رفع صورة لسؤال محدد
  const uploadQuestionImage = async () => {
    if (!selectedQuestionImage || !addQuestionImageModal.questionId) {
      toast({
        title: "خطأ",
        description: "يرجى اختيار صورة أولاً",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setUploadingQuestionImage(true);
    try {
      const token = localStorage.getItem("token");

      const formData = new FormData();
      formData.append("image", selectedQuestionImage);

      const response = await baseUrl.patch(
        `/api/questions/lecture-exam-question/${addQuestionImageModal.questionId}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      console.log("Question image uploaded successfully:", response.data);

      toast({
        title: "تم رفع الصورة بنجاح",
        description: "تم إضافة الصورة للسؤال بنجاح",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      // إعادة تحميل الأسئلة
      if (isTeacher || isAdmin) {
        await fetchQuestionsForTeacher();
      } else {
        await fetchExamData();
      }

      // إغلاق المودال
      closeAddQuestionImageModal();
    } catch (error) {
      console.error("Error uploading question image:", error);
      toast({
        title: "خطأ في رفع الصورة",
        description:
          error.response?.data?.message || "حدث خطأ أثناء رفع الصورة",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setUploadingQuestionImage(false);
    }
  };

  const resolveTeacherName = () =>
    userData?.name ||
    userData?.teacherName ||
    userData?.teacher_name ||
    userData?.full_name ||
    userData?.fullName ||
    examData?.teacherName ||
    examData?.teacher_name ||
    examData?.teacher?.name ||
    "";

  const handleExportPdf = async () => {
    if (!questions.length) {
      toast({ title: "لا توجد أسئلة للتصدير", status: "warning" });
      return;
    }
    setExportingPdf(true);
    try {
      await exportExamQuestionsAsPdf({
        title: examData?.title || "امتحان شامل",
        teacherName: resolveTeacherName(),
        questions,
      });
      toast({ title: "تم تصدير PDF", status: "success", duration: 2500 });
    } catch (err) {
      toast({
        title: "فشل تصدير PDF",
        description: err?.message || "حاول مرة أخرى",
        status: "error",
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportWord = async () => {
    if (!questions.length) {
      toast({ title: "لا توجد أسئلة للتصدير", status: "warning" });
      return;
    }
    setExportingWord(true);
    try {
      await exportExamQuestionsAsWord({
        title: examData?.title || "امتحان شامل",
        teacherName: resolveTeacherName(),
        questions,
      });
      toast({ title: "تم تصدير Word", status: "success", duration: 2500 });
    } catch (err) {
      toast({
        title: "فشل تصدير Word",
        description: err?.message || "حاول مرة أخرى",
        status: "error",
      });
    } finally {
      setExportingWord(false);
    }
  };

  if (loading) {
    return <BrandLoadingScreen />;
  }

  if (error) {
    return (
      <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
        {!isStaff ? <StudentExamBackBar onBack={() => navigate(-1)} title="خطأ" /> : null}
        <Container maxW="container.md" pt={isStaff ? "100px" : 6} pb={10}>
          <Box
            p={8}
            borderRadius="2xl"
            bg={cardBg}
            borderWidth="1px"
            borderColor={cardBorder}
            boxShadow="lg"
          >
            <Alert status="error" borderRadius="xl">
              <AlertIcon />
              <Text fontWeight="medium">{error}</Text>
            </Alert>
          </Box>
        </Container>
      </Box>
    );
  }

  // عرض الحالات المختلفة للطلاب
  if (student && !isTeacher && !isAdmin) {
    if (blockedAttemptResult) {
      return (
        <ExamAttemptResultScreen
          result={blockedAttemptResult}
          examTitle={examData?.title}
          pageBg={pageBg}
          onBack={() => navigate(-1)}
          onZoomImage={(src) => {
            setImageZoomSrc(src);
            setImageZoomOpen(true);
          }}
        />
      );
    }

    if (examStatus === "hidden") {
      return (
        <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
          <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "الامتحان"} />
          <Container maxW="container.sm" pt={6} pb={10}>
            <Box
              p={8}
              borderRadius="2xl"
              bg={cardBg}
              borderWidth="1px"
              borderColor={cardBorder}
              boxShadow="lg"
            >
              <Alert status="warning" borderRadius="xl">
                <AlertIcon />
                <VStack spacing={2} align="start">
                  <Text fontWeight="bold" color={headingColor}>
                    الامتحان غير متاح
                  </Text>
                  <Text color={subtextColor}>
                    هذا الامتحان غير مرئي حالياً.
                  </Text>
                </VStack>
              </Alert>
            </Box>
          </Container>
        </Box>
      );
    }

    if (examStatus === "not_open_yet") {
      return (
        <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
          <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "الامتحان"} />
          <Container maxW="container.sm" pt={6} pb={10}>
            <Box
              p={8}
              borderRadius="2xl"
              bg={cardBg}
              borderWidth="1px"
              borderColor={cardBorder}
              boxShadow="lg"
            >
              <Alert status="info" borderRadius="xl">
                <AlertIcon />
                <VStack spacing={2} align="start">
                  <Text fontWeight="bold" color={headingColor}>
                    الامتحان لم يفتح بعد
                  </Text>
                  <Text color={subtextColor}>
                    سيتم فتح الامتحان في الوقت المحدد.
                  </Text>
                  {examData?.startWindow && (
                    <Text fontSize="sm" color={subtextColor}>
                      موعد الفتح:{" "}
                      {new Date(examData.startWindow).toLocaleString("ar-EG")}
                    </Text>
                  )}
                </VStack>
              </Alert>
            </Box>
          </Container>
        </Box>
      );
    }

    if (examStatus === "closed") {
      return (
        <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
          <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "الامتحان"} />
          <Container maxW="container.sm" pt={6} pb={10}>
            <Box
              p={8}
              borderRadius="2xl"
              bg={cardBg}
              borderWidth="1px"
              borderColor={cardBorder}
              boxShadow="lg"
            >
              <Alert status="error" borderRadius="xl">
                <AlertIcon />
                <VStack spacing={2} align="start">
                  <Text fontWeight="bold" color={headingColor}>
                    انتهى الامتحان
                  </Text>
                  <Text color={subtextColor}>
                    الامتحان ما زال ظاهراً، لكن لا يمكن بدء محاولة جديدة بعد تاريخ الانتهاء.
                  </Text>
                  {(examData?.hideAt || examData?.expireAt || examData?.endWindow) && (
                    <Text fontSize="sm" color={subtextColor}>
                      موعد الانتهاء:{" "}
                      {new Date(
                        examData.hideAt || examData.expireAt || examData.endWindow
                      ).toLocaleString("ar-EG")}
                    </Text>
                  )}
                </VStack>
              </Alert>
            </Box>
          </Container>
        </Box>
      );
    }

    if (examStatus === "already_submitted" && !feedback) {
      return (
        <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
          <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "الامتحان"} />
          <Container maxW="container.sm" pt={6} pb={10}>
            <Box
              p={8}
              borderRadius="2xl"
              bg={cardBg}
              borderWidth="1px"
              borderColor={cardBorder}
              boxShadow="lg"
            >
              <Alert status="info" borderRadius="xl">
                <AlertIcon />
                <VStack spacing={4} align="start">
                  <Text fontWeight="bold" color={headingColor}>
                    تم إكمال الامتحان
                  </Text>
                  <Text color={subtextColor}>
                    لقد أكملت هذا الامتحان بالفعل.
                  </Text>
                  {attemptHistory.length > 0 && (
                    <Box w="full">
                      <Text fontWeight="bold" mb={2} color={headingColor}>
                        تاريخ المحاولات:
                      </Text>
                      <VStack spacing={2} align="stretch">
                        {attemptHistory.map((attempt, idx) => (
                          <Box
                            key={attempt.attemptId}
                            p={3}
                            bg={pageBg}
                            borderRadius="xl"
                            borderWidth="1px"
                            borderColor={cardBorder}
                          >
                            <HStack justify="space-between">
                              <Text color={headingColor}>
                                المحاولة {idx + 1}
                              </Text>
                              <Badge
                                bg={
                                  attempt.status === "submitted"
                                    ? "green.500"
                                    : attempt.status === "late"
                                    ? "orange.500"
                                    : "red.500"
                                }
                                color="white"
                                borderRadius="full"
                                px={3}
                              >
                                {attempt.status === "submitted"
                                  ? "تم التسليم"
                                  : attempt.status === "late"
                                  ? "متأخر"
                                  : "منتهي"}
                              </Badge>
                            </HStack>
                            <Text fontSize="sm" color={subtextColor}>
                              الدرجة: {attempt.totalGrade} | التاريخ:{" "}
                              {attempt.submittedAt
                                ? new Date(attempt.submittedAt).toLocaleString(
                                    "ar-EG"
                                  )
                                : "غير متاح"}
                            </Text>
                          </Box>
                        ))}
                      </VStack>
                    </Box>
                  )}
                </VStack>
              </Alert>
            </Box>
          </Container>
        </Box>
      );
    }

    // إذا كان ready ولكن لا توجد محاولة نشطة، عرض زر البدء
    if (examStatus === "ready" && !currentAttempt && questions.length === 0) {
      return (
        <ExamReadyScreen
          examData={examData}
          startingAttempt={startingAttempt}
          onStart={startAttempt}
          onBack={() => navigate(-1)}
          pageBg={pageBg}
          cardBg={cardBg}
          cardBorder={cardBorder}
          headingColor={headingColor}
          subtextColor={subtextColor}
        />
      );
    }
  }

  // عرض درجات الطلاب
  if (showGrades) {
    return (
      <>
        <ExamSubmissionsView
          submissions={gradesData || []}
          examQuestions={questions}
          examTitle={examData?.title || "درجات الطلاب في الامتحان"}
          loading={gradesLoading}
          error={gradesError}
          onBack={() => setShowGrades(false)}
          onRetry={fetchGrades}
          onReport={() => navigate(`/lecture-exam/${id}/report`)}
          groups={studyGroups}
          selectedGroupId={gradesGroupId}
          onGroupChange={(value) => {
            setGradesGroupId(value);
            fetchGrades(value);
          }}
          groupFilterDisabled={gradesLoading}
          onZoomImage={(src) => {
            setImageZoomSrc(src);
            setImageZoomOpen(true);
          }}
        />
        <Modal
          isOpen={imageZoomOpen}
          onClose={() => {
            setImageZoomOpen(false);
            setImageZoomSrc(null);
          }}
          size="4xl"
          isCentered
        >
          <ModalOverlay bg="blackAlpha.800" />
          <ModalContent bg="transparent" boxShadow="none">
            <ModalBody p={4} display="flex" justifyContent="center">
              {imageZoomSrc && (
                <Image
                  src={imageZoomSrc}
                  alt="تكبير صورة"
                  maxH="85vh"
                  objectFit="contain"
                  borderRadius="lg"
                  cursor="pointer"
                  onClick={() => {
                    setImageZoomOpen(false);
                    setImageZoomSrc(null);
                  }}
                />
              )}
            </ModalBody>
          </ModalContent>
        </Modal>
      </>
    );
  }

  return (
    <>
      {isStaff ? (
        <>
        <TeacherExamShell
          examTitle={examData?.title}
          examData={examData}
          examType="comprehensive"
          questionsCount={questions.length}
          filteredCount={filteredQuestions.length}
          searchQuery={questionSearch}
          onSearchChange={setQuestionSearch}
          onGrades={openGrades}
          onReport={() => navigate(`/lecture-exam/${id}/report`)}
          onAddImages={openAddImageModal}
          onAddEssay={() => setEssayModalOpen(true)}
          onBulkText={() => setBulkTextModalOpen(true)}
          onPassage={() => setPassageModalOpen(true)}
          onAiExtract={() => setAiExtractionModalOpen(true)}
          onReload={fetchExamData}
          loading={loading}
          onExportPdf={handleExportPdf}
          onExportWord={handleExportWord}
          exportingPdf={exportingPdf}
          exportingWord={exportingWord}
          onStartTour={() => {
            setShowGrades(false);
            setExamTourOpen(true);
          }}
        >
          {filteredQuestions.length > 0 ? (
            <VStack spacing={4} align="stretch" w="full">
              {filteredQuestions.map((q) => {
                const idx = questions.indexOf(q);
                const isPassageSub = q.type === "passage_sub";
                const displayId = isPassageSub ? q.sub_question.id : q.id;
                const displayText = isPassageSub ? q.sub_question.text : q.text;
                const displayImage = isPassageSub ? q.sub_question.image : q.image;
                const displayChoices = isPassageSub
                  ? q.sub_question.choices
                  : q.choices;
                const passageContent = isPassageSub
                  ? q.passage?.content
                  : q.passage?.content;
                return (
                  <TeacherQuestionCard
                    key={displayId}
                    index={idx >= 0 ? idx : 0}
                    displayId={displayId}
                    displayText={displayText}
                    displayImage={displayImage}
                    displayChoices={displayChoices}
                    passageContent={passageContent}
                    questionType={isPassageSub ? q.sub_question?.type : q.type}
                    questionRef={isPassageSub ? { ...q.sub_question } : q}
                    pendingCorrect={pendingCorrect}
                    isTourTarget={
                      questions[0] != null &&
                      String(
                        questions[0].type === "passage_sub"
                          ? questions[0].sub_question?.id
                          : questions[0].id,
                      ) === String(displayId)
                    }
                    onZoomImage={(src) => {
                      setImageZoomSrc(src);
                      setImageZoomOpen(true);
                    }}
                    onAddImage={openAddQuestionImageModal}
                    onEdit={openEditModal}
                    onDelete={(qid) => setDeleteModal({ open: true, qid })}
                    onSetCorrect={handleSetCorrect}
                  />
                );
              })}
            </VStack>
          ) : questions.length > 0 ? (
            <Box py={12} textAlign="center">
              <Text color="gray.500" fontSize="sm">
                لا توجد أسئلة تطابق البحث
              </Text>
            </Box>
          ) : (
            <TeacherExamEmptyState
              onAiExtract={() => setAiExtractionModalOpen(true)}
              onBulkText={() => setBulkTextModalOpen(true)}
              onReload={fetchExamData}
              loading={loading}
            />
          )}
        </TeacherExamShell>
        <EssayQuestionModal
          isOpen={essayModalOpen}
          onClose={() => setEssayModalOpen(false)}
          examId={id}
          scope="lecture"
          onSaved={fetchExamData}
        />
        </>
      ) : (
    (() => {
      const lectureAnswered = countLectureAnswered(questions, studentAnswers);
      const lectureAllAnswered = questions.length > 0 && lectureAnswered === questions.length;
      const currentItem = questions[currentQuestionIndex];
      const isPassageSub = currentItem?.type === "passage_sub";
      const questionId = isPassageSub ? currentItem?.sub_question?.id : currentItem?.id;
      const questionText = isPassageSub ? currentItem?.sub_question?.text : currentItem?.text;
      const questionImage = isPassageSub ? currentItem?.sub_question?.image : currentItem?.image;
      const questionChoices = isPassageSub ? currentItem?.sub_question?.choices : currentItem?.choices;
      const passageContent = isPassageSub ? currentItem?.passage?.content : currentItem?.passage?.content;

      if (
        (submitResult ||
          (feedback && feedback.wrongQuestions && feedback.wrongQuestions.length > 0)) &&
        student
      ) {
        const normalizedSubmit = submitResult
          ? normalizeExamAttemptResult(submitResult)
          : null;
        const hasEssayResult =
          Boolean(normalizedSubmit?.message) ||
          (Array.isArray(normalizedSubmit?.essayQuestions) &&
            normalizedSubmit.essayQuestions.length > 0);
        if (
          normalizedSubmit?.wrongQuestions?.length > 0 ||
          normalizedSubmit?.showAnswers ||
          hasEssayResult
        ) {
          return (
            <ExamAttemptResultScreen
              result={normalizedSubmit}
              examTitle={examData?.title}
              pageBg={pageBg}
              compactTop
              onBack={() => navigate(-1)}
              onZoomImage={(src) => {
                setImageZoomSrc(src);
                setImageZoomOpen(true);
              }}
            />
          );
        }
        return (
          <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
            <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "النتيجة"} />
            <Box maxW="4xl" mx="auto" w="full" px={4} pt={4} pb={10}>
              <ExamResultPanel
                submitResult={submitResult}
                feedback={feedback}
                attemptHistory={attemptHistory}
                examData={examData}
                onZoomImage={(src) => {
                  setImageZoomSrc(src);
                  setImageZoomOpen(true);
                }}
              />
            </Box>
          </Box>
        );
      }

      if (questions.length === 0) {
        return (
          <Box minH="100dvh" bg={pageBg} dir="rtl" display="flex" flexDirection="column">
            <StudentExamBackBar onBack={() => navigate(-1)} title={examData?.title || "الامتحان"} />
            <Center py={12} flex="1">
              <VStack spacing={4} px={4}>
                {questionsReloading || (currentAttempt && !questionsLoadError) ? (
                  <>
                    <Spinner size="lg" color="blue.500" />
                    <Text color={subtextColor} textAlign="center">
                      جاري تحميل الأسئلة...
                    </Text>
                  </>
                ) : (
                  <>
                    <Alert status="error" borderRadius="xl" w="full">
                      <AlertIcon />
                      <Text fontSize="sm">
                        {questionsLoadError ||
                          "لم يتم تحميل أسئلة الامتحان. حاول إعادة التحميل."}
                      </Text>
                    </Alert>
                    <Button
                      colorScheme="blue"
                      onClick={reloadQuestionsForAttempt}
                      isLoading={questionsReloading}
                      borderRadius="lg"
                    >
                      إعادة تحميل الأسئلة
                    </Button>
                  </>
                )}
              </VStack>
            </Center>
          </Box>
        );
      }

      return (
        <Box
          bg={studentTakingBg}
          position="fixed"
          inset={0}
          zIndex={1500}
          dir="rtl"
          display="flex"
          flexDirection="column"
          overflow="hidden"
          style={{ fontFamily: "'Cairo', 'Noto Sans Arabic', sans-serif" }}
        >
          <ExamStudentSessionHeader
            examTitle={examData?.title || "امتحان المحاضرة"}
            currentIndex={currentQuestionIndex}
            totalQuestions={questions.length}
            answeredCount={lectureAnswered}
            remainingSeconds={remainingSeconds}
            questions={questions}
            studentAnswers={studentAnswers}
            onBack={() => navigate(-1)}
            onGoToQuestion={goToQuestion}
            backDisabled={submitLoading}
            hasActiveAttempt={!!currentAttempt}
          />

          <Box
            flex="1"
            minH={0}
            overflowY="auto"
            px={{ base: 3, md: 5 }}
            pt={{ base: 2, md: 3 }}
            pb={{ base: lectureAllAnswered ? "148px" : "112px", md: lectureAllAnswered ? "140px" : "104px" }}
            maxW="4xl"
            w="full"
            mx="auto"
          >
            <StudentQuestionPanel
              questionIndex={currentQuestionIndex}
              totalQuestions={questions.length}
              questionId={questionId}
              questionText={questionText}
              questionImage={questionImage}
              questionChoices={questionChoices}
              questionType={currentItem?.type}
              passageContent={passageContent}
              studentAnswers={studentAnswers}
              submitResult={submitResult}
              onChoice={handleStudentChoice}
              compactHeader
              onZoomImage={(src) => {
                setImageZoomSrc(src);
                setImageZoomOpen(true);
              }}
              headingColor={headingColor}
              subtextColor={subtextColor}
              cardBg={cardBg}
            />
          </Box>

          <ExamTakingActionBar
            currentIndex={currentQuestionIndex}
            totalQuestions={questions.length}
            answeredCount={lectureAnswered}
            allAnswered={lectureAllAnswered}
            submitLoading={submitLoading}
            onPrev={goToPreviousQuestion}
            onNext={goToNextQuestion}
            onSubmit={() => handleSubmitExam(false)}
          />
        </Box>
      );
    })()
      )}

            {/* Edit Modal */}
            <Modal
              isOpen={editModal.open}
              onClose={() => setEditModal({ open: false, question: null })}
              size={{ base: "sm", sm: "md", md: "lg" }}
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 2, sm: 4 }} data-tour-id="exam-edit-modal">
                <ModalHeader fontSize={{ base: "md", sm: "lg" }}>
                  تعديل السؤال
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <VStack spacing={{ base: 3, sm: 4 }} align="stretch">
                    <FormControl>
                      <FormLabel>نص السؤال:</FormLabel>
                      <Input
                        value={editForm.text}
                        onChange={(e) =>
                          handleEditChange("text", e.target.value)
                        }
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize={{ base: "sm", sm: "md" }}>
                        صورة السؤال:
                      </FormLabel>
                      <VStack spacing={{ base: 2, sm: 3 }} align="stretch">
                        {/* معاينة الصورة الحالية */}
                        {imagePreview && (
                          <Box>
                            <Text
                              fontSize={{ base: "xs", sm: "sm" }}
                              color="gray.600"
                              mb={2}
                            >
                              الصورة الحالية:
                            </Text>
                            <Box
                              maxW="100%"
                              borderRadius="xl"
                              overflow="hidden"
                              boxShadow="lg"
                              border="2px solid"
                              borderColor="blue.200"
                              bg="white"
                              p={2}
                              position="relative"
                            >
                              <Image
                                src={imagePreview}
                                alt="معاينة الصورة"
                                borderRadius="lg"
                                maxW="100%"
                                maxH={{
                                  base: "200px",
                                  sm: "250px",
                                  md: "300px",
                                }}
                                objectFit="contain"
                                bg="gray.50"
                                fallback={
                                  <Box
                                    w="full"
                                    h="150px"
                                    bg="gray.100"
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="center"
                                    borderRadius="lg"
                                  >
                                    <Text color="gray.500">
                                      خطأ في تحميل الصورة
                                    </Text>
                                  </Box>
                                }
                              />
                              {/* مؤشر معاينة */}
                              <Box
                                position="absolute"
                                top="4px"
                                right="4px"
                                bg="green.500"
                                color="white"
                                px={2}
                                py={1}
                                borderRadius="full"
                                fontSize="xs"
                                fontWeight="bold"
                                boxShadow="md"
                              >
                                معاينة
                              </Box>
                            </Box>
                          </Box>
                        )}

                        {/* رفع ملف جديد */}
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          p={{ base: 1, sm: 2 }}
                          border="2px dashed"
                          borderColor="blue.200"
                          borderRadius="md"
                          _hover={{ borderColor: "blue.300" }}
                          fontSize={{ base: "xs", sm: "sm" }}
                        />

                        {/* رابط الصورة (اختياري) */}
                        <FormControl>
                          <FormLabel
                            fontSize={{ base: "xs", sm: "sm" }}
                            color="gray.600"
                          >
                            أو رابط الصورة (اختياري)
                          </FormLabel>
                          <Input
                            value={editForm.image}
                            onChange={(e) =>
                              handleEditChange("image", e.target.value)
                            }
                            placeholder="https://example.com/image.jpg"
                            fontSize={{ base: "xs", sm: "sm" }}
                          />
                        </FormControl>
                      </VStack>
                    </FormControl>

                    <FormControl>
                      <FormLabel>الاختيارات:</FormLabel>
                      <VStack spacing={2}>
                        {editForm.choices.map((choice, idx) => (
                          <Input
                            key={choice.id}
                            value={choice.text}
                            onChange={(e) =>
                              handleChoiceChange(idx, e.target.value)
                            }
                            placeholder={`اختيار ${String.fromCharCode(
                              65 + idx
                            )}`}
                          />
                        ))}
                      </VStack>
                    </FormControl>
                  </VStack>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="blue"
                    mr={3}
                    onClick={handleEditSave}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "80px", sm: "100px" }}
                  >
                    حفظ
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setEditModal({ open: false, question: null })
                    }
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "80px", sm: "100px" }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>
            {/* Delete Modal */}
            <Modal
              isOpen={deleteModal.open}
              onClose={() => setDeleteModal({ open: false, qid: null })}
              isCentered
            >
              <ModalOverlay />
              <ModalContent data-tour-id="exam-delete-modal">
                <ModalHeader>تأكيد الحذف</ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <Text>
                    هل أنت متأكد أنك تريد حذف هذا السؤال؟ لا يمكن التراجع عن هذه
                    العملية.
                  </Text>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="red"
                    mr={3}
                    onClick={handleDelete}
                    isLoading={deleting}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "100px", sm: "120px" }}
                  >
                    تأكيد الحذف
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setDeleteModal({ open: false, qid: null })}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "80px", sm: "100px" }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>

            {/* Add Images Modal */}
            <Modal
              isOpen={addImageModal.open}
              onClose={closeAddImageModal}
              size="xl"
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 2, sm: 4 }} data-tour-id="exam-images-modal">
                <ModalHeader fontSize={{ base: "md", sm: "lg" }}>
                  إضافة أسئلة كصور
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <VStack spacing={6} align="stretch">
                    {/* تعليمات */}
                    <Box
                      p={4}
                      bg="blue.50"
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="blue.200"
                    >
                      <VStack spacing={2} align="start">
                        <Text fontWeight="bold" color="blue.700" fontSize="sm">
                          تعليمات إضافة الصور:
                        </Text>
                        <Text fontSize="sm" color="blue.600">
                          • يمكن رفع حتى 10 صور كحد أقصى
                        </Text>
                        <Text fontSize="sm" color="blue.600">
                          • أنواع الصور المدعومة: JPG, PNG, GIF
                        </Text>
                        <Text fontSize="sm" color="blue.600">
                          • حجم كل صورة يجب أن يكون أقل من 5MB
                        </Text>
                      </VStack>
                    </Box>

                    {/* رفع الملفات */}
                    <FormControl>
                      <FormLabel fontSize={{ base: "sm", sm: "md" }}>
                        اختيار الصور:
                      </FormLabel>
                      <Box
                        p={6}
                        border="2px dashed"
                        borderColor="purple.300"
                        borderRadius="lg"
                        textAlign="center"
                        _hover={{ borderColor: "purple.400", bg: "purple.50" }}
                        transition="all 0.2s"
                      >
                        <Input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageSelection}
                          display="none"
                          id="image-upload"
                        />
                        <label htmlFor="image-upload">
                          <VStack spacing={2} cursor="pointer">
                            <Icon
                              as={AiFillStar}
                              boxSize={8}
                              color="purple.400"
                            />
                            <Text color="purple.600" fontWeight="medium">
                              اضغط هنا لاختيار الصور
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              أو اسحب الصور هنا
                            </Text>
                          </VStack>
                        </label>
                      </Box>
                    </FormControl>

                    {/* معاينة الصور المختارة */}
                    {imagePreviews.length > 0 && (
                      <Box>
                        <Text fontWeight="bold" color="gray.700" mb={3}>
                          الصور المختارة ({imagePreviews.length}):
                        </Text>
                        <Box
                          maxH="300px"
                          overflowY="auto"
                          p={2}
                          border="1px solid"
                          borderColor="gray.200"
                          borderRadius="lg"
                          bg="gray.50"
                        >
                          <VStack spacing={3} align="stretch">
                            {imagePreviews.map((preview, index) => (
                              <Box
                                key={index}
                                p={3}
                                bg="white"
                                borderRadius="lg"
                                border="1px solid"
                                borderColor="gray.200"
                                position="relative"
                              >
                                <HStack spacing={3} align="start">
                                  <Image
                                    src={preview}
                                    alt={`معاينة ${index + 1}`}
                                    w="100px"
                                    h="80px"
                                    objectFit="contain"
                                    borderRadius="lg"
                                    border="2px solid"
                                    borderColor="purple.200"
                                    bg="white"
                                    boxShadow="md"
                                    _hover={{
                                      transform: "scale(1.05)",
                                      borderColor: "purple.300",
                                    }}
                                    transition="all 0.2s ease"
                                  />
                                  <VStack align="start" flex={1} spacing={1}>
                                    <Text
                                      fontSize="sm"
                                      fontWeight="medium"
                                      color="gray.700"
                                    >
                                      الصورة {index + 1}
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                      الحجم:{" "}
                                      {(
                                        selectedImages[index].size /
                                        1024 /
                                        1024
                                      ).toFixed(2)}{" "}
                                      MB
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                      النوع: {selectedImages[index].type}
                                    </Text>
                                  </VStack>
                                  <IconButton
                                    aria-label="إزالة الصورة"
                                    size="sm"
                                    colorScheme="red"
                                    variant="ghost"
                                    onClick={() => removeImage(index)}
                                    icon={<AiFillDelete boxSize={4} />}
                                  />
                                </HStack>
                              </Box>
                            ))}
                          </VStack>
                        </Box>
                      </Box>
                    )}
                  </VStack>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="purple"
                    mr={3}
                    onClick={uploadImagesAsQuestions}
                    isLoading={uploadingImages}
                    isDisabled={selectedImages.length === 0}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 4, sm: 6 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "120px", sm: "140px" }}
                    leftIcon={<Icon as={AiFillStar} boxSize={4} />}
                  >
                    {uploadingImages ? "جاري الرفع..." : "رفع الصور"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={closeAddImageModal}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "80px", sm: "100px" }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>

            <AiQuestionExtractionModal
              isOpen={aiExtractionModalOpen}
              onClose={() => setAiExtractionModalOpen(false)}
              examId={id}
              examTitle={examData?.title}
              onImported={async () => {
                if (isTeacher || isAdmin) await fetchQuestionsForTeacher();
                else await fetchExamData();
              }}
            />

            {/* إضافة مجموعة أسئلة كنص (Bulk) — امتحان المحاضرة */}
            <Modal
              isOpen={bulkTextModalOpen}
              onClose={() => {
                setBulkTextModalOpen(false);
                setBulkTextInput("");
                setBulkCorrectAnswers("");
              }}
              size="xl"
              isCentered
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 2, sm: 4 }} maxH="90vh" data-tour-id="exam-bulk-modal">
                <ModalHeader fontSize={{ base: "md", sm: "lg" }}>
                  إضافة مجموعة أسئلة (نص)
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody overflowY="auto">
                  <VStack spacing={5} align="stretch">
                    <Box
                      p={4}
                      bg="green.50"
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="green.200"
                    >
                      <VStack spacing={2} align="start">
                        <Text fontWeight="bold" color="green.700" fontSize="sm">
                          شكل النص:
                        </Text>
                        <Text fontSize="sm" color="green.700">
                          كل سؤال: سطر أو أكثر لنص السؤال، ثم أربعة أسطر بالترتيب <strong>a.</strong> ثم <strong>b.</strong> ثم <strong>c.</strong> ثم <strong>d.</strong>
                          يمكن وضع سطر فاضي بين الأسئلة.
                        </Text>
                      </VStack>
                    </Box>
                    <FormControl>
                      <FormLabel fontWeight="600">نص الأسئلة (مطلوب)</FormLabel>
                      <Textarea
                        rows={12}
                        placeholder={`أي مما يلي لا يعتبر من الجزيئات العضوية الصغيرة؟\na. الأحماض النووية\nb. الأحماض الأمينية\nc. الأحماض الدهنية\nd. لا توجد إجابة صحيحة\n\nأي المركبات الآتية يحتوي على أقل عدد من جزيئات الجلوكوز؟\na. السليلوز\nb. السكروز\nc. النشا\nd. الكيتين`}
                        value={bulkTextInput}
                        onChange={(e) => setBulkTextInput(e.target.value)}
                        borderRadius="lg"
                        fontSize="sm"
                      />
                    </FormControl>
                    <FormControl>
                      <FormLabel fontWeight="600" fontSize="sm">
                        الإجابات الصحيحة بالترتيب (اختياري) — مثل: C,D,D,D,C,A,D
                      </FormLabel>
                      <Input
                        placeholder="C, D, D, D, C, A, D"
                        value={bulkCorrectAnswers}
                        onChange={(e) => setBulkCorrectAnswers(e.target.value)}
                        borderRadius="lg"
                      />
                      <Text fontSize="xs" color="gray.500" mt={2}>
                        إن لم تُدخل، تُعامل كل الأسئلة إجابتها الصحيحة A.
                      </Text>
                    </FormControl>
                  </VStack>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="green"
                    onClick={submitBulkTextQuestions}
                    isLoading={bulkTextLoading}
                    leftIcon={<Icon as={FaBookOpen} boxSize={4} />}
                    size={{ base: "sm", sm: "md" }}
                  >
                    إضافة مجموعة الأسئلة
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setBulkTextModalOpen(false);
                      setBulkTextInput("");
                      setBulkCorrectAnswers("");
                    }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>

            {/* إضافة أسئلة من قطعة */}
            <Modal
              isOpen={passageModalOpen}
              onClose={() => {
                setPassageModalOpen(false);
                resetPassageForm();
              }}
              size="xl"
              isCentered
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 2, sm: 4 }} data-tour-id="exam-passage-modal">
                <ModalHeader fontSize={{ base: "md", sm: "lg" }}>
                  إنشاء قطعة وإضافة أسئلتها
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody maxH="70vh" overflowY="auto">
                  <VStack spacing={4} align="stretch">
                    <Box
                      p={4}
                      bg="teal.50"
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="teal.200"
                    >
                      <Text fontSize="sm" color="teal.700">
                        سيتم إنشاء قطعة جديدة وربط أسئلة الاختيار من متعدد بالامتحان من نص واحد.
                      </Text>
                    </Box>
                    <FormControl>
                      <FormLabel fontWeight="600">عنوان القطعة (اختياري)</FormLabel>
                      <Input
                        placeholder="Reading Passage 1"
                        value={passageForm.title}
                        onChange={(e) =>
                          setPassageForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                        borderRadius="lg"
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontWeight="600">محتوى القطعة</FormLabel>
                      <Textarea
                        rows={4}
                        placeholder="Ali woke up early and went to school..."
                        value={passageForm.content}
                        onChange={(e) =>
                          setPassageForm((prev) => ({
                            ...prev,
                            content: e.target.value,
                          }))
                        }
                        borderRadius="lg"
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontWeight="600">questionsBulkText</FormLabel>
                      <Textarea
                        rows={10}
                        placeholder={`1- السؤال الأول
(أ) الاختيار الأول
(ب) الاختيار الثاني
(ج) الاختيار الثالث
(د) الاختيار الرابع

2- السؤال الثاني
(أ) ...
(ب) ...
(ج) ...
(د) ...`}
                        value={passageForm.questionsBulkText}
                        onChange={(e) =>
                          setPassageForm((prev) => ({
                            ...prev,
                            questionsBulkText: e.target.value,
                          }))
                        }
                        borderRadius="lg"
                      />
                    </FormControl>
                  </VStack>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="teal"
                    onClick={submitPassageQuestions}
                    isLoading={passageLoading}
                    size={{ base: "sm", sm: "md" }}
                  >
                    إضافة أسئلة القطعة
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setPassageModalOpen(false);
                      resetPassageForm();
                    }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>

            {/* Add Question Image Modal */}
            <Modal
              isOpen={addQuestionImageModal.open}
              onClose={closeAddQuestionImageModal}
              size="md"
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 2, sm: 4 }} data-tour-id="exam-q-image-modal">
                <ModalHeader fontSize={{ base: "md", sm: "lg" }}>
                  إضافة صورة للسؤال
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <VStack spacing={6} align="stretch">
                    {/* تعليمات */}
                    <Box
                      p={4}
                      bg="purple.50"
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="purple.200"
                    >
                      <VStack spacing={2} align="start">
                        <Text
                          fontWeight="bold"
                          color="purple.700"
                          fontSize="sm"
                        >
                          تعليمات إضافة الصورة:
                        </Text>
                        <Text fontSize="sm" color="purple.600">
                          • أنواع الصور المدعومة: JPG, PNG, GIF
                        </Text>
                        <Text fontSize="sm" color="purple.600">
                          • حجم الصورة يجب أن يكون أقل من 5MB
                        </Text>
                      </VStack>
                    </Box>

                    {/* معاينة الصورة المختارة */}
                    {questionImagePreview && (
                      <Box>
                        <Text fontWeight="bold" color="gray.700" mb={3}>
                          معاينة الصورة:
                        </Text>
                        <Box
                          maxW="100%"
                          borderRadius="xl"
                          overflow="hidden"
                          boxShadow="lg"
                          border="2px solid"
                          borderColor="purple.200"
                          bg="white"
                          p={2}
                        >
                          <Image
                            src={questionImagePreview}
                            alt="معاينة الصورة"
                            borderRadius="lg"
                            maxW="100%"
                            maxH="300px"
                            objectFit="contain"
                            bg="gray.50"
                          />
                        </Box>
                      </Box>
                    )}

                    {/* رفع الملف */}
                    <FormControl>
                      <FormLabel fontSize={{ base: "sm", sm: "md" }}>
                        اختيار الصورة:
                      </FormLabel>
                      <Box
                        p={6}
                        border="2px dashed"
                        borderColor="purple.300"
                        borderRadius="lg"
                        textAlign="center"
                        _hover={{ borderColor: "purple.400", bg: "purple.50" }}
                        transition="all 0.2s"
                      >
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={handleQuestionImageSelection}
                          display="none"
                          id="question-image-upload"
                        />
                        <label htmlFor="question-image-upload">
                          <VStack spacing={2} cursor="pointer">
                            <Icon
                              as={AiFillPicture}
                              boxSize={8}
                              color="purple.400"
                            />
                            <Text color="purple.600" fontWeight="medium">
                              اضغط هنا لاختيار الصورة
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              أو اسحب الصورة هنا
                            </Text>
                          </VStack>
                        </label>
                      </Box>
                    </FormControl>
                  </VStack>
                </ModalBody>
                <ModalFooter>
                  <Button
                    colorScheme="purple"
                    mr={3}
                    onClick={uploadQuestionImage}
                    isLoading={uploadingQuestionImage}
                    isDisabled={!selectedQuestionImage}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 4, sm: 6 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "120px", sm: "140px" }}
                    leftIcon={<Icon as={AiFillPicture} boxSize={4} />}
                  >
                    {uploadingQuestionImage ? "جاري الرفع..." : "رفع الصورة"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={closeAddQuestionImageModal}
                    size={{ base: "sm", sm: "md" }}
                    fontSize={{ base: "sm", sm: "md" }}
                    px={{ base: 3, sm: 4 }}
                    py={{ base: 2, sm: 3 }}
                    minW={{ base: "80px", sm: "100px" }}
                  >
                    إلغاء
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>

            {/* مودال تكبير صورة السؤال */}
            <Modal
              isOpen={imageZoomOpen}
              onClose={() => { setImageZoomOpen(false); setImageZoomSrc(null); }}
              size="full"
              isCentered
            >
              <ModalOverlay bg="blackAlpha.800" />
              <ModalContent bg="transparent" boxShadow="none" maxW="100vw">
                <ModalBody display="flex" alignItems="center" justifyContent="center" p={4}>
                  <IconButton
                    aria-label="إغلاق"
                    icon={<AiOutlineCloseCircle size={28} />}
                    position="absolute"
                    top={4}
                    right={4}
                    zIndex={10}
                    colorScheme="whiteAlpha"
                    color="white"
                    size="lg"
                    onClick={() => { setImageZoomOpen(false); setImageZoomSrc(null); }}
                  />
                  {imageZoomSrc && (
                    <Image
                      src={imageZoomSrc}
                      alt="تكبير صورة السؤال"
                      maxH="90vh"
                      maxW="100%"
                      objectFit="contain"
                      borderRadius="md"
                      onClick={() => { setImageZoomOpen(false); setImageZoomSrc(null); }}
                      cursor="pointer"
                    />
                  )}
                </ModalBody>
              </ModalContent>
            </Modal>
      {isStaff ? (
        <TeacherExamTour
          isOpen={examTourOpen}
          hasQuestions={questions.length > 0}
          onClose={() => setExamTourOpen(false)}
        />
      ) : null}
    </>
  );
};

export default ComprehensiveExam;
