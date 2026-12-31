import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box, VStack, Heading, Text, Spinner, Center, Alert, AlertIcon, IconButton, useToast,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton,
  Button, Input, InputGroup, InputLeftElement, Image, useColorModeValue, Flex,
  SimpleGrid, Textarea, Select, Badge, Icon,
} from "@chakra-ui/react";
import { AiOutlineCloseCircle } from "react-icons/ai";
import {
  LuFilePlus2, LuFileQuestion, LuFileSpreadsheet, LuImagePlus, LuLayoutGrid, LuList, LuPencil,
  LuPercent, LuRotateCw, LuSearch, LuSparkles, LuTrash2, LuTrendingDown, LuTrendingUp, LuUsers,
} from "react-icons/lu";
import baseUrl from "../../api/baseUrl";
import BrandLoadingScreen from "../../components/loading/BrandLoadingScreen";
import { useParams, useNavigate } from "react-router-dom";
import UserType from "../../Hooks/auth/userType";
import { useTeacherCourseGroups } from "../../Hooks/course/useCourseGroups";
import { fetchExamGrades } from "../../api/courseAssignmentReportsApi";
import { normalizeStudyGroups } from "./utils/examReportUtils";
import { FaFilePdf } from "react-icons/fa";
import {
  exportExamQuestionsAsPdf,
  exportExamQuestionsAsWord,
} from "./utils/exportExamQuestionsDocument";
import TeacherExamHeader, {
  EXAM_ACCENT,
  ExamButton,
  ExamIconAction,
  useExamSurface,
} from "./components/TeacherExamHeader";
import TeacherExamQuestionCard from "./components/TeacherExamQuestionCard";
import AiQuestionExtractionModal from "./components/AiQuestionExtractionModal";
import EssayQuestionModal from "../../components/exam/EssayQuestionModal";
import LateAccessGrantModal from "./components/LateAccessGrantModal";
import { SubmissionCard } from "./components/ExamSubmissionsView";
import { downloadExamGradesExcel, downloadExamGradesPdf, matchesStudentSearch } from "./utils/examSubmissionUtils";
import { PaginationBar } from "../centerMgmt/components/UiBits";
import FormattedQuestionText from "../../components/question/FormattedQuestionText";
import { MdArrowBack } from "react-icons/md";
import { normalizeExamQuestionsFromApi } from "../../utils/examFlowUtils";
import TeacherExamTour from "../../components/onboarding/TeacherExamTour";
import {
  patchCourseExamQuestionCorrectAnswers,
  normalizeCorrectAnswerLetters,
  toggleCorrectAnswerLetter,
} from "../../api/courseExamsApi";
import {
  TOUR_CLOSE_AI,
  TOUR_CLOSE_ALL,
  TOUR_CLOSE_DELETE,
  TOUR_CLOSE_EDIT,
  TOUR_OPEN_AI,
  TOUR_OPEN_DELETE,
  TOUR_OPEN_EDIT,
} from "../../utils/teacherExamTour";

const GRADES_PAGE_SIZE = 20;
const LETTER_KEYS = ["A", "B", "C", "D"];
const QUESTION_KINDS = [
  { value: "text", label: "اختيار من متعدد" },
  { value: "image", label: "سؤال مصوّر" },
  { value: "essay", label: "مقالي" },
];

function getQuestionKind(q) {
  if (String(q?.type || "").toUpperCase() === "ESSAY") return "essay";
  if (q?.type === "IMAGE" || (!q?.text?.trim() && q?.image)) return "image";
  return "text";
}

function getChoiceLetter(choice, index = 0) {
  const raw = choice?.letter || LETTER_KEYS[index] || String.fromCharCode(65 + index);
  return String(raw).trim().toUpperCase();
}

function getQuestionCorrectLetters(question) {
  if (!question?.choices?.length) return [];
  const fromFlags = question.choices
    .map((c, i) => (c.is_correct ? getChoiceLetter(c, i) : null))
    .filter(Boolean);
  if (fromFlags.length) return normalizeCorrectAnswerLetters(fromFlags);
  if (Array.isArray(question.correctAnswers)) {
    return normalizeCorrectAnswerLetters(question.correctAnswers);
  }
  if (question.correctAnswer) {
    return normalizeCorrectAnswerLetters([question.correctAnswer]);
  }
  return [];
}

function applyCorrectLettersToQuestion(question, letters) {
  const set = new Set(normalizeCorrectAnswerLetters(letters));
  return {
    ...question,
    correctAnswers: [...set],
    choices: (question.choices || []).map((c, i) => ({
      ...c,
      is_correct: set.has(getChoiceLetter(c, i)),
    })),
  };
}

