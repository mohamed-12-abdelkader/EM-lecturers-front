import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Center,
  Image,
  Modal,
  ModalBody,
  ModalContent,
  ModalOverlay,
  Spinner,
  VStack,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { MdArrowBack } from "react-icons/md";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import BrandLoadingScreen from "../../components/loading/BrandLoadingScreen";
import {
  fetchExamAttemptReport,
  startCourseExamAttempt,
  startUnansweredCompletion,
  submitCourseExamAttempt,
  submitUnansweredCompletion,
  autosaveCourseExamAnswers,
  autosaveUnansweredCompletion,
  translateCourseExamStudentError,
} from "../../api/courseExamsApi";
import ExamAttemptResultScreen from "./components/ExamAttemptResultScreen";
import ExamStudentSessionHeader from "./components/ExamStudentSessionHeader";
import ExamTakingActionBar from "./components/ExamTakingActionBar";
import LectureExamStudentQuestionCard from "./components/LectureExamStudentQuestionCard";
import {
  buildExamSubmitAnswers,
  extractExamAttemptId,
  isCourseExamFinishedPayload,
  isCourseExamTakingSession,
  normalizeExamQuestionsFromApi,
  remainingFromEndsAt,
  resolveCourseExamServerTimer,
  savedCourseExamAnswersToMap,
  toPositiveAttemptId,
} from "../../utils/examFlowUtils";
import {
  clearExamProgress,
  clearPersistedAttemptId,
  clearUnansweredCompletionFlag,
  countAnsweredQuestions,
  mergeTimerWithLocalProgress,
  persistAttemptId,
  persistUnansweredCompletionFlag,
  readExamProgress,
  readPersistedAttemptId,
  readUnansweredCompletionFlag,
  resolveResumeQuestionIndex,
  writeExamProgress,
} from "../../utils/examAttemptProgress";
import { normalizeExamAttemptResult } from "../../utils/examAttemptResultUtils";
import useExamTakingProtection, {
  clearExamTakingFlag,
} from "../../Hooks/exam/useExamTakingProtection";