const Exam = () => {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [userData, isAdmin, isTeacher, student] = UserType();
  const isStaff = Boolean(isTeacher || isAdmin);
  const { data: teacherGroupsRaw = [] } = useTeacherCourseGroups(undefined, {
    enabled: isStaff,
  });
  const studyGroups = useMemo(
    () => normalizeStudyGroups(teacherGroupsRaw),
    [teacherGroupsRaw],
  );
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editModal, setEditModal] = useState({ open: null });
  const [editForm, setEditForm] = useState({ text: "", choices: [], correctLetters: [] });
  const [deleteModal, setDeleteModal] = useState({ open: false, qid: null });
  const [deleting, setDeleting] = useState(false);
  const [pendingCorrect, setPendingCorrect] = useState({});
  const [draftCorrectLetters, setDraftCorrectLetters] = useState({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const toast = useToast();
  const [showGrades, setShowGrades] = useState(false);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesData, setGradesData] = useState([]);
  const [gradesStats, setGradesStats] = useState(null);
  const [gradesError, setGradesError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [gradesCurrentPage, setGradesCurrentPage] = useState(1);
  const [gradesGroupId, setGradesGroupId] = useState("");
  const [isExportingGradesPdf, setIsExportingGradesPdf] = useState(false);
  const [examMeta, setExamMeta] = useState(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalSrc, setImageModalSrc] = useState(null);
  const [imageUploadQuestionId, setImageUploadQuestionId] = useState(null);
  const [imageUploadLoading, setImageUploadLoading] = useState(false);
  const [aiExtractionModalOpen, setAiExtractionModalOpen] = useState(false);
  const [essayModalOpen, setEssayModalOpen] = useState(false);
  const [examTourOpen, setExamTourOpen] = useState(false);
  const [lateAccessOpen, setLateAccessOpen] = useState(false);
  const [questionSearch, setQuestionSearch] = useState("");
  const [questionFilter, setQuestionFilter] = useState("all");
  const [questionsLayout, setQuestionsLayout] = useState("grid");
  const questionImageInputRef = useRef(null);

  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const fetchQuestions = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await baseUrl.get(
        `/api/course/course-exam/${examId}/questions`,
        authHeaders
      );

      const data = res.data || {};
      let fetchedQuestions = data.questions || [];
      if (data.exam) {
        setExamMeta({
          examTitle: data.exam.title ?? "",
          durationMinutes: data.exam.durationMinutes ?? 0,
          questionsCount: data.exam.questionsCount ?? fetchedQuestions.length,
        });
      }

      fetchedQuestions = normalizeExamQuestionsFromApi(fetchedQuestions);
      setQuestions(fetchedQuestions);
    } catch (err) {
      console.error(err);
      setError("حدث خطأ أثناء تحميل الأسئلة");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isStaff || !examId) return;
    fetchQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, isStaff]);

  const fetchGrades = async (groupFilter = gradesGroupId) => {
    setGradesLoading(true);
    setGradesError(null);
    try {
      const result = await fetchExamGrades(examId, {
        groupId: groupFilter,
        groupType: groupFilter ? "study" : undefined,
      });
      setGradesData(result.students || []);
      setGradesStats(result.statistics || null);
      if (result.exam?.title) {
        setExamMeta((prev) => ({
          ...(prev || {}),
          examTitle: result.exam.title,
          courseTitle: result.exam.courseTitle || prev?.courseTitle,
        }));
      }
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.msg ||
        "فشل جلب درجات الطلاب";
      setGradesError(message);
      setGradesData([]);
      setGradesStats(null);
      toast({ title: message, status: "error" });
    } finally {
      setGradesLoading(false);
    }
  };

  const filteredGrades = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return gradesData.filter((submission) => matchesStudentSearch(submission, term));
  }, [gradesData, searchTerm]);

  const gradesTotalPages = Math.max(1, Math.ceil(filteredGrades.length / GRADES_PAGE_SIZE));

  const paginatedGrades = useMemo(() => {
    const start = (gradesCurrentPage - 1) * GRADES_PAGE_SIZE;
    return filteredGrades.slice(start, start + GRADES_PAGE_SIZE);
  }, [filteredGrades, gradesCurrentPage]);

  const gradesPageRangeStart =
    filteredGrades.length === 0 ? 0 : (gradesCurrentPage - 1) * GRADES_PAGE_SIZE + 1;
  const gradesPageRangeEnd = Math.min(gradesCurrentPage * GRADES_PAGE_SIZE, filteredGrades.length);

  useEffect(() => {
    setGradesCurrentPage(1);
  }, [searchTerm]);

  useEffect(() => {
    if (gradesCurrentPage > gradesTotalPages) {
      setGradesCurrentPage(gradesTotalPages);
    }
  }, [gradesCurrentPage, gradesTotalPages]);

  const handleExportGrades = () => {
    if (!filteredGrades.length) {
      toast({
        title: "لا توجد درجات للتصدير",
        description: "غيّر البحث ثم حاول مرة أخرى.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const exported = downloadExamGradesExcel(filteredGrades, {
      filename: `exam-grades-${new Date().toISOString().slice(0, 10)}.csv`,
    });

    if (exported) {
      toast({
        title: "تم تصدير الدرجات",
        description: `تم تنزيل ${filteredGrades.length} طالب بدون تفاصيل الأسئلة الخاطئة.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const gradesExportTitle = examMeta?.examTitle || "درجات الطلاب في الامتحان";

  const handleExportGradesPdf = async () => {
    if (!filteredGrades.length) {
      toast({
        title: "لا توجد درجات للتصدير",
        description: "غيّر البحث ثم حاول مرة أخرى.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsExportingGradesPdf(true);
    try {
      const exported = await downloadExamGradesPdf(filteredGrades, {
        title: gradesExportTitle,
        filename: `exam-grades-${new Date().toISOString().slice(0, 10)}.pdf`,
      });

      if (exported) {
        toast({
          title: "تم تصدير PDF",
          description: `تم تنزيل ${filteredGrades.length} طالب في جدول PDF.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (exportError) {
      toast({
        title: "تعذر تصدير PDF",
        description: exportError?.message || "حاول مرة أخرى.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsExportingGradesPdf(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal.qid) return;
    setDeleting(true);
    try {
      await baseUrl.delete(
        `/api/course/course-exam/question/${deleteModal.qid}`,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      setQuestions((prev) => prev.filter((q) => q.id !== deleteModal.qid));
      toast({ title: "تم حذف السؤال", status: "success" });
      setDeleteModal({ open: false, qid: null });
    } catch {
      toast({ title: "فشل الحذف", status: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const openEditModal = (q) => {
    if (String(q?.type || "").toUpperCase() === "ESSAY") {
      toast({
        title: "السؤال المقالي يُدار من المراجعة",
        description: "احذف السؤال وأعد إنشاؤه إن احتجت تعديله.",
        status: "info",
      });
      return;
    }
    const correctLetters = getQuestionCorrectLetters(q);
    setEditForm({
      text: q.text,
      choices: (q.choices || []).map((c, i) => ({
        ...c,
        text: c.text || c.image || "",
        letter: getChoiceLetter(c, i),
        is_correct: correctLetters.includes(getChoiceLetter(c, i)),
      })),
      correctLetters,
    });
    setEditModal({ open: true, question: q });
  };

  useEffect(() => {
    if (!isStaff) return undefined;

    const closeAll = () => {
      setAiExtractionModalOpen(false);
      setEditModal({ open: false, question: null });
      setDeleteModal({ open: false, qid: null });
      setShowGrades(false);
    };
    const openAi = () => {
      setShowGrades(false);
      setAiExtractionModalOpen(true);
    };
    const closeAi = () => setAiExtractionModalOpen(false);
    const openEdit = () => {
      const q = questions[0];
      if (q) openEditModal(q);
    };
    const closeEdit = () => setEditModal({ open: false, question: null });
    const openDelete = () => {
      const q = questions[0];
      if (q?.id != null) setDeleteModal({ open: true, qid: q.id });
    };
    const closeDelete = () => setDeleteModal({ open: false, qid: null });

    window.addEventListener(TOUR_CLOSE_ALL, closeAll);
    window.addEventListener(TOUR_OPEN_AI, openAi);
    window.addEventListener(TOUR_CLOSE_AI, closeAi);
    window.addEventListener(TOUR_OPEN_EDIT, openEdit);
    window.addEventListener(TOUR_CLOSE_EDIT, closeEdit);
    window.addEventListener(TOUR_OPEN_DELETE, openDelete);
    window.addEventListener(TOUR_CLOSE_DELETE, closeDelete);

    return () => {
      window.removeEventListener(TOUR_CLOSE_ALL, closeAll);
      window.removeEventListener(TOUR_OPEN_AI, openAi);
      window.removeEventListener(TOUR_CLOSE_AI, closeAi);
      window.removeEventListener(TOUR_OPEN_EDIT, openEdit);
      window.removeEventListener(TOUR_CLOSE_EDIT, closeEdit);
      window.removeEventListener(TOUR_OPEN_DELETE, openDelete);
      window.removeEventListener(TOUR_CLOSE_DELETE, closeDelete);
    };
  }, [isStaff, questions]);

  const handleEditSave = async () => {
    const { question } = editModal;
    const correctLetters = normalizeCorrectAnswerLetters(
      editForm.correctLetters?.length
        ? editForm.correctLetters
        : editForm.choices.filter((c) => c.is_correct).map((c, i) => getChoiceLetter(c, i)),
    );

    if (correctLetters.length < 1 || correctLetters.length > 2) {
      toast({
        title: "حدد الإجابة الصحيحة",
        description: "اختر إجابة واحدة أو إجابتين من A–D قبل الحفظ",
        status: "warning",
      });
      return;
    }

    try {
      await baseUrl.put(
        `/api/course/course-exam/question/${question.id}`,
        { text: editForm.text, choices: editForm.choices.map((c) => ({ id: c.id, text: c.text })) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      const patchRes = await patchCourseExamQuestionCorrectAnswers(
        question.id,
        correctLetters,
        token,
      );

      setQuestions((prev) =>
        prev.map((q) =>
          q.id === question.id
            ? applyCorrectLettersToQuestion(
                {
                  ...q,
                  text: editForm.text,
                  choices: editForm.choices.map((c) => ({ ...c })),
                },
                patchRes?.correctAnswers || correctLetters,
              )
            : q,
        ),
      );
      setDraftCorrectLetters((prev) => {
        const next = { ...prev };
        delete next[question.id];
        return next;
      });

      const regrade = patchRes?.regrade;
      toast({
        title: patchRes?.message || "تم التعديل بنجاح",
        description: regrade
          ? `تمت مراجعة ${regrade.answersReviewed ?? 0} إجابة · تحديث ${regrade.attemptsUpdated ?? 0} محاولة`
          : undefined,
        status: "success",
        duration: 5000,
      });
      setEditModal({ open: false, question: null });
    } catch (err) {
      toast({
        title: "فشل التعديل",
        description: err?.response?.data?.message || err?.message,
        status: "error",
      });
    }
  };

  const handleSetCorrect = async (qid, cid) => {
    const question = questions.find((q) => q.id === qid);
    if (!question) return;

    const choiceIndex = (question.choices || []).findIndex((c) => c.id === cid);
    if (choiceIndex < 0) return;
    const letter = getChoiceLetter(question.choices[choiceIndex], choiceIndex);

    const current =
      draftCorrectLetters[qid] ?? getQuestionCorrectLetters(question);
    const next = toggleCorrectAnswerLetter(current, letter, 2);

    setDraftCorrectLetters((prev) => ({ ...prev, [qid]: next }));
    setQuestions((prev) =>
      prev.map((q) => (q.id === qid ? applyCorrectLettersToQuestion(q, next) : q)),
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
      const patchRes = await patchCourseExamQuestionCorrectAnswers(qid, next, token);
      const saved = normalizeCorrectAnswerLetters(
        patchRes?.correctAnswers || next,
      );
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === qid ? applyCorrectLettersToQuestion(q, saved) : q,
        ),
      );
      setDraftCorrectLetters((prev) => {
        const copy = { ...prev };
        delete copy[qid];
        return copy;
      });
      const regrade = patchRes?.regrade;
      toast({
        title:
          patchRes?.message ||
          (saved.length === 2
            ? "تم تحديث الإجابتين الصحيحتين"
            : "تم تحديث الإجابة الصحيحة"),
        description: regrade
          ? `مراجعة ${regrade.answersReviewed ?? 0} · تحديث ${regrade.attemptsUpdated ?? 0} محاولة`
          : undefined,
        status: "success",
        duration: 5000,
      });
    } catch (err) {
      toast({
        title: "فشل تحديث الإجابات الصحيحة",
        description: err?.response?.data?.message || err?.message,
        status: "error",
      });
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === qid
            ? applyCorrectLettersToQuestion(q, getQuestionCorrectLetters(question))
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

  const triggerQuestionImageInput = (q) => {
    setImageUploadQuestionId(q.id);
    questionImageInputRef.current?.click();
  };

  const handleQuestionImageUpload = async (e) => {
    const file = e.target?.files?.[0];
    const qid = imageUploadQuestionId;
    e.target.value = "";
    if (!file || !qid) {
      setImageUploadQuestionId(null);
      return;
    }

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast({ title: "صيغة غير مدعومة", description: "المدعوم: jpeg, jpg, png, gif, webp", status: "warning" });
      return;
    }
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({ title: "الملف كبير", description: "الحد الأقصى 10 ميجابايت", status: "warning" });
      return;
    }

    setImageUploadLoading(true);
    try {
      const formData = new FormData();
      formData.append("questionImage", file);
      const res = await baseUrl.patch(
        `/api/course/course-exam/question/${qid}/image`,
        formData,
        authHeaders
      );
      const newImage = res.data?.questionImage ?? res.data?.question?.question_image ?? res.data?.question?.questionImage;
      if (newImage) {
        setQuestions((prev) => prev.map((q) => (q.id === qid ? { ...q, image: newImage } : q)));
      }
      toast({ title: res.data?.message || "تمت إضافة صورة السؤال بنجاح", status: "success" });
    } catch (err) {
      toast({
        title: "فشل رفع الصورة",
        description: err.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    } finally {
      setImageUploadLoading(false);
      setImageUploadQuestionId(null);
    }
  };

  const surface = useExamSurface();
  const teacherHeadingColor = surface.heading;
  const mutedText = surface.muted;
  const previewBg = useColorModeValue("gray.50", "gray.900");
  const previewBorder = useColorModeValue("gray.200", "gray.700");

  if (!isStaff) {
    if (!student) {
      return <BrandLoadingScreen />;
    }
    return (
      <Box maxW="lg" mx="auto" py={10} px={4} className="mt-[80px]">
        <VStack spacing={5}>
          <Alert status="info" borderRadius="md" w="full">
            <AlertIcon />
            صفحة الامتحان الشامل متاحة للمدرس فقط.
          </Alert>
          <Button leftIcon={<MdArrowBack />} onClick={() => navigate(-1)}>
            العودة
          </Button>
        </VStack>
      </Box>
    );
  }

  const resolveTeacherName = () =>
    userData?.name ||
    userData?.teacherName ||
    userData?.teacher_name ||
    userData?.full_name ||
    userData?.fullName ||
    examMeta?.teacherName ||
    examMeta?.teacher_name ||
    "";

  const handleExportQuestionsPdf = async () => {
    if (!questions.length) {
      toast({ title: "لا توجد أسئلة للتصدير", status: "warning" });
      return;
    }
    setExportingPdf(true);
    try {
      await exportExamQuestionsAsPdf({
        title: examMeta?.examTitle || "امتحان شامل",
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

  const handleExportQuestionsWord = async () => {
    if (!questions.length) {
      toast({ title: "لا توجد أسئلة للتصدير", status: "warning" });
      return;
    }
    setExportingWord(true);
    try {
      await exportExamQuestionsAsWord({
        title: examMeta?.examTitle || "امتحان شامل",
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
      <Center minH="70vh" px={4} dir="rtl">
        <VStack spacing={4} maxW="md" w="full">
          <Alert status="error" borderRadius="xl">
            <AlertIcon />
            {error}
          </Alert>
          <ExamButton icon={LuRotateCw} onClick={fetchQuestions}>
            إعادة المحاولة
          </ExamButton>
        </VStack>
      </Center>
    );
  }

  const examTitle = examMeta?.examTitle || "امتحان شامل";
  const durationLabel =
    examMeta?.durationMinutes != null && Number(examMeta.durationMinutes) > 0
      ? `${examMeta.durationMinutes} دقيقة`
      : "بدون حد زمني";

  const totalGrade =
    Math.round(questions.reduce((sum, q) => sum + (Number(q.grade ?? 1) || 0), 0) * 100) / 100;

  const questionTerm = questionSearch.trim().toLowerCase();
  const visibleQuestions = questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q, idx }) => {
      if (questionFilter !== "all" && getQuestionKind(q) !== questionFilter) return false;
      if (!questionTerm) return true;
      return (
        String(idx + 1) === questionTerm ||
        [q.text, q.passageText, ...(q.choices || []).map((c) => c.text)].some((v) =>
          String(v || "").toLowerCase().includes(questionTerm),
        )
      );
    });
  const kindCounts = questions.reduce((acc, q) => {
    const kind = getQuestionKind(q);
    acc[kind] = (acc[kind] || 0) + 1;
    return acc;
  }, {});
  const availableKinds = QUESTION_KINDS.filter((k) => kindCounts[k.value]);

  const resetQuestionFilters = () => {
    setQuestionSearch("");
    setQuestionFilter("all");
  };

  const panelProps = {
    bg: surface.card,
    borderWidth: "1px",
    borderColor: surface.border,
    borderRadius: "2xl",
    boxShadow: surface.shadow,
  };
  const fieldProps = {
    h: "40px",
    fontSize: "sm",
    borderRadius: "lg",
    bg: surface.card,
    borderColor: surface.border,
    _hover: { borderColor: surface.borderStrong },
    _focusVisible: { borderColor: EXAM_ACCENT, boxShadow: `0 0 0 1px ${EXAM_ACCENT}` },
  };
  const zoomImage = (src) => {
    setImageModalSrc(src);
    setImageModalOpen(true);
  };

  return (
    <Box
      minH="100vh"
      dir="rtl"
      fontFamily="'Cairo', 'Segoe UI', Tahoma, sans-serif"
      pt={{ base: 1, md: 2 }}
      pb={{ base: 8, md: 10 }}
    >
      <Box maxW="1200px" mx="auto">
        <TeacherExamHeader
          title={examTitle}
          courseTitle={examMeta?.courseTitle}
          questionsCount={questions.length}
          totalGrade={totalGrade}
          durationLabel={durationLabel}
          showGrades={showGrades}
          onShowQuestions={() => setShowGrades(false)}
          onShowGrades={() => {
            if (!showGrades && gradesData.length === 0 && !gradesLoading) fetchGrades();
            setShowGrades(true);
          }}
          onReport={() => navigate(`/exam/${examId}/report`)}
          onAiExtract={() => setAiExtractionModalOpen(true)}
          onAddEssay={() => setEssayModalOpen(true)}
          onLateAccess={() => {
            if (gradesData.length === 0) fetchGrades();
            setLateAccessOpen(true);
          }}
          onExportPdf={handleExportQuestionsPdf}
          onExportWord={handleExportQuestionsWord}
          exportingPdf={exportingPdf}
          exportingWord={exportingWord}
          onStartTour={() => {
            setShowGrades(false);
            resetQuestionFilters();
            setExamTourOpen(true);
          }}
        />

      {showGrades ? (
        <Box w="full" {...panelProps} p={{ base: 4, md: 6 }}>
          <Flex
            direction={{ base: "column", md: "row" }}
            align={{ base: "stretch", md: "center" }}
            justify="space-between"
            gap={3}
            mb={5}
          >
            <Box>
              <Heading as="h2" fontFamily="inherit" fontSize="lg" fontWeight="800" color={teacherHeadingColor}>
                درجات الطلاب
              </Heading>
              <Text fontSize="sm" color={mutedText} mt={0.5}>
                نتائج تسليمات الطلاب في هذا الامتحان
              </Text>
            </Box>
            {gradesData.length > 0 && (
              <Flex gap={2}>
                <ExamButton
                  icon={LuFileSpreadsheet}
                  onClick={handleExportGrades}
                  flex={{ base: 1, md: "none" }}
                >
                  تصدير Excel
                </ExamButton>
                <ExamButton
                  icon={FaFilePdf}
                  onClick={handleExportGradesPdf}
                  isLoading={isExportingGradesPdf}
                  loadingText="جارٍ التصدير"
                  flex={{ base: 1, md: "none" }}
                >
                  تصدير PDF
                </ExamButton>
              </Flex>
            )}
          </Flex>
          {gradesStats ? (
            <SimpleGrid columns={{ base: 2, lg: 4 }} spacing={3} mb={5}>
              {[
                { label: "عدد الطلاب", value: gradesStats.totalStudents ?? gradesData.length, icon: LuUsers },
                {
                  label: "متوسط النسبة",
                  value: gradesStats.averageGrade != null ? `${Math.round(Number(gradesStats.averageGrade))}%` : "—",
                  icon: LuPercent,
                },
                {
                  label: "أعلى درجة",
                  value: gradesStats.maxGrade ?? "—",
                  suffix: gradesStats.totalGrade != null ? ` / ${gradesStats.totalGrade}` : null,
                  icon: LuTrendingUp,
                },
                { label: "أقل درجة", value: gradesStats.minGrade ?? "—", icon: LuTrendingDown },
              ].map((stat) => (
                <Box key={stat.label} bg={surface.subtle} borderWidth="1px" borderColor={surface.border} borderRadius="xl" p={4}>
                  <Flex align="center" gap={2} color={mutedText} mb={1.5}>
                    <Icon as={stat.icon} boxSize={4} />
                    <Text fontSize="xs" fontWeight="600">{stat.label}</Text>
                  </Flex>
                  <Text fontSize="2xl" fontWeight="800" color={teacherHeadingColor} lineHeight="1.3">
                    {stat.value}
                    {stat.suffix ? (
                      <Text as="span" fontSize="sm" color={mutedText} fontWeight="600">
                        {stat.suffix}
                      </Text>
                    ) : null}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          ) : null}
          <Flex direction={{ base: "column", sm: "row" }} gap={2} mb={5}>
            <InputGroup maxW={{ base: "100%", sm: "420px" }}>
              <InputLeftElement pointerEvents="none" h="100%" color={mutedText}>
                <LuSearch />
              </InputLeftElement>
              <Input
                {...fieldProps}
                aria-label="بحث في درجات الطلاب"
                placeholder="ابحث بالاسم أو الإيميل أو الهاتف أو رقم الطالب..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
            <Box w={{ base: "100%", sm: "220px" }} flexShrink={0}>
              <Select
                {...fieldProps}
                aria-label="تصفية حسب المجموعة"
                value={String(gradesGroupId ?? "")}
                onChange={(e) => {
                  const value = e.target.value;
                  setGradesGroupId(value);
                  setGradesCurrentPage(1);
                  fetchGrades(value);
                }}
                isDisabled={gradesLoading}
              >
                <option value="">كل المجموعات</option>
                {studyGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
            </Box>
          </Flex>
          {gradesLoading ? (
            <Center py={12}>
              <Spinner size="lg" color={EXAM_ACCENT} thickness="3px" />
            </Center>
          ) : gradesError && gradesData.length === 0 ? (
            <Alert status="error" borderRadius="lg" gap={3} flexWrap="wrap">
              <AlertIcon />
              <Text flex={1}>{gradesError}</Text>
              <ExamButton h="34px" icon={LuRotateCw} onClick={() => fetchGrades()}>
                إعادة المحاولة
              </ExamButton>
            </Alert>
          ) : gradesData.length === 0 ? (
            <VStack py={12} spacing={3} color={mutedText}>
              <Icon as={LuUsers} boxSize={8} />
              <Text fontSize="md" fontWeight="600">
                لا توجد درجات بعد
              </Text>
            </VStack>
          ) : (
            <VStack spacing={3} align="stretch">
              {filteredGrades.length === 0 ? (
                <Center py={8}>
                  <Text color={mutedText} fontSize="md">لا توجد نتائج مطابقة للبحث</Text>
                </Center>
              ) : (
                <>
                  {filteredGrades.length > GRADES_PAGE_SIZE && (
                    <Text fontSize="sm" color={mutedText}>
                      عرض {gradesPageRangeStart}–{gradesPageRangeEnd} من {filteredGrades.length} طالب
                    </Text>
                  )}
                  {paginatedGrades.map((submission, idx) => (
                    <SubmissionCard
                      key={submission.submission_id ?? submission.attemptId ?? `${gradesCurrentPage}-${idx}`}
                      submission={submission}
                      index={(gradesCurrentPage - 1) * GRADES_PAGE_SIZE + idx}
                      onZoomImage={zoomImage}
                    />
                  ))}
                  <PaginationBar
                    page={gradesCurrentPage}
                    totalPages={gradesTotalPages}
                    onPrev={() => setGradesCurrentPage((page) => Math.max(1, page - 1))}
                    onNext={() => setGradesCurrentPage((page) => Math.min(gradesTotalPages, page + 1))}
                  />
                </>
              )}
            </VStack>
          )}
        </Box>
      ) : (
        <>
          <Input
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            ref={questionImageInputRef}
            onChange={handleQuestionImageUpload}
            hidden
            id="question-image-upload"
          />
          {questions.length === 0 ? (
            <Center py={{ base: 12, md: 16 }} px={5} data-tour-id="platform-exam-empty" {...panelProps}>
              <VStack spacing={4} textAlign="center">
                <Flex w={14} h={14} borderRadius="2xl" align="center" justify="center" bg={surface.accentSoft} color={surface.accent}>
                  <Icon as={LuFileQuestion} boxSize={7} />
                </Flex>
                <Box>
                  <Text fontSize="lg" fontWeight="800" color={teacherHeadingColor}>
                    لا توجد أسئلة بعد
                  </Text>
                  <Text mt={1} fontSize="sm" color={mutedText} maxW="sm" lineHeight="1.8">
                    أضف أسئلة من صفحة تفاصيل الكورس (تبويب الامتحانات) أو استخرجها بالذكاء الاصطناعي
                  </Text>
                </Box>
                <Flex gap={2} wrap="wrap" justify="center">
                  <ExamButton tone="primary" icon={LuSparkles} onClick={() => setAiExtractionModalOpen(true)}>
                    استخراج بالذكاء الاصطناعي
                  </ExamButton>
                  <ExamButton icon={LuFilePlus2} onClick={() => setEssayModalOpen(true)}>
                    سؤال مقالي
                  </ExamButton>
                </Flex>
              </VStack>
            </Center>
          ) : (
            <>
              <Flex
                direction={{ base: "column", xl: "row" }}
                align={{ base: "stretch", xl: "center" }}
                justify="space-between"
                gap={3}
                mb={4}
              >
                <Box>
                  <Text fontSize="md" fontWeight="800" color={teacherHeadingColor}>
                    {visibleQuestions.length === questions.length
                      ? `أسئلة الامتحان (${questions.length})`
                      : `عرض ${visibleQuestions.length} من ${questions.length} سؤال`}
                  </Text>
                  <Text fontSize="xs" color={mutedText} mt={0.5}>
                    اضغط على أي اختيار لتحديده كإجابة صحيحة، ويمكنك اختيار إجابتين كحد أقصى.
                  </Text>
                </Box>
                <Flex gap={2} align="center" wrap={{ base: "wrap", sm: "nowrap" }}>
                  <InputGroup w={{ base: "full", xl: "280px" }}>
                    <InputLeftElement pointerEvents="none" h="100%" color={mutedText}>
                      <LuSearch />
                    </InputLeftElement>
                    <Input
                      {...fieldProps}
                      aria-label="بحث في الأسئلة"
                      placeholder="ابحث برقم السؤال أو نصه..."
                      value={questionSearch}
                      onChange={(e) => setQuestionSearch(e.target.value)}
                    />
                  </InputGroup>
                  {availableKinds.length > 1 || questionFilter !== "all" ? (
                    <Box w={{ base: "full", sm: "170px" }} flexShrink={0}>
                      <Select
                        {...fieldProps}
                        aria-label="تصفية حسب نوع السؤال"
                        value={questionFilter}
                        onChange={(e) => setQuestionFilter(e.target.value)}
                      >
                        <option value="all">كل الأنواع</option>
                        {QUESTION_KINDS.filter((k) => kindCounts[k.value] || k.value === questionFilter).map((k) => (
                          <option key={k.value} value={k.value}>
                            {k.label} ({kindCounts[k.value] || 0})
                          </option>
                        ))}
                      </Select>
                    </Box>
                  ) : null}
                  <Flex display={{ base: "none", xl: "flex" }} p="2px" gap="2px" bg={surface.card} borderWidth="1px" borderColor={surface.border} borderRadius="lg">
                    {[
                      { value: "grid", icon: LuLayoutGrid, label: "عرض في عمودين" },
                      { value: "list", icon: LuList, label: "عرض في عمود واحد" },
                    ].map((opt) => (
                      <ExamIconAction
                        key={opt.value}
                        label={opt.label}
                        icon={opt.icon}
                        aria-pressed={questionsLayout === opt.value}
                        onClick={() => setQuestionsLayout(opt.value)}
                        {...(questionsLayout === opt.value ? { bg: surface.accentSoft, color: surface.accent } : {})}
                      />
                    ))}
                  </Flex>
                </Flex>
              </Flex>

              {visibleQuestions.length === 0 ? (
                <VStack {...panelProps} py={12} spacing={3}>
                  <Icon as={LuSearch} boxSize={7} color={mutedText} />
                  <Text color={mutedText} fontWeight="600">لا توجد أسئلة مطابقة</Text>
                  <ExamButton onClick={resetQuestionFilters}>مسح البحث والتصفية</ExamButton>
                </VStack>
              ) : (
                <SimpleGrid
                  columns={{ base: 1, xl: questionsLayout === "grid" ? 2 : 1 }}
                  spacing={{ base: 3, md: 5 }}
                  w="full"
                  maxW={questionsLayout === "list" ? "860px" : undefined}
                  mx="auto"
                >
                  {visibleQuestions.map(({ q, idx }) => (
                    <TeacherExamQuestionCard
                      key={q.id}
                      question={q}
                      index={idx}
                      pending={Boolean(pendingCorrect[q.id])}
                      onSetCorrect={handleSetCorrect}
                      isTourTarget={idx === 0}
                      onZoomImage={zoomImage}
                      actions={
                        <>
                          {getQuestionKind(q) !== "essay" && (
                            <>
                              <ExamIconAction
                                data-tour-id={idx === 0 ? "exam-question-add-image" : undefined}
                                label={q.image ? "تغيير صورة السؤال" : "إضافة صورة للسؤال"}
                                icon={LuImagePlus}
                                onClick={() => triggerQuestionImageInput(q)}
                                isLoading={imageUploadLoading && imageUploadQuestionId === q.id}
                              />
                              <ExamIconAction
                                data-tour-id={idx === 0 ? "exam-question-edit" : undefined}
                                label="تعديل السؤال"
                                icon={LuPencil}
                                onClick={() => openEditModal(q)}
                              />
                            </>
                          )}
                          <ExamIconAction
                            data-tour-id={idx === 0 ? "exam-question-delete" : undefined}
                            label="حذف السؤال"
                            icon={LuTrash2}
                            danger
                            onClick={() => setDeleteModal({ open: true, qid: q.id })}
                          />
                        </>
                      }
                    />
                  ))}
                </SimpleGrid>
              )}
            </>
          )}
        </>
      )}
      </Box>

      <Modal isOpen={editModal.open} onClose={() => setEditModal({ open: false, question: null })} size="xl" isCentered scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="2xl" mx={4} dir="rtl" data-tour-id="exam-edit-modal">
          <ModalHeader color={teacherHeadingColor} borderBottomWidth="1px" pb={4}>تعديل السؤال</ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            <VStack spacing={5} align="stretch">
              <Box>
                <Text mb={2} fontWeight="600" fontSize="sm" color={surface.text}>نص السؤال</Text>
                <Textarea
                  value={editForm.text}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, text: e.target.value }))}
                  placeholder="نص السؤال — يدعم $x^2$ و \\frac{1}{2} و H₂O و 3.14"
                  borderRadius="lg"
                  minH="100px"
                  fontSize="md"
                  lineHeight="1.75"
                />
                {editForm.text?.trim() && (
                  <Box mt={3} p={3} borderRadius="lg" bg={previewBg} borderWidth="1px" borderColor={previewBorder}>
                    <Text fontSize="xs" color="gray.500" mb={2}>معاينة</Text>
                    <FormattedQuestionText value={editForm.text} fontSize="md" lineHeight="1.85" />
                  </Box>
                )}
              </Box>
              <Box>
                <Flex justify="space-between" align="center" mb={2} gap={3}>
                  <Text fontWeight="600" fontSize="sm" color={surface.text}>الاختيارات</Text>
                  <Badge
                    colorScheme={(editForm.correctLetters || []).length >= 1 ? "green" : "orange"}
                    borderRadius="full"
                  >
                    إجابات صحيحة: {(editForm.correctLetters || []).length}/2
                  </Badge>
                </Flex>
                <Text fontSize="xs" color="gray.500" mb={3}>
                  اختر إجابة واحدة أو إجابتين من A–D (أي إجابة منهما تُحسب صحيحة — مع إعادة تصحيح المحاولات السابقة)
                </Text>
                <VStack spacing={3}>
                  {editForm.choices.map((choice, idx) => {
                    const letter = getChoiceLetter(choice, idx);
                    const selected = (editForm.correctLetters || []).includes(letter);
                    return (
                    <Box key={choice.id} w="full">
                      <Flex justify="space-between" align="center" mb={1} gap={2}>
                        <Text fontSize="xs" color="gray.500">
                          {letter}
                        </Text>
                        <Button
                          size="xs"
                          variant={selected ? "solid" : "outline"}
                          colorScheme={selected ? "green" : "gray"}
                          borderRadius="full"
                          onClick={() =>
                            setEditForm((prev) => {
                              const next = toggleCorrectAnswerLetter(
                                prev.correctLetters || [],
                                letter,
                                2,
                              );
                              return {
                                ...prev,
                                correctLetters: next,
                                choices: prev.choices.map((c, i) => ({
                                  ...c,
                                  is_correct: next.includes(getChoiceLetter(c, i)),
                                })),
                              };
                            })
                          }
                        >
                          {selected ? "صحيحة ✓" : "تعيين كصحيحة"}
                        </Button>
                      </Flex>
                      <Textarea
                        value={choice.text}
                        onChange={(e) => setEditForm((prev) => {
                          const choices = [...prev.choices];
                          choices[idx] = { ...choices[idx], text: e.target.value };
                          return { ...prev, choices };
                        })}
                        placeholder={`اختيار ${letter} — يدعم الرموز الرياضية والكيميائية`}
                        borderRadius="lg"
                        minH="60px"
                        fontSize="sm"
                        borderColor={selected ? "green.300" : undefined}
                      />
                      {choice.text?.trim() && (
                        <Box mt={2} p={2} borderRadius="md" bg={previewBg} borderWidth="1px" borderColor={previewBorder}>
                          <FormattedQuestionText value={choice.text} fontSize="sm" lineHeight="1.75" />
                        </Box>
                      )}
                    </Box>
                    );
                  })}
                </VStack>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px" pt={4} gap={2}>
            <ExamButton tone="primary" onClick={handleEditSave}>
              حفظ التعديل
            </ExamButton>
            <Button variant="ghost" onClick={() => setEditModal({ open: false, question: null })}>
              إلغاء
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={deleteModal.open} onClose={() => setDeleteModal({ open: false, qid: null })} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl" mx={4} data-tour-id="exam-delete-modal">
          <ModalHeader color="red.600" borderBottomWidth="1px" pb={4}>تأكيد الحذف</ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            <Text color={surface.text}>
              هل أنت متأكد أنك تريد حذف هذا السؤال؟ لا يمكن التراجع عن هذه العملية.
            </Text>
          </ModalBody>
          <ModalFooter borderTopWidth="1px" pt={4} gap={2}>
            <Button colorScheme="red" onClick={handleDelete} isLoading={deleting} borderRadius="lg">
              تأكيد الحذف
            </Button>
            <Button variant="ghost" onClick={() => setDeleteModal({ open: false, qid: null })}>
              إلغاء
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={imageModalOpen} onClose={() => setImageModalOpen(false)} size="full" isCentered>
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
              onClick={() => setImageModalOpen(false)}
            />
            {imageModalSrc && (
              <Image
                src={imageModalSrc}
                alt="تكبير"
                maxH="90vh"
                maxW="100%"
                objectFit="contain"
                borderRadius="md"
                onClick={() => setImageModalOpen(false)}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>

      <LateAccessGrantModal
        isOpen={lateAccessOpen}
        onClose={() => setLateAccessOpen(false)}
        examId={examId}
        examTitle={examMeta?.examTitle || examTitle}
        scope="course"
        students={gradesData}
      />

      <EssayQuestionModal
        isOpen={essayModalOpen}
        onClose={() => setEssayModalOpen(false)}
        examId={examId}
        scope="course"
        onSaved={fetchQuestions}
      />

      <AiQuestionExtractionModal
        isOpen={aiExtractionModalOpen}
        onClose={() => setAiExtractionModalOpen(false)}
        examId={examId}
        examTitle={examMeta?.examTitle}
        examKind="course"
        onImported={fetchQuestions}
      />

      <TeacherExamTour
        isOpen={examTourOpen}
        hasQuestions={questions.length > 0}
        variant="platform"
        onClose={() => setExamTourOpen(false)}
      />
    </Box>
  );
};

export default Exam;