export default function StudentCourseExamPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [studentAnswers, setStudentAnswers] = useState({});
  const [attemptId, setAttemptId] = useState(null);
  const [examMeta, setExamMeta] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [examEndsAt, setExamEndsAt] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [completionMode, setCompletionMode] = useState(
    Boolean(location.state?.completionMode || location.state?.session?.completionMode),
  );
  const completionModeRef = useRef(completionMode);

  useEffect(() => {
    if (!submitResult?.essayNotice || !examId) return undefined;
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
        const report = await fetchExamAttemptReport(examId, token);
        if (stopped || !report) return;
        const attempt = report.attempt || {};
        const essayQuestions = report.essayQuestions || [];
        setSubmitResult((prev) => prev && ({
          ...prev,
          totalGrade: attempt.totalGrade ?? prev.totalGrade,
          maxGrade: attempt.maxGrade ?? prev.maxGrade,
          essayQuestions,
          essayNotice: report.essayNotice || null,
        }));
        if (!essayQuestions.some((item) => item.pending)) clearInterval(timer);
      } catch {
        /* تبقى النتيجة الحالية حتى تنتهي المراجعة */
      }
    }, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [examId, submitResult?.essayNotice]);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalSrc, setImageModalSrc] = useState(null);

  const questionBlockRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const timerExpiredRef = useRef(false);
  const submitInFlightRef = useRef(false);
  const studentAnswersRef = useRef({});
  const currentRef = useRef(0);
  const attemptIdRef = useRef(null);
  const examEndsAtRef = useRef(null);
  const questionsRef = useRef([]);
  const sessionAppliedAtRef = useRef(0);
  const allowTimerSubmitRef = useRef(false);

  const pageBg = useColorModeValue(
    "linear-gradient(180deg, #EBF8FF 0%, #F7FAFC 28%, #EDF2F7 100%)",
    "gray.900"
  );

  const persistProgress = useCallback((overrides = {}) => {
    const id = toPositiveAttemptId(attemptIdRef.current);
    if (!examId || !id || submitResult) return;
    writeExamProgress(examId, id, {
      answers: overrides.answers ?? studentAnswersRef.current,
      current: overrides.current ?? currentRef.current,
      endsAt: overrides.endsAt ?? examEndsAtRef.current,
      startedAt: overrides.startedAt ?? examMeta?.startedAt ?? null,
    });
  }, [examId, examMeta?.startedAt, submitResult]);

  const isTakingExam =
    !submitResult && !loading && !error && questions.length > 0 && Boolean(attemptId);

  useExamTakingProtection({
    enabled: isTakingExam,
    onPersist: () => persistProgress(),
  });

  useEffect(() => {
    if (submitResult) clearExamTakingFlag();
  }, [submitResult]);

  const applySession = useCallback((session = {}) => {
    if (isCourseExamFinishedPayload(session)) {
      setSubmitResult(session);
      return { remaining: 0, finished: true };
    }
    if (!isCourseExamTakingSession(session)) {
      throw new Error("لم يتم تحميل أسئلة الامتحان");
    }

    const resolvedAttemptId =
      extractExamAttemptId(session, examId) || toPositiveAttemptId(session.attemptId);
    const normalizedQuestions = normalizeExamQuestionsFromApi(session.questions || []);
    if (!resolvedAttemptId || !normalizedQuestions.length) {
      throw new Error("لم يتم تحميل أسئلة الامتحان");
    }

    persistAttemptId(examId, resolvedAttemptId);
    const localProgress = readExamProgress(examId, resolvedAttemptId);
    const startedAt = session.startedAt || session.started_at || localProgress?.startedAt || null;
    const durationMinutes = session.durationMinutes ?? session.duration_minutes ?? null;
    const durationUnlimited = Boolean(
      session.durationUnlimited ??
        session.duration_unlimited ??
        (durationMinutes == null || Number(durationMinutes) <= 0),
    );
    const isNewAttempt = session.resumed === false;
    const serverAnswers = savedCourseExamAnswersToMap(
      session.savedAnswers || session.saved_answers,
    );
    const localAnswers =
      !isNewAttempt && localProgress?.answers && typeof localProgress.answers === "object"
        ? localProgress.answers
        : {};
    const restoredAnswers = { ...serverAnswers, ...localAnswers };
    const serverTimer = resolveCourseExamServerTimer(session, {
      isNewAttempt,
      durationMinutes,
      durationUnlimited,
    });
    const { endsAt, remaining } = mergeTimerWithLocalProgress(serverTimer, localProgress, {
      allowLocal: !isNewAttempt,
    });

    const resumeIndex = isNewAttempt
      ? 0
      : resolveResumeQuestionIndex(localProgress, normalizedQuestions, restoredAnswers);

    attemptIdRef.current = resolvedAttemptId;
    studentAnswersRef.current = restoredAnswers;
    currentRef.current = resumeIndex;
    examEndsAtRef.current = endsAt;
    questionsRef.current = normalizedQuestions;
    submitInFlightRef.current = false;
    timerExpiredRef.current = false;
    allowTimerSubmitRef.current = remaining != null;
    sessionAppliedAtRef.current = Date.now();

    setSubmitResult(null);
    setAttemptId(resolvedAttemptId);
    setQuestions(normalizedQuestions);
    setStudentAnswers(restoredAnswers);
    setCurrent(resumeIndex);
    setExamEndsAt(endsAt);
    setRemainingSeconds(remaining);
    const isCompletion = Boolean(
      session.completionMode ?? session.completion_mode ?? location.state?.completionMode,
    );
    completionModeRef.current = isCompletion;
    setCompletionMode(isCompletion);
    if (isCompletion) persistUnansweredCompletionFlag(examId);
    else clearUnansweredCompletionFlag(examId);

    setExamMeta({
      examTitle: session.examTitle || session.exam_title || "",
      durationMinutes,
      durationUnlimited,
      questionsCount: session.questionsCount || normalizedQuestions.length,
      startedAt,
      timingMode: session.timingMode || session.timing_mode || null,
      scheduleEndAt:
        session.scheduleEndAt ||
        session.schedule_end_at ||
        session.attemptExpiresAt ||
        session.attempt_expires_at ||
        null,
      courseId: session.courseId || session.course_id || location.state?.courseId || null,
      completionMode: isCompletion,
      baseObtainedGrade:
        session.baseObtainedGrade ?? session.base_obtained_grade ?? null,
    });
    writeExamProgress(examId, resolvedAttemptId, {
      answers: restoredAnswers,
      current: resumeIndex,
      endsAt,
      startedAt,
    });
    return { remaining, finished: false };
  }, [examId, location.state?.completionMode, location.state?.courseId]);

  useEffect(() => {
    completionModeRef.current = completionMode;
  }, [completionMode]);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) {
        setError("يجب تسجيل الدخول كطالب لبدء الامتحان.");
        setLoading(false);
        return;
      }

      try {
        const fromNav = location.state?.session;
        const wantCompletion =
          Boolean(location.state?.completionMode) ||
          Boolean(fromNav?.completionMode || fromNav?.completion_mode) ||
          readUnansweredCompletionFlag(examId);

        if (isCourseExamTakingSession(fromNav) || isCourseExamFinishedPayload(fromNav)) {
          if (cancelled) return;
          applySession({
            ...fromNav,
            courseId: location.state?.courseId || fromNav.courseId || fromNav.course_id,
            completionMode: wantCompletion || fromNav.completionMode || fromNav.completion_mode,
          });
        } else if (wantCompletion) {
          const session = await startUnansweredCompletion(examId, token);
          if (cancelled) return;
          applySession({
            ...session,
            courseId: location.state?.courseId || session.courseId || session.course_id,
            completionMode: true,
          });
        } else if (readPersistedAttemptId(examId)) {
          const session = await startCourseExamAttempt(examId, token);
          if (cancelled) return;
          applySession({
            ...session,
            courseId: location.state?.courseId || session.courseId || session.course_id,
          });
        } else if (location.state?.fromPublic) {
          setError("ابدأ الامتحان من صفحة الامتحانات العامة.");
        } else {
          setError("ابدأ الامتحان من صفحة الكورس. لا يمكن بدء محاولة جديدة من هنا.");
        }
      } catch (err) {
        if (cancelled) return;
        const previous = err?.response?.data?.previousAttempt;
        if (previous) {
          clearPersistedAttemptId(examId);
          clearUnansweredCompletionFlag(examId);
          clearExamTakingFlag();
          setSubmitResult(previous);
          setError(null);
        } else {
          setError(translateCourseExamStudentError(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, [examId, applySession, location.state]);

  useEffect(() => {
    studentAnswersRef.current = studentAnswers;
  }, [studentAnswers]);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  useEffect(() => {
    examEndsAtRef.current = examEndsAt;
  }, [examEndsAt]);

  useEffect(() => {
    if (submitResult || !questions.length) return;
    persistProgress();
  }, [studentAnswers, current, examEndsAt, persistProgress, questions.length, submitResult]);

  useEffect(() => {
    if (submitResult || !questions.length) return undefined;
    questionBlockRef.current?.scrollIntoView({ behavior: "auto", block: "nearest" });
    return undefined;
  }, [current, questions.length, submitResult]);

  const handleSubmitExam = useCallback(async (autoSubmit = false) => {
    if (submitInFlightRef.current || submitResult) return;

    const activeQuestions = questionsRef.current || [];
    const answers = studentAnswersRef.current || {};
    if (!autoSubmit) {
      const answered = countAnsweredQuestions(activeQuestions, answers);
      if (!activeQuestions.length || answered < activeQuestions.length) {
        toast({
          title: "لا يمكن التسليم بعد",
          description: `يجب الإجابة على كل الأسئلة أولاً (${answered}/${activeQuestions.length}).`,
          status: "warning",
        });
        return;
      }
    }

    const token = localStorage.getItem("token");
    const id = toPositiveAttemptId(attemptIdRef.current);
    if (!token || !id) {
      toast({
        title: "تعذر تسليم الامتحان",
        description: "لا توجد محاولة نشطة.",
        status: "error",
      });
      return;
    }

    submitInFlightRef.current = true;
    setSubmitLoading(true);
    try {
      const isCompletion = completionModeRef.current;
      const result = isCompletion
        ? await submitUnansweredCompletion(examId, token, {
            attemptId: id,
            answers: buildExamSubmitAnswers(answers),
          })
        : await submitCourseExamAttempt(examId, token, {
            attemptId: id,
            answers: buildExamSubmitAnswers(answers),
          });
      setSubmitResult(result);
      setExamEndsAt(null);
      examEndsAtRef.current = null;
      clearExamProgress(examId, id);
      clearPersistedAttemptId(examId);
      clearUnansweredCompletionFlag(examId);
      clearExamTakingFlag();
      if (autoSubmit || result?.timedOut) {
        toast({
          title: result?.timedOut ? "انتهى الوقت" : "تم التسليم تلقائياً",
          description: `الدرجة: ${result.totalGrade}/${result.maxGrade}`,
          status: "warning",
        });
      } else {
        toast({
          title: isCompletion
            ? "تم استكمال الأسئلة المتروكة"
            : "تم تسليم الامتحان",
          description: `الدرجة: ${result.totalGrade}/${result.maxGrade}`,
          status: "success",
        });
      }
    } catch (err) {
      toast({
        title: "فشل تسليم الامتحان",
        description: translateCourseExamStudentError(err, "حدث خطأ غير متوقع"),
        status: "error",
      });
    } finally {
      setSubmitLoading(false);
      submitInFlightRef.current = false;
    }
  }, [examId, submitResult, toast]);

  const doAutosave = useCallback(async () => {
    if (submitInFlightRef.current || submitResult) return;
    const token = localStorage.getItem("token");
    const id = toPositiveAttemptId(attemptIdRef.current);
    if (!token || !id || !examId) return;
    try {
      const isCompletion = completionModeRef.current;
      const result = isCompletion
        ? await autosaveUnansweredCompletion(examId, token, {
            attemptId: id,
            answers: buildExamSubmitAnswers(studentAnswersRef.current),
          })
        : await autosaveCourseExamAnswers(examId, token, {
            attemptId: id,
            answers: buildExamSubmitAnswers(studentAnswersRef.current),
          });
      if (isCourseExamFinishedPayload(result)) {
        setSubmitResult(result);
        setExamEndsAt(null);
        examEndsAtRef.current = null;
        clearExamProgress(examId, id);
        clearPersistedAttemptId(examId);
        clearUnansweredCompletionFlag(examId);
        clearExamTakingFlag();
        return;
      }
      if (
        !isCompletion &&
        (result?.remainingSeconds != null ||
          result?.attemptExpiresAt ||
          result?.attempt_expires_at)
      ) {
        const { endsAt, remaining } = resolveCourseExamServerTimer(result);
        examEndsAtRef.current = endsAt;
        setExamEndsAt(endsAt);
        setRemainingSeconds(remaining);
        persistProgress({ endsAt });
      }
    } catch {
      /* silent — next interval retries */
    }
  }, [examId, submitResult]);

  useEffect(() => {
    if (submitResult || !questions.length) return undefined;
    const intervalId = setInterval(doAutosave, 18000);
    return () => clearInterval(intervalId);
  }, [doAutosave, questions.length, submitResult]);

  useEffect(() => {
    return () => {
      if (!submitInFlightRef.current && attemptIdRef.current) {
        doAutosave();
      }
    };
  }, [doAutosave]);

  useEffect(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (submitResult || examEndsAt == null) return undefined;

    const tick = () => {
      const left = remainingFromEndsAt(examEndsAtRef.current) ?? 0;
      setRemainingSeconds(left);
      if (left > 0 || timerExpiredRef.current || submitInFlightRef.current) return;
      if (!allowTimerSubmitRef.current) return;
      const appliedAgo = Date.now() - (sessionAppliedAtRef.current || 0);
      if (appliedAgo < 800) return;
      timerExpiredRef.current = true;
      toast({ title: "انتهى الوقت!", description: "يتم تسليم الامتحان تلقائياً.", status: "warning" });
      handleSubmitExam(true);
    };

    tick();
    timerIntervalRef.current = setInterval(tick, 1000);
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [examEndsAt, submitResult, handleSubmitExam, toast]);

  const goToQuestion = (index) => {
    if (submitResult || index < 0 || index >= questions.length) return;
    setCurrent(index);
    persistProgress({ current: index });
  };

  const handleStudentChoice = (questionId, selectedAnswer) => {
    if (submitResult) return;
    setStudentAnswers((prev) => {
      const next = { ...prev, [questionId]: selectedAnswer };
      studentAnswersRef.current = next;
      persistProgress({ answers: next });
      return next;
    });
    doAutosave();
  };

  const goToCourseExams = () => {
    if (location.state?.fromPublic) {
      navigate("/student-public-exams");
      return;
    }
    const courseId = examMeta?.courseId || location.state?.courseId;
    if (courseId) {
      navigate(`/CourseDetailsPage/${courseId}?section=exams`);
      return;
    }
    navigate(-1);
  };

  if (loading) return <BrandLoadingScreen />;

  if (submitResult) {
    return (
      <ExamAttemptResultScreen
        result={normalizeExamAttemptResult(submitResult)}
        examTitle={examMeta?.examTitle}
        pageBg={pageBg}
        compactTop
        onBack={goToCourseExams}
        onZoomImage={(src) => {
          setImageModalSrc(src);
          setImageModalOpen(true);
        }}
      />
    );
  }

  if (error) {
    return (
      <Box maxW="2xl" mx="auto" py={10} px={4} minH="100dvh">
        <VStack spacing={6}>
          <Alert status="info" borderRadius="md" w="full">
            <AlertIcon />
            {error}
          </Alert>
          <Button leftIcon={<MdArrowBack />} onClick={goToCourseExams}>
            العودة لصفحة الكورس
          </Button>
        </VStack>
      </Box>
    );
  }

  const answeredCount = countAnsweredQuestions(questions, studentAnswers);
  const allAnswered = questions.length > 0 && answeredCount === questions.length;
  const currentQuestion = questions[current];

  return (
    <Box
      bg={pageBg}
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
        examTitle={
          completionMode
            ? `استكمال الأسئلة المتروكة — ${examMeta?.examTitle || "امتحان شامل"}`
            : examMeta?.examTitle || "امتحان شامل"
        }
        currentIndex={current}
        totalQuestions={questions.length}
        answeredCount={answeredCount}
        remainingSeconds={completionMode ? null : remainingSeconds}
        timingMode={completionMode ? null : examMeta?.timingMode || null}
        scheduleEndAt={completionMode ? null : examMeta?.scheduleEndAt || examEndsAt}
        questions={questions}
        studentAnswers={studentAnswers}
        onBack={goToCourseExams}
        onGoToQuestion={goToQuestion}
        backDisabled={submitLoading}
        hasActiveAttempt
      />

      {currentQuestion ? (
        <>
          <Box
            flex="1"
            minH={0}
            overflowY="auto"
            px={{ base: 3, md: 5 }}
            pt={{ base: 2, md: 3 }}
            pb={{ base: allAnswered ? "148px" : "112px", md: allAnswered ? "140px" : "104px" }}
            maxW="4xl"
            w="full"
            mx="auto"
          >
            <Box ref={questionBlockRef}>
              <LectureExamStudentQuestionCard
                key={currentQuestion.id}
                question={currentQuestion}
                questionIndex={current}
                totalQuestions={questions.length}
                selectedLetter={studentAnswers[currentQuestion.id]}
                onSelectLetter={handleStudentChoice}
                compactHeader
                onZoomImage={(src) => {
                  setImageModalSrc(src);
                  setImageModalOpen(true);
                }}
              />
            </Box>
          </Box>

          <ExamTakingActionBar
            currentIndex={current}
            totalQuestions={questions.length}
            answeredCount={answeredCount}
            allAnswered={allAnswered}
            submitLoading={submitLoading}
            onPrev={() => goToQuestion(current - 1)}
            onNext={() => goToQuestion(current + 1)}
            onSubmit={() => handleSubmitExam(false)}
          />
        </>
      ) : (
        <Center py={16} flex="1">
          <Spinner />
        </Center>
      )}

      <Modal isOpen={imageModalOpen} onClose={() => setImageModalOpen(false)} size="full" isCentered>
        <ModalOverlay bg="blackAlpha.800" />
        <ModalContent bg="transparent" boxShadow="none" maxW="100vw">
          <ModalBody display="flex" alignItems="center" justifyContent="center" p={4}>
            {imageModalSrc && (
              <Image
                src={imageModalSrc}
                alt="تكبير"
                maxH="90vh"
                maxW="100%"
                objectFit="contain"
                onClick={() => setImageModalOpen(false)}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}
