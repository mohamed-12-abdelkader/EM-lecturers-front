import React, { useState, useEffect } from "react";
import { VStack, Heading, Center, Spinner, Text, Icon, SimpleGrid, Box, HStack, Image, Button, useToast, Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton, FormControl, FormLabel, Input, NumberInput, NumberInputField, AlertDialog, AlertDialogOverlay, AlertDialogContent, AlertDialogHeader, AlertDialogBody, AlertDialogFooter, IconButton, Tooltip, Flex, useColorModeValue, Badge, InputGroup, InputRightElement, Switch, Divider, Tabs, TabList, TabPanels, Tab, TabPanel, RadioGroup, Radio, Textarea } from "@chakra-ui/react";
import { FaGraduationCap, FaLightbulb, FaBookOpen, FaClock, FaStar, FaEdit, FaTrash, FaPlus, FaEye, FaEyeSlash, FaRegFileAlt, FaCog, FaTimes, FaCheck, FaCamera, FaChartBar, FaUserPlus, FaAlignLeft } from "react-icons/fa";
import baseUrl from "../../../api/baseUrl";
import EssayQuestionModal from "../../../components/exam/EssayQuestionModal";
import { Link, useNavigate } from "react-router-dom";
import {
  TOUR_CLOSE_CREATE_EXAM,
  TOUR_OPEN_CREATE_EXAM,
} from "../../../utils/teacherCoursePageTour";
import {
  fromDateTimeLocalValue,
  formatCourseExamDurationLabel,
  getAnswersVisibilityInfo,
  getCourseExamAvailabilityStatus,
  getStudentExamCta,
  formatAttemptLimitLabel,
  hasCompletedCourseExamAttempt,
  hasExhaustedCourseExamAttempts,
  normalizeCourseLevelExam,
  parseDateSafe,
  toDateTimeLocalValue,
} from "../../../utils/courseLevelExamUtils";
import {
  getQuestionDisplayModeLabel,
  isCourseExamFinishedPayload,
  isCourseExamTakingSession,
  QUESTION_DISPLAY_MODES,
  normalizeQuestionDisplayMode,
} from "../../../utils/examFlowUtils";
import QuestionDisplayModeFields from "../../../components/exam/QuestionDisplayModeFields";
import ExamStudentSettingsFields, {
  inferAnswersReleaseMode,
} from "../../../components/exam/ExamStudentSettingsFields";
import ExamTimingAndAudienceFields, {
  validateExamTimingAndAudience,
} from "../../../components/exam/ExamTimingAndAudienceFields";
import {
  startCourseExamAttempt,
  startUnansweredCompletion,
  translateCourseExamStudentError,
} from "../../../api/courseExamsApi";
import {
  fetchTeacherParentExams,
  sendMissingTeacherParentExam,
  setTeacherParentExamEnabled,
} from "../../../api/whatsappTeacherApi";
import {
  clearPersistedAttemptId,
  persistAttemptId,
  persistUnansweredCompletionFlag,
} from "../../../utils/examAttemptProgress";
import { recalculateCourseExamScores } from "../../../api/teacherPointsApi";
import LateAccessGrantModal from "../../exam/components/LateAccessGrantModal";

const initialExamFormState = {
  title: "",
  questions_count: "",
  question_display_mode: QUESTION_DISPLAY_MODES.ORDERED,
  duration_minutes: "",
  duration_unlimited: false,
  timing_mode: "relative",
  audience_type: "all",
  group_ids: [],
  is_visible_to_students: true,
  available_from: "",
  visibility_end_date: "",
  answers_release_mode: "immediate",
  show_answers_immediately: true,
  show_answers_after_hours: 24,
  answers_visible_at: "",
  is_active: true,
  attempt_limit: "",
  points_enabled: true,
  points_attempt_mode: "first",
  allow_unanswered_completion: false,
  notify_parents: true,
};

const POINTS_ATTEMPT_MODE_OPTIONS = [
  {
    value: "first",
    label: "المحاولة الأولى",
    hint: "تُحسب النقاط من أول محاولة مُسلَّمة فقط.",
  },
  {
    value: "last",
    label: "المحاولة الأخيرة",
    hint: "تُحسب النقاط من آخر محاولة قام بها الطالب.",
  },
  {
    value: "highest",
    label: "أعلى محاولة",
    hint: "تُحسب النقاط من أفضل درجة بين كل المحاولات.",
  },
  {
    value: "second",
    label: "المحاولة الثانية",
    hint: "تُحسب من المحاولة الثانية؛ إن لم توجد تُستخدم آخر محاولة متاحة.",
  },
];

function ExamPointsSettingsFields({
  formData,
  onPatch,
  isDisabled = false,
  onRecalculateNow,
  recalculating = false,
}) {
  const enabled = formData.points_enabled !== false;
  return (
    <VStack spacing={3} align="stretch">
      <ExamSwitchRow
        label="احتساب نقاط لهذا الامتحان"
        hint="عند الإغلاق لن يحصل الطلاب على نقاط من هذا الامتحان الشامل"
        colorScheme="purple"
        isChecked={enabled}
        isDisabled={isDisabled}
        onChange={(e) =>
          onPatch({
            points_enabled: e.target.checked,
            points_attempt_mode: formData.points_attempt_mode || "first",
          })
        }
      />
      {enabled ? (
        <FormControl isDisabled={isDisabled}>
          <FormLabel fontSize="sm" fontWeight="600">
            المحاولة المعتمدة للنقاط
          </FormLabel>
          <RadioGroup
            value={formData.points_attempt_mode || "first"}
            onChange={(value) => onPatch({ points_attempt_mode: value })}
          >
            <VStack align="stretch" spacing={2}>
              {POINTS_ATTEMPT_MODE_OPTIONS.map((opt) => (
                <Box
                  key={opt.value}
                  borderWidth="1px"
                  borderRadius="lg"
                  px={3}
                  py={2}
                  borderColor={
                    (formData.points_attempt_mode || "first") === opt.value
                      ? "purple.300"
                      : "gray.200"
                  }
                  bg={
                    (formData.points_attempt_mode || "first") === opt.value
                      ? "purple.50"
                      : "transparent"
                  }
                >
                  <Radio value={opt.value} colorScheme="purple">
                    <Text fontWeight="600" fontSize="sm">
                      {opt.label}
                    </Text>
                  </Radio>
                  <Text fontSize="xs" color="gray.500" mt={1} ms={6}>
                    {opt.hint}
                  </Text>
                </Box>
              ))}
            </VStack>
          </RadioGroup>
          <Text mt={2} fontSize="xs" color="purple.600">
            عند الحفظ يتم إعادة احتساب نقاط الطلاب على هذا الامتحان حسب الطريقة المختارة
          </Text>
          {typeof onRecalculateNow === "function" ? (
            <Button
              mt={2}
              size="sm"
              colorScheme="purple"
              variant="outline"
              onClick={onRecalculateNow}
              isLoading={recalculating}
              loadingText="جاري إعادة الاحتساب..."
              isDisabled={isDisabled}
            >
              إعادة احتساب نقاط الطلاب الآن
            </Button>
          ) : null}
        </FormControl>
      ) : null}
      <ExamSwitchRow
        label="السماح باستكمال الأسئلة المتروكة"
        hint="بعد انتهاء الامتحان، يمكن للطالب الذي سلّم مع أسئلة متروكة الدخول لحلها فقط وتُضاف درجتها على درجته السابقة"
        colorScheme="orange"
        isChecked={Boolean(formData.allow_unanswered_completion)}
        isDisabled={isDisabled}
        onChange={(e) =>
          onPatch({ allow_unanswered_completion: e.target.checked })
        }
      />
    </VStack>
  );
}

const validateExamFlowSettings = (payload) => {
  if (payload.answers_release_mode === "scheduled" && !payload.answers_visible_at) {
    return "يرجى تحديد موعد إظهار الإجابات.";
  }
  if (payload.answers_release_mode === "after_end" && !payload.visibility_end_date) {
    return "حدد تاريخ انتهاء الامتحان لإظهار الإجابات بعده.";
  }
  return null;
};

const normalizeExamPayload = (payload) => {
  const normalized = {
    ...payload,
    questions_count:
      payload.questions_count === "" ? undefined : Number(payload.questions_count),
    duration_minutes:
      payload.duration_unlimited ||
      payload.duration_minutes === "" ||
      payload.duration_minutes == null ||
      Number(payload.duration_minutes) <= 0
        ? null
        : Number(payload.duration_minutes),
    attempt_limit:
      payload.attempt_limit === "" ? undefined : Number(payload.attempt_limit),
  };

  // إزالة الحقول الفارغة — أبقِ duration_minutes: null (= بدون حد زمني)
  Object.keys(normalized).forEach((key) => {
    if (key === "duration_minutes" && normalized[key] === null) return;
    if (key === "group_ids") return;
    if (key === "timing_mode" || key === "audience_type") return;
    if (
      key === "points_enabled" ||
      key === "points_attempt_mode" ||
      key === "allow_unanswered_completion"
    ) {
      return;
    }
    if (key === "duration_unlimited") {
      delete normalized[key];
      return;
    }
    if (normalized[key] === "" || normalized[key] === null) {
      delete normalized[key];
    }
  });

  return normalized;
};

// API الجديد يستخدم JSON فقط، لا FormData
const buildExamPayload = (payload) => {
  const jsonPayload = {};

  // إضافة courseId أولاً (مطلوب)
  if (payload.courseId !== undefined) jsonPayload.courseId = payload.courseId;
  if (payload.course_id !== undefined) jsonPayload.courseId = payload.course_id;

  // تحويل الحقول إلى camelCase أو snake_case حسب ما يدعمه API
  if (payload.title !== undefined) jsonPayload.title = payload.title;
  if (payload.questions_count !== undefined) jsonPayload.questionsCount = payload.questions_count;
  if (payload.question_display_mode !== undefined) {
    jsonPayload.questionDisplayMode = normalizeQuestionDisplayMode(payload.question_display_mode);
  }
  if (payload.duration_minutes !== undefined) jsonPayload.durationMinutes = payload.duration_minutes;
  if (payload.timing_mode !== undefined) jsonPayload.timingMode = payload.timing_mode;
  if (payload.audience_type !== undefined) jsonPayload.audienceType = payload.audience_type;
  if (payload.group_ids !== undefined) jsonPayload.groupIds = payload.group_ids;
  if (payload.is_visible_to_students !== undefined) jsonPayload.isVisibleToStudents = payload.is_visible_to_students;
  if (payload.available_from !== undefined && payload.available_from !== "") {
    jsonPayload.availableFrom = payload.available_from;
  }
  if (payload.visibility_end_date !== undefined && payload.visibility_end_date !== "") {
    jsonPayload.visibilityEndDate = payload.visibility_end_date;
  }
  if (payload.answers_release_mode !== undefined) jsonPayload.answersReleaseMode = payload.answers_release_mode;
  if (payload.show_answers_immediately !== undefined) jsonPayload.showAnswersImmediately = payload.show_answers_immediately;
  if (payload.show_answers_after_hours !== undefined) {
    jsonPayload.showAnswersAfterHours = payload.show_answers_after_hours;
  }
  if (payload.answers_visible_at !== undefined && payload.answers_visible_at !== "") {
    jsonPayload.answersVisibleAt = payload.answers_visible_at;
  }
  if (payload.is_active !== undefined) jsonPayload.isActive = payload.is_active;
  if (payload.attempt_limit !== undefined) jsonPayload.attemptLimit = payload.attempt_limit;
  if (payload.points_enabled !== undefined) jsonPayload.pointsEnabled = payload.points_enabled;
  if (payload.points_attempt_mode !== undefined) {
    jsonPayload.pointsAttemptMode = payload.points_attempt_mode;
  }
  if (payload.allow_unanswered_completion !== undefined) {
    jsonPayload.allowUnansweredCompletion = Boolean(payload.allow_unanswered_completion);
  }

  return jsonPayload;
};

function DurationMinutesFields({ minutes, unlimited, onChange, isDisabled }) {
  return (
    <FormControl>
      <FormLabel fontSize="sm" fontWeight="600">
        مدة الامتحان
      </FormLabel>
      <HStack mb={2} spacing={3}>
        <Switch
          colorScheme="blue"
          isChecked={unlimited}
          isDisabled={isDisabled}
          onChange={(e) =>
            onChange({
              duration_unlimited: e.target.checked,
              duration_minutes: e.target.checked ? minutes : minutes || "60",
            })
          }
        />
        <Text fontSize="sm">بدون حد زمني</Text>
      </HStack>
      {!unlimited && (
        <Input
          type="number"
          min={1}
          value={minutes}
          onChange={(e) => onChange({ duration_minutes: e.target.value, duration_unlimited: false })}
          placeholder="60"
          borderRadius="lg"
          isDisabled={isDisabled}
        />
      )}
      <Text fontSize="xs" color="gray.500" mt={1}>
        بدون حد زمني يبقى مفتوحاً حتى تاريخ انتهاء الامتحان أو تسليم الطالب.
      </Text>
    </FormControl>
  );
}

/** كارت امتحان شامل — متوافق مع course-level-exams.md */
const ExamModalSection = ({ icon, title, accent = "blue", children }) => {
  const border = useColorModeValue("gray.200", "gray.600");
  const bg = useColorModeValue("white", "gray.750");
  const titleColor = useColorModeValue("gray.800", "white");

  return (
    <Box borderWidth="1px" borderColor={border} borderRadius="xl" bg={bg} overflow="hidden">
      <HStack
        spacing={2.5}
        px={4}
        py={2.5}
        borderBottomWidth="1px"
        borderColor={border}
        bg={useColorModeValue(`${accent}.50`, "whiteAlpha.50")}
      >
        <Center w={7} h={7} borderRadius="lg" bg={`${accent}.500`} color="white">
          <Icon as={icon} boxSize={3.5} />
        </Center>
        <Text fontWeight="700" fontSize="sm" color={titleColor}>
          {title}
        </Text>
      </HStack>
      <Box px={4} py={4}>
        {children}
      </Box>
    </Box>
  );
};

/** صف Switch بعنوان ووصف — أوضح من FormControl الأفقي */
const ExamSwitchRow = ({
  label,
  hint,
  isChecked,
  onChange,
  colorScheme = "blue",
  isDisabled = false,
}) => {
  const border = useColorModeValue("gray.200", "gray.600");
  const titleColor = useColorModeValue("gray.800", "white");
  const hintColor = useColorModeValue("gray.500", "gray.400");

  return (
    <Flex
      align="center"
      justify="space-between"
      gap={3}
      borderWidth="1px"
      borderColor={border}
      borderRadius="lg"
      px={3.5}
      py={3}
      opacity={isDisabled ? 0.6 : 1}
    >
      <Box minW={0}>
        <Text fontWeight="600" fontSize="sm" color={titleColor}>
          {label}
        </Text>
        {hint ? (
          <Text fontSize="xs" color={hintColor} mt={0.5}>
            {hint}
          </Text>
        ) : null}
      </Box>
      <Switch
        colorScheme={colorScheme}
        isChecked={isChecked}
        isDisabled={isDisabled}
        onChange={onChange}
      />
    </Flex>
  );
};

/** كارت امتحان شامل — تصميم بسيط وإبداعي */
const ExamCard = ({
  exam: rawExam,
  isTeacher,
  courseId,
  formatDate,
  actionLoading,
  onToggleVisibility,
  onAddQuestions,
  onAddImageQuestions,
  onEdit,
  onDelete,
  onLateAccess,
  onAddEssay,
  onRefresh,
}) => {
  const exam = normalizeCourseLevelExam(rawExam) || rawExam;
  const navigate = useNavigate();
  const toast = useToast();
  const [startingExam, setStartingExam] = useState(false);
  const [sendingParents, setSendingParents] = useState(false);
  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("blackAlpha.100", "whiteAlpha.150");
  const titleColor = useColorModeValue("slate.800", "white");
  const muted = useColorModeValue("slate.500", "gray.400");
  const metaBg = useColorModeValue("slate.50", "whiteAlpha.50");
  const availability = getCourseExamAvailabilityStatus(exam);
  const answersInfo = getAnswersVisibilityInfo(exam);
  const studentCta = getStudentExamCta(exam);
  const visible = !!exam.is_visible_to_students;
  const visibilityEnd = parseDateSafe(exam.visibility_end_date);
  const accent = availability.colorScheme === "green" ? "#3182CE" : "#DD6B20";

  const metaChips = [
    {
      key: "q",
      icon: FaBookOpen,
      text: exam.questions_count != null ? `${exam.questions_count} سؤال` : "—",
    },
    {
      key: "d",
      icon: FaClock,
      text: formatCourseExamDurationLabel(exam),
    },
    {
      key: "a",
      icon: FaStar,
      text: formatAttemptLimitLabel(exam, { isTeacher }),
    },
    ...(isTeacher && exam.audience_type === "groups"
      ? [
          {
            key: "g",
            icon: FaGraduationCap,
            text: `${Array.isArray(exam.group_ids) ? exam.group_ids.length : 0} مجموعة`,
          },
        ]
      : []),
  ];

  const handleStudentStart = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast({
        title: "تعذر بدء الامتحان",
        description: "يجب تسجيل الدخول كطالب لبدء الامتحان.",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
      return;
    }

    const completionMode = studentCta.kind === "complete_unanswered";
    setStartingExam(true);
    try {
      const session = completionMode
        ? await startUnansweredCompletion(exam.id, token)
        : await startCourseExamAttempt(exam.id, token);
      if (session?.attemptId) persistAttemptId(exam.id, session.attemptId);
      if (completionMode) persistUnansweredCompletionFlag(exam.id);
      if (
        !isCourseExamTakingSession(session) &&
        !isCourseExamFinishedPayload(session)
      ) {
        throw new Error("لم يتم تحميل أسئلة الامتحان");
      }
      navigate(`/exam/${exam.id}/take`, {
        state: {
          session,
          courseId: courseId || exam.course_id || exam.courseId || null,
          completionMode,
        },
      });
    } catch (err) {
      const previous = err?.response?.data?.previousAttempt;
      // Attempt already finished — clear stale local resume markers and refresh CTA.
      clearPersistedAttemptId(exam.id);
      if (typeof onRefresh === "function") onRefresh();
      if (previous && !completionMode) {
        navigate(`/exam/${exam.id}/take`, {
          state: {
            session: previous,
            courseId: courseId || exam.course_id || exam.courseId || null,
            alreadyFinished: true,
          },
        });
        return;
      }
      toast({
        title: completionMode
          ? "تعذر استكمال الأسئلة المتروكة"
          : "تعذر بدء الامتحان",
        description: translateCourseExamStudentError(err),
        status: "error",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setStartingExam(false);
    }
  };

  const primaryButton = (() => {
    if (isTeacher) {
      return (
        <Link to={`/exam/${exam.id}`} style={{ display: "block", textDecoration: "none" }}>
          <Button
            w="full"
            bg="#3182CE"
            color="white"
            borderRadius="xl"
            fontWeight="700"
            size="md"
            h="44px"
            leftIcon={<Icon as={FaGraduationCap} />}
            _hover={{ bg: "blue.600" }}
          >
            إدارة الامتحان
          </Button>
        </Link>
      );
    }
    if (studentCta.kind === "start" || studentCta.kind === "complete_unanswered") {
      return (
        <>
          <Button
            w="full"
            bg={studentCta.kind === "complete_unanswered" ? "orange.500" : "#3182CE"}
            color="white"
            borderRadius="xl"
            fontWeight="700"
            size="md"
            h="44px"
            leftIcon={<Icon as={FaGraduationCap} />}
            onClick={handleStudentStart}
            isLoading={startingExam}
            loadingText={
              studentCta.kind === "complete_unanswered"
                ? "جاري التحميل..."
                : "جاري بدء الامتحان..."
            }
            _hover={{
              bg: studentCta.kind === "complete_unanswered" ? "orange.600" : "blue.600",
            }}
          >
            {studentCta.label}
          </Button>
          {hasCompletedCourseExamAttempt(exam) ? (
            <Button
              as={Link}
              to={`/exam/${exam.id}/report`}
              state={{ courseId: courseId || exam.course_id || exam.courseId || null }}
              w="full"
              mt={2}
              size="sm"
              variant="ghost"
              colorScheme="teal"
              borderRadius="xl"
              leftIcon={<Icon as={FaChartBar} />}
            >
              عرض التقرير
            </Button>
          ) : null}
        </>
      );
    }
    if (studentCta.kind === "report" && !studentCta.disabled) {
      return (
        <Link
          to={`/exam/${exam.id}/report`}
          state={{ courseId: courseId || exam.course_id || exam.courseId || null }}
          style={{ display: "block", textDecoration: "none" }}
        >
          <Button
            w="full"
            bg="teal.500"
            color="white"
            borderRadius="xl"
            fontWeight="700"
            size="md"
            h="44px"
            leftIcon={<Icon as={FaChartBar} />}
            _hover={{ bg: "teal.600" }}
          >
            {studentCta.label}
          </Button>
        </Link>
      );
    }
    return (
      <Button
        w="full"
        colorScheme="gray"
        borderRadius="xl"
        fontWeight="700"
        size="md"
        h="44px"
        leftIcon={<Icon as={FaGraduationCap} />}
        isDisabled
      >
        {studentCta.label}
      </Button>
    );
  })();

  return (
    <Box
      bg={cardBg}
      borderWidth="1px"
      borderColor={border}
      borderRadius="2xl"
      overflow="hidden"
      display="flex"
      flexDirection="column"
      position="relative"
      transition="all 0.22s ease"
      boxShadow="0 10px 28px -20px rgba(15,23,42,0.35)"
      _hover={{
        borderColor: "blue.200",
        boxShadow: "0 16px 36px -18px rgba(49,130,206,0.28)",
        transform: "translateY(-3px)",
      }}
    >
      <Box h="3px" bgGradient="linear(to-l, #3182CE, #DD6B20)" />
      <Box
        position="absolute"
        insetY={0}
        right={0}
        w="4px"
        bg={accent}
        opacity={0.85}
        aria-hidden
      />

      <Flex align="flex-start" gap={3} px={4} pt={4} pe={5}>
        <Center
          w="42px"
          h="42px"
          borderRadius="xl"
          bg="#3182CE"
          color="white"
          flexShrink={0}
        >
          <Icon as={FaGraduationCap} boxSize={4} />
        </Center>
        <Box minW={0} flex={1}>
          <Text
            fontWeight="800"
            color={titleColor}
            fontSize={{ base: "sm", md: "md" }}
            noOfLines={2}
            lineHeight="1.35"
            letterSpacing="-0.01em"
          >
            {exam.title}
          </Text>
          <HStack spacing={1.5} mt={2} flexWrap="wrap">
            <Badge
              colorScheme={availability.colorScheme}
              variant="subtle"
              borderRadius="full"
              px={2.5}
              py={0.5}
              fontSize="10px"
              fontWeight="bold"
            >
              {availability.label}
            </Badge>
            {isTeacher ? (
              <Badge
                colorScheme={visible ? "green" : "gray"}
                variant="subtle"
                borderRadius="full"
                px={2.5}
                py={0.5}
                fontSize="10px"
                fontWeight="bold"
              >
                {visible ? "ظاهر" : "مخفي"}
              </Badge>
            ) : null}
            {!exam.is_active ? (
              <Badge colorScheme="red" variant="subtle" borderRadius="full" px={2.5} py={0.5} fontSize="10px" fontWeight="bold">
                غير نشط
              </Badge>
            ) : null}
            {!isTeacher && hasExhaustedCourseExamAttempts(exam) ? (
              <Badge colorScheme="red" variant="subtle" borderRadius="full" px={2.5} py={0.5} fontSize="10px" fontWeight="bold">
                استنفدت المحاولات
              </Badge>
            ) : null}
            {!isTeacher && Number(exam.late_access_remaining) > 0 ? (
              <Badge colorScheme="orange" variant="subtle" borderRadius="full" px={2.5} py={0.5} fontSize="10px" fontWeight="bold">
                محاولة إضافية ({exam.late_access_remaining})
              </Badge>
            ) : null}
          </HStack>
        </Box>
      </Flex>

      {/* ميتا مضغوطة — صف واحد بدل شبكة صناديق */}
      <HStack
        mx={4}
        mt={3.5}
        spacing={0}
        bg={metaBg}
        borderRadius="xl"
        overflow="hidden"
        sx={{
          "& > *": { flex: 1 },
          "& > *:not(:last-child)": {
            borderInlineEndWidth: "1px",
            borderColor: border,
          },
        }}
      >
        {metaChips.map((chip) => (
          <VStack key={chip.key} spacing={0.5} py={2.5} px={2} minW={0}>
            <Icon as={chip.icon} boxSize={3} color="#3182CE" />
            <Text
              fontWeight="800"
              fontSize="11px"
              color={titleColor}
              textAlign="center"
              noOfLines={1}
              dir="auto"
            >
              {chip.text}
            </Text>
          </VStack>
        ))}
      </HStack>

      {/* تفاصيل إضافية خفيفة للمدرس فقط */}
      {isTeacher ? (
        <Text mx={4} mt={2.5} fontSize="11px" color={muted} noOfLines={2}>
          إجابات: {answersInfo.label}
          {visibilityEnd
            ? ` · ينتهي ${
                formatDate
                  ? formatDate(exam.visibility_end_date)
                  : visibilityEnd.toLocaleString("ar-EG")
              }`
            : ""}
          {" · "}
          {getQuestionDisplayModeLabel(exam.question_display_mode)}
        </Text>
      ) : exam.last_attempt_number ? (
        <Text mx={4} mt={2.5} fontSize="11px" color={muted}>
          آخر محاولة: المحاولة {exam.last_attempt_number}
        </Text>
      ) : null}

      <Box px={4} pt={3.5} pb={3.5} mt="auto">
        {primaryButton}

        {isTeacher ? (
          <>
          <HStack spacing={1.5} mt={2.5} justify="center">
            <Tooltip label="محاولة إضافية لطالب" hasArrow>
              <IconButton
                aria-label="محاولة إضافية لطالب"
                icon={<Icon as={FaUserPlus} />}
                size="sm"
                variant="ghost"
                colorScheme="orange"
                borderRadius="lg"
                onClick={onLateAccess}
              />
            </Tooltip>
            <Tooltip label="سؤال مقالي" hasArrow>
              <IconButton
                aria-label="سؤال مقالي"
                icon={<Icon as={FaAlignLeft} />}
                size="sm"
                variant="ghost"
                colorScheme="blue"
                borderRadius="lg"
                onClick={onAddEssay}
              />
            </Tooltip>
            <Tooltip label="التقرير" hasArrow>
              <IconButton
                as={Link}
                to={`/exam/${exam.id}/report`}
                aria-label="التقرير"
                icon={<Icon as={FaChartBar} />}
                size="sm"
                variant="ghost"
                colorScheme="indigo"
                borderRadius="lg"
              />
            </Tooltip>
            <Tooltip label="إضافة أسئلة" hasArrow>
              <IconButton
                aria-label="إضافة أسئلة"
                icon={<Icon as={FaPlus} />}
                size="sm"
                variant="ghost"
                colorScheme="green"
                borderRadius="lg"
                onClick={onAddQuestions}
              />
            </Tooltip>
            <Tooltip label="أسئلة بصور" hasArrow>
              <IconButton
                aria-label="أسئلة بصور"
                icon={<Icon as={FaCamera} />}
                size="sm"
                variant="ghost"
                colorScheme="purple"
                borderRadius="lg"
                onClick={onAddImageQuestions}
              />
            </Tooltip>
            <Tooltip label={visible ? "إخفاء عن الطلاب" : "إظهار للطلاب"} hasArrow>
              <IconButton
                aria-label="تبديل الظهور"
                icon={<Icon as={visible ? FaEye : FaEyeSlash} />}
                size="sm"
                variant="ghost"
                colorScheme={visible ? "blue" : "gray"}
                borderRadius="lg"
                isLoading={actionLoading}
                onClick={onToggleVisibility}
              />
            </Tooltip>
            <Tooltip label="تعديل" hasArrow>
              <IconButton
                aria-label="تعديل الامتحان"
                icon={<Icon as={FaEdit} />}
                size="sm"
                variant="ghost"
                colorScheme="orange"
                borderRadius="lg"
                onClick={onEdit}
              />
            </Tooltip>
            <Tooltip label="حذف" hasArrow>
              <IconButton
                aria-label="حذف الامتحان"
                icon={<Icon as={FaTrash} />}
                size="sm"
                variant="ghost"
                colorScheme="red"
                borderRadius="lg"
                onClick={onDelete}
              />
            </Tooltip>
          </HStack>
          <Button
            mt={2}
            size="sm"
            w="full"
            variant="outline"
            colorScheme="green"
            isLoading={sendingParents}
            onClick={() => {
              const ok = window.confirm(
                "هيتم إرسال رسالة لأولياء الأمور الناقصين، للحالات اللي مفعّلاها بس (ناجح / راسب / لم يدخل). الإرسال متباعد، ومش هتتبعت تاني للي وصلته.",
              );
              if (!ok) return;
              setSendingParents(true);
              void sendMissingTeacherParentExam(exam.id)
                .then((result) => {
                  const placed = Number(result?.placed || 0);
                  toast({
                    title: placed
                      ? `اتجدولت ${placed} رسالة لأولياء الأمور`
                      : "مفيش أولياء أمور ناقصين رسالة",
                    description: result?.notReady
                      ? "اللي لسه بيحل، أو اللي ما دخلش والامتحان لسه مفتوح، هيستنوا."
                      : undefined,
                    status: "success",
                  });
                })
                .catch((err) => {
                  toast({
                    title: "تعذّر إرسال إشعارات أولياء الأمور",
                    description: err?.response?.data?.message || err.message,
                    status: "error",
                  });
                })
                .finally(() => setSendingParents(false));
            }}
          >
            إرسال إشعارات أولياء الأمور الناقصة
          </Button>
          </>
        ) : null}
      </Box>
    </Box>
  );
};


const CourseExamsTab = ({
  courseExams,
  courseExamsLoading,
  courseExamsError,
  headingColor,
  sectionBg,
  dividerColor,
  formatDate,
  isTeacher,
  token,
  refreshExams, // دالة لإعادة تحميل الامتحانات بعد التعديل/الحذف
  courseId
}) => {
  const toast = useToast();
  const [editModal, setEditModal] = useState({ isOpen: false, exam: null });
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, exam: null });
  const [lateAccessExam, setLateAccessExam] = useState(null);
  const [essayExam, setEssayExam] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  useEffect(() => {
    const openCreate = () => setCreateModalOpen(true);
    const closeCreate = () => setCreateModalOpen(false);
    window.addEventListener(TOUR_OPEN_CREATE_EXAM, openCreate);
    window.addEventListener(TOUR_CLOSE_CREATE_EXAM, closeCreate);
    return () => {
      window.removeEventListener(TOUR_OPEN_CREATE_EXAM, openCreate);
      window.removeEventListener(TOUR_CLOSE_CREATE_EXAM, closeCreate);
    };
  }, []);
  const [createLoading, setCreateLoading] = useState(false);
  const [form, setForm] = useState(initialExamFormState);
  const modalSectionBg = useColorModeValue("gray.50", "gray.700");
  const modalSectionBorder = useColorModeValue("gray.200", "gray.600");
  const [questionManagerModal, setQuestionManagerModal] = useState({ isOpen: false, exam: null, tabIndex: 0 });
  const [singleImageQuestion, setSingleImageQuestion] = useState({
    text: "",
    choices: ["", "", "", ""],
    correctIndex: 0, // 0 = A, 1 = B, 2 = C, 3 = D
    imageFile: null,
    imagePreview: "",
  });
  const [singleImageLoading, setSingleImageLoading] = useState(false);
  const [imageQuestionItems, setImageQuestionItems] = useState([]);
  const [imageQuestionsLoading, setImageQuestionsLoading] = useState(false);
  const [bulkTextInput, setBulkTextInput] = useState("");
  const [bulkCorrectAnswers, setBulkCorrectAnswers] = useState("");
  const [bulkTextLoading, setBulkTextLoading] = useState(false);
  const [passageIdInput, setPassageIdInput] = useState("");
  const [passageLoading, setPassageLoading] = useState(false);
  const clearImageQuestionPreviews = (items) => {
    if (typeof URL === "undefined") return;
    items.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
  };

  useEffect(() => {
    return () => {
      clearImageQuestionPreviews(imageQuestionItems);
      if (
        typeof URL !== "undefined" &&
        singleImageQuestion.imagePreview
      ) {
        URL.revokeObjectURL(singleImageQuestion.imagePreview);
      }
    };
  }, [imageQuestionItems, singleImageQuestion.imagePreview]);



  // تعديل الامتحان
  const handleEditExam = async (examId, payload) => {
    try {
      setActionLoading(true);

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
      };

      const { data } = await baseUrl.patch(`/api/exams/${examId}`, payload, config);
      const recalc =
        data?.exam?.pointsRecalculation ||
        data?.exam?.points_recalculation ||
        data?.pointsRecalculation ||
        null;
      const pointsTouched =
        payload?.pointsEnabled !== undefined ||
        payload?.pointsAttemptMode !== undefined ||
        payload?.points_enabled !== undefined ||
        payload?.points_attempt_mode !== undefined;

      if (pointsTouched && recalc) {
        const created = Number(recalc.scoresCreated || 0);
        const adjusted = Number(recalc.scoresAdjusted || 0);
        const synced = Number(recalc.scoresSynced || 0);
        const removed = Number(recalc.scoresRemoved || 0);
        const processed = Number(recalc.studentsProcessed || 0);
        const missing = Number(recalc.skippedMissingGrade || 0);
        toast({
          title: "تم تعديل الامتحان وإعادة احتساب النقاط",
          description:
            removed > 0
              ? `تم إلغاء نقاط ${removed} طالب لهذا الامتحان.`
              : `تم تحديث نقاط ${synced || created + adjusted} من ${processed} طالب` +
                (missing ? ` (تخطّي ${missing} بدون صف دراسي).` : "."),
          status: "success",
          duration: 5000,
          isClosable: true,
        });
      } else if (pointsTouched && data?.exam?.pointsRecalculationError) {
        toast({
          title: "تم حفظ الإعدادات لكن تعذّر إعادة احتساب النقاط",
          description: data.exam.pointsRecalculationError,
          status: "warning",
          duration: 6000,
          isClosable: true,
        });
      } else {
        toast({
          title: "تم تعديل الامتحان بنجاح",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }
      setEditModal({ isOpen: false, exam: null });
      refreshExams && refreshExams();
    } catch (error) {
      toast({ title: 'خطأ في تعديل الامتحان', description: error.response?.data?.message || 'حدث خطأ غير متوقع', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setActionLoading(false);
    }
  };
  // حذف الامتحان
  const handleDeleteExam = async (examId) => {
    try {
      setActionLoading(true);
      await baseUrl.delete(`/api/exams/${examId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast({ title: 'تم حذف الامتحان بنجاح', status: 'success', duration: 3000, isClosable: true });
      setDeleteDialog({ isOpen: false, exam: null });
      refreshExams && refreshExams();
    } catch (error) {
      toast({ title: 'خطأ في حذف الامتحان', description: error.response?.data?.message || 'حدث خطأ غير متوقع', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setActionLoading(false);
    }
  };


  const handleCreateExam = async (e) => {
    e.preventDefault();
    setCreateLoading(true);
    try {
      if (!form.title.trim()) {
        toast({ title: "يرجى إدخال عنوان الامتحان", status: "error" });
        setCreateLoading(false);
        return;
      }
      if (!form.questions_count || Number(form.questions_count) <= 0) {
        toast({ title: "عدد الأسئلة يجب أن يكون أكبر من صفر", status: "error" });
        setCreateLoading(false);
        return;
      }
      const timingMessage = validateExamTimingAndAudience(form);
      if (timingMessage) {
        toast({ title: timingMessage, status: "error" });
        setCreateLoading(false);
        return;
      }

      const validationMessage = validateExamFlowSettings(form);
      if (validationMessage) {
        toast({ title: validationMessage, status: "error" });
        setCreateLoading(false);
        return;
      }

      const normalizedPayload = normalizeExamPayload({
        title: form.title.trim(),
        questions_count: form.questions_count,
        question_display_mode: form.question_display_mode,
        duration_minutes: form.duration_minutes,
        duration_unlimited: form.duration_unlimited,
        timing_mode: form.timing_mode === "fixed" ? "fixed" : "relative",
        audience_type: form.audience_type === "groups" ? "groups" : "all",
        group_ids: form.audience_type === "groups" ? form.group_ids || [] : [],
        is_visible_to_students: form.is_visible_to_students,
        available_from: fromDateTimeLocalValue(form.available_from),
        visibility_end_date: fromDateTimeLocalValue(form.visibility_end_date),
        answers_release_mode: form.answers_release_mode,
        show_answers_immediately: form.show_answers_immediately,
        show_answers_after_hours: form.show_answers_after_hours,
        answers_visible_at: fromDateTimeLocalValue(form.answers_visible_at),
        is_active: form.is_active,
        attempt_limit: form.attempt_limit,
        points_enabled: form.points_enabled !== false,
        points_attempt_mode: form.points_attempt_mode || "first",
        allow_unanswered_completion: Boolean(form.allow_unanswered_completion),
      });

      const requestData = buildExamPayload({
        ...normalizedPayload,
        courseId: courseId,
      });

      const config = token ? {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      } : {};

      const created = await baseUrl.post(`/api/exams`, requestData, config);
      const examId = created.data?.exam?.id;
      if (examId) {
        try {
          await setTeacherParentExamEnabled(examId, Boolean(form.notify_parents));
        } catch (notifyErr) {
          toast({
            title: "تم إنشاء الامتحان، وتعذّر حفظ إشعار ولي الأمر",
            description: notifyErr.response?.data?.message || notifyErr.message,
            status: "warning",
          });
        }
      }
      toast({ title: "تم إنشاء الامتحان بنجاح", status: "success" });
      setCreateModalOpen(false);
      setForm({ ...initialExamFormState });
      if (refreshExams) refreshExams();
    } catch (err) {
      toast({ title: err.response?.data?.message || err.message || "حدث خطأ", status: "error" });
    } finally {
      setCreateLoading(false);
    }
  };

  // مودال التعديل
  const EditExamModal = ({ isOpen, onClose, exam, onSubmit, loading }) => {
    const sectionBg = useColorModeValue("white", "gray.700");
    const sectionBorder = useColorModeValue("gray.200", "gray.600");
    const [recalculatingPoints, setRecalculatingPoints] = useState(false);
    const [formData, setFormData] = useState({
      title: exam?.title || "",
      questions_count: exam?.questions_count?.toString() || "",
      question_display_mode:
        exam?.question_display_mode || QUESTION_DISPLAY_MODES.ORDERED,
      duration_minutes: exam?.duration_minutes?.toString() || "",
      duration_unlimited: Boolean(
        exam?.duration_unlimited ||
          exam?.duration_minutes == null ||
          exam?.duration_minutes === "" ||
          Number(exam?.duration_minutes) <= 0,
      ),
      timing_mode:
        exam?.timing_mode === "fixed" || exam?.timingMode === "fixed"
          ? "fixed"
          : "relative",
      audience_type:
        exam?.audience_type === "groups" || exam?.audienceType === "groups"
          ? "groups"
          : "all",
      group_ids: Array.isArray(exam?.group_ids)
        ? exam.group_ids.map(Number)
        : Array.isArray(exam?.groupIds)
          ? exam.groupIds.map(Number)
          : [],
      is_visible_to_students: exam?.is_visible_to_students ?? true,
      available_from: toDateTimeLocalValue(exam?.available_from),
      visibility_end_date: toDateTimeLocalValue(exam?.visibility_end_date),
      answers_release_mode: inferAnswersReleaseMode(exam || {}),
      show_answers_immediately: exam?.show_answers_immediately ?? true,
      show_answers_after_hours: exam?.show_answers_after_hours || 24,
      answers_visible_at: toDateTimeLocalValue(exam?.answers_visible_at),
      is_active: exam?.is_active ?? true,
      attempt_limit: exam?.attempt_limit?.toString() || "",
      points_enabled: exam?.points_enabled !== false && exam?.pointsEnabled !== false,
      points_attempt_mode:
        exam?.points_attempt_mode || exam?.pointsAttemptMode || "first",
      allow_unanswered_completion: Boolean(
        exam?.allow_unanswered_completion ?? exam?.allowUnansweredCompletion,
      ),
      notify_parents: true,
    });

    React.useEffect(() => {
      if (!exam?.id) return;
      let cancelled = false;
      fetchTeacherParentExams()
        .then((rows) => {
          if (cancelled) return;
          const row = (Array.isArray(rows) ? rows : []).find(
            (item) => Number(item.id) === Number(exam.id),
          );
          setFormData((prev) => ({
            ...prev,
            notify_parents: row ? row.enabled !== false : true,
          }));
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [exam?.id]);

    React.useEffect(() => {
      if (exam) {
        setFormData((prev) => ({
          title: exam.title || "",
          questions_count: exam.questions_count?.toString() || "",
          question_display_mode:
            exam.question_display_mode || QUESTION_DISPLAY_MODES.ORDERED,
          duration_minutes: exam.duration_minutes?.toString() || "",
          duration_unlimited: Boolean(
            exam.duration_unlimited ||
              exam.duration_minutes == null ||
              exam.duration_minutes === "" ||
              Number(exam.duration_minutes) <= 0,
          ),
          timing_mode:
            exam.timing_mode === "fixed" || exam.timingMode === "fixed"
              ? "fixed"
              : "relative",
          audience_type:
            exam.audience_type === "groups" || exam.audienceType === "groups"
              ? "groups"
              : "all",
          group_ids: Array.isArray(exam.group_ids)
            ? exam.group_ids.map(Number)
            : Array.isArray(exam.groupIds)
              ? exam.groupIds.map(Number)
              : [],
          is_visible_to_students: exam.is_visible_to_students ?? true,
          available_from: toDateTimeLocalValue(exam.available_from),
          visibility_end_date: toDateTimeLocalValue(exam.visibility_end_date),
          answers_release_mode: inferAnswersReleaseMode(exam),
          show_answers_immediately: exam.show_answers_immediately ?? true,
          show_answers_after_hours: exam.show_answers_after_hours || 24,
          answers_visible_at: toDateTimeLocalValue(exam.answers_visible_at),
          is_active: exam.is_active ?? true,
          attempt_limit: exam.attempt_limit?.toString() || "",
          points_enabled: exam.points_enabled !== false && exam.pointsEnabled !== false,
          points_attempt_mode:
            exam.points_attempt_mode || exam.pointsAttemptMode || "first",
          allow_unanswered_completion: Boolean(
            exam.allow_unanswered_completion ?? exam.allowUnansweredCompletion,
          ),
          notify_parents: prev.notify_parents !== false,
        }));
      }
    }, [exam]);

    const handleSubmit = (e) => {
      e.preventDefault();
      if (!formData.title.trim()) {
        toast({ title: "يرجى إدخال عنوان الامتحان", status: "error" });
        return;
      }
      if (!formData.questions_count || Number(formData.questions_count) <= 0) {
        toast({ title: "عدد الأسئلة يجب أن يكون أكبر من صفر", status: "error" });
        return;
      }
      const timingMessage = validateExamTimingAndAudience(formData);
      if (timingMessage) {
        toast({ title: timingMessage, status: "error" });
        return;
      }

      const validationMessage = validateExamFlowSettings(formData);
      if (validationMessage) {
        toast({ title: validationMessage, status: "error" });
        return;
      }

      const normalizedPayload = normalizeExamPayload({
        ...formData,
        title: formData.title.trim(),
        timing_mode: formData.timing_mode === "fixed" ? "fixed" : "relative",
        audience_type: formData.audience_type === "groups" ? "groups" : "all",
        group_ids:
          formData.audience_type === "groups" ? formData.group_ids || [] : [],
        available_from: fromDateTimeLocalValue(formData.available_from),
        visibility_end_date: fromDateTimeLocalValue(formData.visibility_end_date),
        answers_visible_at: fromDateTimeLocalValue(formData.answers_visible_at),
      });
      const payloadToSend = buildExamPayload(normalizedPayload);
      setTeacherParentExamEnabled(exam.id, Boolean(formData.notify_parents)).catch((notifyErr) => {
        toast({
          title: "تعذّر حفظ إشعار ولي الأمر",
          description: notifyErr.response?.data?.message || notifyErr.message,
          status: "warning",
        });
      });
      onSubmit(exam.id, payloadToSend);
    };

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        size={{ base: "full", sm: "md", lg: "lg" }}
        isCentered
        scrollBehavior="inside"
      >
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent
          mx={{ base: 0, sm: 3 }}
          my={{ base: 0, sm: 4 }}
          borderRadius={{ base: 0, sm: "2xl" }}
          overflow="hidden"
          dir="rtl"
          maxH={{ base: "100dvh", sm: "90vh" }}
          h={{ base: "100dvh", sm: "90vh" }}
          display="flex"
          flexDirection="column"
        >
          <ModalHeader p={0} borderBottomWidth="1px" borderColor={sectionBorder} flexShrink={0}>
            <Box
              bgGradient="linear(135deg, rgba(147,51,234,0.95), rgba(59,130,246,0.9))"
              color="white"
              px={{ base: 4, md: 6 }}
              py={{ base: 4, md: 5 }}
            >
              <HStack spacing={4} align="flex-start">
                <Box
                  bg="whiteAlpha.200"
                  borderRadius="full"
                  w="48px"
                  h="48px"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  boxShadow="0 8px 20px rgba(99,102,241,0.35)"
                  flexShrink={0}
                >
                  <Icon as={FaCog} boxSize="24px" color="white" />
                </Box>
                <VStack align="flex-start" spacing={1} minW={0}>
                  <Heading size="md">تعديل الامتحان الشامل</Heading>
                  <Text fontSize="sm" color="whiteAlpha.800">
                    حدّث إعدادات الظهور والإجابات والمحاولات
                  </Text>
                </VStack>
              </HStack>
            </Box>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} left={3} right="auto" zIndex={2} />
          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <ModalBody flex="1" minH={0} overflowY="auto" overscrollBehavior="contain" py={5}>
              <VStack spacing={{ base: 4, md: 5 }} align="stretch" sx={{ "& > *": { flexShrink: 0 } }}>
                <Box
                  borderWidth="1px"
                  borderColor={sectionBorder}
                  borderRadius="lg"
                  bg="purple.50"
                  p={{ base: 3, md: 4 }}
                >
                  <HStack align="flex-start" spacing={3}>
                    <Box
                      bg="white"
                      borderRadius="full"
                      w="36px"
                      h="36px"
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      boxShadow="md"
                      flexShrink={0}
                    >
                      <Icon as={FaCheck} color="purple.500" />
                    </Box>
                    <VStack spacing={1} align="flex-start">
                      <Text fontWeight="bold" color="purple.700">
                        ملخص سريع
                      </Text>
                      <Text fontSize="sm" color="purple.600">
                        أي تغيير هنا ينعكس فوراً على الطلاب، لذا راجع تفاصيل الوقت والإجابات قبل الحفظ.
                      </Text>
                    </VStack>
                  </HStack>
                </Box>
                <Box
                  className="modern-card"
                  p={{ base: 3, md: 4 }}
                  bg={sectionBg}
                >
                  <Heading size="sm" mb={3} color="gray.600">
                    المعلومات الأساسية
                  </Heading>
                  <VStack spacing={4} align="stretch">
                    <FormControl isRequired>
                      <FormLabel>عنوان الامتحان</FormLabel>
                      <Input
                        value={formData.title}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, title: e.target.value }))
                        }
                      />
                    </FormControl>

                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <FormControl isRequired>
                        <FormLabel>عدد الأسئلة</FormLabel>
                        <Input
                          type="number"
                          min={1}
                          value={formData.questions_count}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              questions_count: e.target.value,
                            }))
                          }
                        />
                      </FormControl>
                      {formData.timing_mode !== "fixed" && (
                        <DurationMinutesFields
                          minutes={formData.duration_minutes}
                          unlimited={formData.duration_unlimited}
                          isDisabled={loading}
                          onChange={(partial) =>
                            setFormData((prev) => ({ ...prev, ...partial }))
                          }
                        />
                      )}
                      <FormControl display="flex" alignItems="center">
                        <FormLabel mb="0">إظهار الامتحان للطلاب</FormLabel>
                        <Switch
                          colorScheme="green"
                          isChecked={formData.is_visible_to_students}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              is_visible_to_students: e.target.checked,
                            }))
                          }
                        />
                      </FormControl>
                    </SimpleGrid>

                    <QuestionDisplayModeFields
                      value={formData.question_display_mode}
                      onChange={(value) =>
                        setFormData((prev) => ({
                          ...prev,
                          question_display_mode: value,
                        }))
                      }
                      questionsCount={formData.questions_count}
                    />
                    <ExamTimingAndAudienceFields
                      formData={formData}
                      loading={loading}
                      onPatch={(partial) =>
                        setFormData((prev) => ({ ...prev, ...partial }))
                      }
                    />
                    <ExamStudentSettingsFields
                      formData={formData}
                      showField="available_from"
                      expireField="visibility_end_date"
                      scheduledField="answers_visible_at"
                      onPatch={(partial) =>
                        setFormData((prev) => ({ ...prev, ...partial }))
                      }
                    />
                  </VStack>
                </Box>


                <Box
                  className="modern-card"
                  p={{ base: 3, md: 4 }}
                  bg={sectionBg}
                >
                  <Heading size="sm" mb={3} color="gray.600">
                    حالة الامتحان والمحاولات
                  </Heading>
                  <VStack spacing={4} align="stretch">
                    <FormControl display="flex" alignItems="center">
                      <FormLabel mb="0">الامتحان نشط</FormLabel>
                      <Switch
                        colorScheme="green"
                        isChecked={formData.is_active}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            is_active: e.target.checked,
                          }))
                        }
                      />
                    </FormControl>
                    <ExamSwitchRow
                      label="إشعار ولي الأمر تلقائياً"
                      hint="عند الإغلاق يُرسل لولي الأمر نتيجة النجاح أو الرسوب أو عدم الدخول"
                      colorScheme="green"
                      isChecked={Boolean(formData.notify_parents)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          notify_parents: e.target.checked,
                        }))
                      }
                    />
                    <FormControl>
                      <FormLabel>حد المحاولات</FormLabel>
                      <NumberInput
                        min={1}
                        value={formData.attempt_limit}
                        onChange={(valueString) =>
                          setFormData((prev) => ({
                            ...prev,
                            attempt_limit: valueString,
                          }))
                        }
                      >
                        <NumberInputField placeholder="اتركه فارغاً لعدد غير محدود" />
                      </NumberInput>
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        اتركه فارغاً للسماح بعدد غير محدود من المحاولات
                      </Text>
                    </FormControl>
                    <Divider />
                    <Heading size="xs" color="gray.500">
                      نقاط الامتحان
                    </Heading>
                    <ExamPointsSettingsFields
                      formData={formData}
                      onPatch={(partial) =>
                        setFormData((prev) => ({ ...prev, ...partial }))
                      }
                      recalculating={recalculatingPoints}
                      onRecalculateNow={async () => {
                        if (!exam?.id) return;
                        setRecalculatingPoints(true);
                        try {
                          const result = await recalculateCourseExamScores({
                            examId: exam.id,
                          });
                          const synced = Number(result.scoresSynced || 0);
                          const created = Number(result.scoresCreated || 0);
                          const removed = Number(result.scoresRemoved || 0);
                          const processed = Number(result.studentsProcessed || 0);
                          toast({
                            title: "تم إعادة احتساب النقاط",
                            description:
                              removed > 0
                                ? `تم إلغاء نقاط ${removed} طالب.`
                                : `تم تحديث ${synced || created} من ${processed} طالب.`,
                            status: "success",
                            duration: 5000,
                            isClosable: true,
                          });
                        } catch (err) {
                          const apiMsg =
                            err?.response?.data?.message ||
                            err?.response?.data?.error ||
                            err.message;
                          toast({
                            title: "تعذّر إعادة احتساب النقاط",
                            description: apiMsg,
                            status: "error",
                            duration: 7000,
                            isClosable: true,
                          });
                        } finally {
                          setRecalculatingPoints(false);
                        }
                      }}
                    />
                  </VStack>
                </Box>
              </VStack>
            </ModalBody>
            <ModalFooter flexShrink={0} flexWrap="wrap" gap={2}>
              <Button
                variant="ghost"
                onClick={onClose}
                size={{ base: 'sm', sm: 'md' }}
                fontSize={{ base: 'sm', sm: 'md' }}
                px={{ base: 3, sm: 4 }}
                py={{ base: 2, sm: 3 }}
                minW={{ base: '80px', sm: '100px' }}
              >
                إلغاء
              </Button>
              <Button
                colorScheme="blue"
                type="submit"
                isLoading={loading}
                size={{ base: 'sm', sm: 'md' }}
                fontSize={{ base: 'sm', sm: 'md' }}
                px={{ base: 3, sm: 4 }}
                py={{ base: 2, sm: 3 }}
                minW={{ base: '100px', sm: '120px' }}
              >
                حفظ التعديلات
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    );
  };

  // Dialog الحذف
  const DeleteExamDialog = ({ isOpen, onClose, onConfirm, exam, loading }) => (
    <AlertDialog isOpen={isOpen} onClose={onClose}>
      <AlertDialogOverlay />
      <AlertDialogContent>
        <AlertDialogHeader fontSize="lg" fontWeight="bold">تأكيد حذف الامتحان</AlertDialogHeader>
        <AlertDialogBody>هل أنت متأكد من حذف "{exam?.title}"؟ لا يمكن التراجع عن هذا الإجراء.</AlertDialogBody>
        <AlertDialogFooter>
          <Button
            onClick={onClose}
            size={{ base: 'sm', sm: 'md' }}
            fontSize={{ base: 'sm', sm: 'md' }}
            px={{ base: 3, sm: 4 }}
            py={{ base: 2, sm: 3 }}
            minW={{ base: '80px', sm: '100px' }}
          >
            إلغاء
          </Button>
          <Button
            colorScheme="red"
            onClick={() => onConfirm(exam.id)}
            ml={3}
            isLoading={loading}
            size={{ base: 'sm', sm: 'md' }}
            fontSize={{ base: 'sm', sm: 'md' }}
            px={{ base: 3, sm: 4 }}
            py={{ base: 2, sm: 3 }}
            minW={{ base: '100px', sm: '120px' }}
          >
            حذف
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  const handleToggleVisibility = async (examId, currentVisibility) => {
    try {
      setActionLoading(true);
      await baseUrl.patch(`/api/exams/${examId}`, {
        isVisibleToStudents: !currentVisibility
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
      });
      toast({ title: !currentVisibility ? 'تم إظهار الامتحان' : 'تم إخفاء الامتحان', status: 'success', duration: 3000, isClosable: true });
      refreshExams && refreshExams();
    } catch (error) {
      toast({ title: 'خطأ في تغيير حالة الظهور', description: error.response?.data?.message || 'حدث خطأ غير متوقع', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setActionLoading(false);
    }
  };

  const resetSingleImageQuestion = () => {
    if (typeof URL !== "undefined" && singleImageQuestion.imagePreview) {
      URL.revokeObjectURL(singleImageQuestion.imagePreview);
    }
    setSingleImageQuestion({
      text: "",
      choices: ["", "", "", ""],
      correctIndex: 0,
      imageFile: null,
      imagePreview: "",
    });
  };

  const resetQuestionManagerState = () => {
    resetSingleImageQuestion();
    clearImageQuestionPreviews(imageQuestionItems);
    setImageQuestionItems([]);
    setBulkTextInput("");
    setBulkCorrectAnswers("");
    setPassageIdInput("");
    setQuestionManagerModal({ isOpen: false, exam: null, tabIndex: 0 });
    setSingleImageLoading(false);
    setImageQuestionsLoading(false);
    setBulkTextLoading(false);
    setPassageLoading(false);
  };

  const handleOpenQuestionManagerModal = (exam, tabIndex = 0) => {
    setQuestionManagerModal({ isOpen: true, exam, tabIndex });
  };

  const handleSingleImageFileChange = (file) => {
    if (!file || typeof URL === "undefined") return;
    if (singleImageQuestion.imagePreview) {
      URL.revokeObjectURL(singleImageQuestion.imagePreview);
    }
    setSingleImageQuestion((prev) => ({
      ...prev,
      imageFile: file,
      imagePreview: URL.createObjectURL(file),
    }));
  };

  const handleSingleImageChoiceChange = (index, value) => {
    setSingleImageQuestion((prev) => {
      const updated = [...prev.choices];
      updated[index] = value;
      return { ...prev, choices: updated };
    });
  };

  const handleSingleImageCorrectChange = (index) => {
    setSingleImageQuestion((prev) => ({ ...prev, correctIndex: index }));
  };

  const handleSelectImageQuestions = (files) => {
    if (!files || files.length === 0 || typeof URL === "undefined") return;
    const limitedFiles = Array.from(files).slice(0, 10);
    clearImageQuestionPreviews(imageQuestionItems);
    const mapped = limitedFiles.map((file, index) => ({
      id: `${file.name}-${file.size}-${index}-${Date.now()}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setImageQuestionItems(mapped);
  };


  const handleRemoveImageQuestion = (id) => {
    setImageQuestionItems((prev) => {
      const item = prev.find((q) => q.id === id);
      if (item?.preview) clearImageQuestionPreviews([item]);
      return prev.filter((q) => q.id !== id);
    });
  };

  const handleSubmitImageQuestions = async () => {
    if (!questionManagerModal.exam) return;
    if (imageQuestionItems.length === 0) {
      toast({ title: "يرجى اختيار صور الأسئلة أولاً", status: "warning" });
      return;
    }

    if (imageQuestionItems.length > 10) {
      toast({ title: "الحد الأقصى 10 صور في كل مرة", status: "warning" });
      return;
    }

    setImageQuestionsLoading(true);
    try {
      const formData = new FormData();

      // إضافة الصور كمصفوفة images[]
      imageQuestionItems.forEach((item) => {
        formData.append("images[]", item.file);
      });

      const response = await baseUrl.post(
        `/api/exams/${questionManagerModal.exam.id}/questions/images`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            // لا نضيف Content-Type للسماح للمتصفح بتعيينه تلقائياً مع boundary
          }
        }
      );

      toast({
        title: "تم إضافة الأسئلة المصورة بنجاح",
        description: `تم إضافة ${response.data?.count || imageQuestionItems.length} سؤال`,
        status: "success"
      });
      clearImageQuestionPreviews(imageQuestionItems);
      setImageQuestionItems([]);
      if (refreshExams) refreshExams();
    } catch (error) {
      toast({
        title: "تعذر رفع الأسئلة المصورة",
        description: error.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    } finally {
      setImageQuestionsLoading(false);
    }
  };

  const handleSubmitSingleImageQuestion = async () => {
    if (!questionManagerModal.exam) return;

    // التحقق من نص السؤال (مطلوب)
    if (!singleImageQuestion.text.trim()) {
      toast({ title: "يرجى إدخال نص السؤال", status: "warning" });
      return;
    }

    // التحقق من جميع الاختيارات
    const trimmedChoices = singleImageQuestion.choices.map((choice) => choice.trim());
    if (trimmedChoices.some((choice) => choice === "")) {
      toast({ title: "يرجى إدخال نص لجميع الاختيارات", status: "warning" });
      return;
    }

    setSingleImageLoading(true);
    try {
      const formData = new FormData();
      formData.append("type", "TEXT");
      formData.append("questionText", singleImageQuestion.text.trim());
      formData.append("optionA", trimmedChoices[0]);
      formData.append("optionB", trimmedChoices[1]);
      formData.append("optionC", trimmedChoices[2]);
      formData.append("optionD", trimmedChoices[3]);

      // تحويل الفهرس إلى حرف (0 -> A, 1 -> B, 2 -> C, 3 -> D)
      const correctAnswer = ["A", "B", "C", "D"][singleImageQuestion.correctIndex];
      formData.append("correctAnswer", correctAnswer);

      // إضافة الصورة إذا كانت موجودة (اختياري)
      if (singleImageQuestion.imageFile) {
        formData.append("questionImage", singleImageQuestion.imageFile);
      }

      await baseUrl.post(
        `/api/exams/${questionManagerModal.exam.id}/questions`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            // لا نضيف Content-Type للسماح للمتصفح بتعيينه تلقائياً مع boundary
          }
        }
      );
      toast({ title: "تم إضافة السؤال بنجاح", status: "success" });
      resetSingleImageQuestion();
      if (refreshExams) refreshExams();
    } catch (error) {
      toast({
        title: "تعذر إضافة السؤال",
        description: error.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    } finally {
      setSingleImageLoading(false);
    }
  };

  const handleSubmitBulkTextQuestions = async () => {
    if (!questionManagerModal.exam) return;
    const text = bulkTextInput.trim();
    if (!text) {
      toast({ title: "يرجى إدخال نص الأسئلة", status: "warning" });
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
      const res = await baseUrl.post(
        `/api/exams/${questionManagerModal.exam.id}/questions/bulk`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      const count = res.data?.count ?? 0;
      toast({
        title: res.data?.message || `تمت إضافة ${count} سؤال`,
        status: "success",
      });
      setBulkTextInput("");
      setBulkCorrectAnswers("");
      if (refreshExams) refreshExams();
    } catch (error) {
      toast({
        title: "تعذر إضافة الأسئلة",
        description: error.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    } finally {
      setBulkTextLoading(false);
    }
  };

  const handleSubmitPassageQuestions = async () => {
    if (!questionManagerModal.exam) return;

    const normalizedPassageId = Number(passageIdInput);
    if (!normalizedPassageId || normalizedPassageId <= 0) {
      toast({ title: "يرجى إدخال passageId صحيح", status: "warning" });
      return;
    }

    setPassageLoading(true);
    try {
      const res = await baseUrl.post(
        `/api/exams/${questionManagerModal.exam.id}/questions/from-passage`,
        { passageId: normalizedPassageId },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      const addedCount = res.data?.added ?? 0;
      toast({
        title: res.data?.message || `تمت إضافة ${addedCount} سؤال من القطعة`,
        status: "success",
      });
      if (refreshExams) refreshExams();
    } catch (error) {
      toast({
        title: "تعذر إضافة أسئلة القطعة",
        description: error.response?.data?.message || "حدث خطأ غير متوقع",
        status: "error",
      });
    } finally {
      setPassageLoading(false);
    }
  };

  return (
    <VStack spacing={{ base: 3, md: 4 }} align="stretch">
      <Flex
        justify="space-between"
        align="center"
        mb={{ base: 2, md: 4 }}
        direction={{ base: 'column', sm: 'row' }}
        gap={{ base: 2, sm: 0 }}
      >
        <Heading size={{ base: 'sm', md: 'md' }} color={headingColor}>
          الامتحانات الشاملة
        </Heading>
        {isTeacher && (
          <Button
            data-tour-id="course-create-exam-btn"
            colorScheme="blue"
            mb={{ base: 0, sm: 0 }}
            onClick={() => setCreateModalOpen(true)}
            size={{ base: 'sm', sm: 'md', md: 'lg' }}
            w={{ base: '100%', sm: 'auto' }}
            fontSize={{ base: 'sm', sm: 'md', md: 'lg' }}
            px={{ base: 4, sm: 6, md: 8 }}
            py={{ base: 2, sm: 3, md: 4 }}
            minW={{ base: '160px', sm: '180px', md: '200px' }}
            h={{ base: '40px', sm: '44px', md: '48px' }}
            borderRadius="full"
          >
            إنشاء امتحان شامل
          </Button>
        )}
      </Flex>
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        isCentered
        size={{ base: "full", sm: "lg", md: "xl" }}
        scrollBehavior="inside"
      >
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent
          data-tour-id="course-create-exam-modal"
          mx={{ base: 0, sm: 3 }}
          my={{ base: 0, sm: 4 }}
          borderRadius={{ base: 0, sm: "2xl" }}
          overflow="hidden"
          dir="rtl"
          maxH={{ base: "100dvh", sm: "90vh" }}
          h={{ base: "100dvh", sm: "90vh" }}
          display="flex"
          flexDirection="column"
        >
          <ModalHeader p={0} flexShrink={0}>
            <Box
              bgGradient="linear(135deg, #2B6CB0, #3182CE)"
              color="white"
              px={{ base: 4, md: 6 }}
              py={{ base: 4, md: 5 }}
              position="relative"
              overflow="hidden"
            >
              <Box
                position="absolute"
                inset={0}
                opacity={0.15}
                bgImage="radial-gradient(circle at 85% 20%, white 1px, transparent 1px)"
                bgSize="18px 18px"
                pointerEvents="none"
              />
              <HStack spacing={3.5} position="relative">
                <Center
                  bg="whiteAlpha.250"
                  borderRadius="xl"
                  w="46px"
                  h="46px"
                  flexShrink={0}
                >
                  <Icon as={FaRegFileAlt} boxSize={5} />
                </Center>
                <Box>
                  <Heading size="md" fontWeight="800">
                    إنشاء امتحان شامل جديد
                  </Heading>
                  <Text fontSize="sm" color="whiteAlpha.800" mt={0.5}>
                    املأ البيانات الأساسية واضبط الظهور والمحاولات
                  </Text>
                </Box>
              </HStack>
            </Box>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} left={3} right="auto" zIndex={2} />
          <form
            onSubmit={handleCreateExam}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <ModalBody
              px={{ base: 4, md: 5 }}
              py={5}
                  bg={modalSectionBg}
              flex="1"
              minH={0}
              overflowY="auto"
              overscrollBehavior="contain"
                >
              <VStack spacing={4} align="stretch" sx={{ "& > *": { flexShrink: 0 } }}>
                <ExamModalSection icon={FaRegFileAlt} title="المعلومات الأساسية" accent="blue">
                  <VStack spacing={4} align="stretch">
                    <FormControl isRequired>
                      <FormLabel fontSize="sm" fontWeight="600">
                        عنوان الامتحان
                      </FormLabel>
                      <Input
                        value={form.title}
                        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                        placeholder="مثال: امتحان نهاية الكورس"
                        borderRadius="lg"
                        _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px #63B3ED" }}
                      />
                    </FormControl>

                    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm" fontWeight="600">
                          عدد الأسئلة
                        </FormLabel>
                        <Input
                          type="number"
                          min={1}
                          value={form.questions_count}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, questions_count: e.target.value }))
                          }
                          placeholder="20"
                          borderRadius="lg"
                        />
                      </FormControl>
                      {form.timing_mode !== "fixed" && (
                        <DurationMinutesFields
                          minutes={form.duration_minutes}
                          unlimited={form.duration_unlimited}
                          onChange={(partial) => setForm((f) => ({ ...f, ...partial }))}
                        />
                      )}
                    </SimpleGrid>

                    <QuestionDisplayModeFields
                      value={form.question_display_mode}
                      onChange={(value) =>
                        setForm((f) => ({ ...f, question_display_mode: value }))
                      }
                      questionsCount={form.questions_count}
                    />
                  </VStack>
                </ExamModalSection>

                <ExamModalSection icon={FaClock} title="الوقت والمجموعات" accent="purple">
                  <ExamTimingAndAudienceFields
                    formData={form}
                    onPatch={(partial) => setForm((f) => ({ ...f, ...partial }))}
                  />
                </ExamModalSection>

                <ExamModalSection icon={FaEye} title="الظهور للطلاب" accent="green">
                  <VStack spacing={3} align="stretch">
                    <ExamSwitchRow
                      label="إظهار الامتحان للطلاب"
                      hint="إذا أُخفي، الطلاب لا يرونه حتى لو اكتملت الأسئلة"
                      colorScheme="green"
                      isChecked={form.is_visible_to_students}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          is_visible_to_students: e.target.checked,
                        }))
                      }
                    />
                    <ExamStudentSettingsFields
                      formData={form}
                      showField="available_from"
                      expireField="visibility_end_date"
                      scheduledField="answers_visible_at"
                      onPatch={(partial) => setForm((f) => ({ ...f, ...partial }))}
                    />
                  </VStack>
                </ExamModalSection>

                <ExamModalSection icon={FaStar} title="الحالة والمحاولات" accent="orange">
                  <VStack spacing={3} align="stretch">
                    <ExamSwitchRow
                      label="الامتحان نشط"
                      hint="الامتحان غير النشط لا يمكن للطلاب دخوله"
                        colorScheme="green"
                        isChecked={form.is_active}
                        onChange={(e) =>
                        setForm((f) => ({ ...f, is_active: e.target.checked }))
                        }
                      />
                    <ExamSwitchRow
                      label="إشعار ولي الأمر تلقائياً"
                      hint="عند الإغلاق يُرسل لولي الأمر نتيجة النجاح أو الرسوب أو عدم الدخول"
                      colorScheme="green"
                      isChecked={form.notify_parents}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, notify_parents: e.target.checked }))
                      }
                    />
                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">
                        حد المحاولات
                      </FormLabel>
                      <NumberInput
                        min={1}
                        value={form.attempt_limit}
                        onChange={(valueString) =>
                          setForm((f) => ({ ...f, attempt_limit: valueString }))
                        }
                      >
                        <NumberInputField
                          placeholder="اتركه فارغاً لعدد غير محدود"
                          borderRadius="lg"
                        />
                      </NumberInput>
                    </FormControl>
                    <Divider />
                    <Text fontSize="sm" fontWeight="700" color="gray.600">
                      نقاط الامتحان
                    </Text>
                    <ExamPointsSettingsFields
                      formData={form}
                      onPatch={(partial) => setForm((f) => ({ ...f, ...partial }))}
                    />
                  </VStack>
                </ExamModalSection>
              </VStack>
            </ModalBody>
            <ModalFooter
              borderTopWidth="1px"
              borderColor={modalSectionBorder}
              gap={2}
              px={{ base: 4, md: 5 }}
              flexShrink={0}
              flexWrap="wrap"
              bg={modalSectionBg}
            >
              <Button
                variant="ghost"
                borderRadius="lg"
                onClick={() => setCreateModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                colorScheme="blue"
                type="submit"
                isLoading={createLoading}
                loadingText="جاري الإنشاء..."
                borderRadius="lg"
                px={8}
                fontWeight="700"
                leftIcon={<Icon as={FaPlus} boxSize={3} />}
              >
                إنشاء الامتحان
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
      {courseExamsLoading ? (
        <Center py={10}>
          <VStack spacing={4}>
            <Spinner size="xl" color="blue.500" />
            <Text>جاري تحميل الامتحانات الشاملة...</Text>
          </VStack>
        </Center>
      ) : courseExamsError ? (
        <Center py={10}>
          <VStack spacing={4}>
            <Icon as={FaLightbulb} boxSize={12} color="red.400" />
            <Text color="red.500">{courseExamsError}</Text>
          </VStack>
        </Center>
      ) : !Array.isArray(courseExams) || courseExams.length === 0 ? (
        <Center py={8} flexDir="column" textAlign="center">
          <Box
            mx="auto"
            display="flex"
            aspectRatio={1}
            w={{ base: "16rem", sm: "20rem" }}
            alignItems="center"
            justifyContent="center"
            overflow="hidden"
            borderRadius="full"
            bg="black"
          >
            <Box
              as="img"
              src="/images/course-exams-empty.jpg"
              alt="لا توجد امتحانات شاملة — سيتم إضافتها قريباً"
              w="full"
              h="full"
              objectFit="contain"
              loading="lazy"
              decoding="async"
            />
          </Box>
        </Center>
      ) : (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={{ base: 3, md: 5 }}>
          {courseExams.map((exam) => (
            <ExamCard
                key={exam.id}
              exam={exam}
              isTeacher={isTeacher}
              courseId={courseId}
              formatDate={formatDate}
              actionLoading={actionLoading}
              onToggleVisibility={() =>
                handleToggleVisibility(exam.id, exam.is_visible_to_students)
              }
              onAddQuestions={() => handleOpenQuestionManagerModal(exam, 0)}
              onAddImageQuestions={() => handleOpenQuestionManagerModal(exam, 1)}
              onEdit={() => setEditModal({ isOpen: true, exam })}
              onDelete={() => setDeleteDialog({ isOpen: true, exam })}
              onLateAccess={() => setLateAccessExam(exam)}
              onAddEssay={() => setEssayExam(exam)}
              onRefresh={refreshExams}
            />
          ))}
        </SimpleGrid>
      )}
      {/* Modals */}
      <EssayQuestionModal
        isOpen={!!essayExam}
        onClose={() => setEssayExam(null)}
        examId={essayExam?.id}
        scope="course"
        onSaved={() => {
          setEssayExam(null);
          refreshExams?.();
        }}
      />
      <EditExamModal
        isOpen={editModal.isOpen}
        onClose={() => setEditModal({ isOpen: false, exam: null })}
        exam={editModal.exam}
        onSubmit={handleEditExam}
        loading={actionLoading}
      />
      <LateAccessGrantModal
        isOpen={Boolean(lateAccessExam)}
        onClose={() => setLateAccessExam(null)}
        examId={lateAccessExam?.id}
        examTitle={lateAccessExam?.title}
        scope="course"
      />
      <DeleteExamDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, exam: null })}
        exam={deleteDialog.exam}
        onConfirm={handleDeleteExam}
        loading={actionLoading}
      />
      <Modal
        isOpen={questionManagerModal.isOpen}
        onClose={resetQuestionManagerState}
        size={{ base: "full", sm: "xl", md: "2xl" }}
        isCentered
        scrollBehavior="inside"
      >
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent
          mx={{ base: 0, sm: 3 }}
          my={{ base: 0, sm: 4 }}
          borderRadius={{ base: 0, sm: "2xl" }}
          overflow="hidden"
          dir="rtl"
          maxH={{ base: "100dvh", sm: "90vh" }}
          h={{ base: "100dvh", sm: "auto" }}
          display="flex"
          flexDirection="column"
        >
          <ModalHeader p={0} borderBottomWidth="1px" borderColor={modalSectionBorder} flexShrink={0}>
            <Box
              bgGradient="linear(135deg, rgba(59,130,246,0.95), rgba(14,165,233,0.9))"
              color="white"
              px={{ base: 4, md: 6 }}
              py={{ base: 4, md: 5 }}
            >
              <HStack spacing={4} align="flex-start">
                <Box
                  bg="whiteAlpha.200"
                  borderRadius="full"
                  w="48px"
                  h="48px"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  boxShadow="0 8px 20px rgba(15,118,255,0.35)"
                  flexShrink={0}
                >
                  <Icon as={FaPlus} boxSize="24px" color="white" />
                </Box>
                <VStack align="flex-start" spacing={1} minW={0} pe={8}>
                  <Heading size="md">
                    إدارة أسئلة الامتحان {questionManagerModal.exam ? `- ${questionManagerModal.exam.title}` : ""}
                  </Heading>
                  <Text fontSize="sm" color="whiteAlpha.800">
                    اختر الطريقة المناسبة لإضافة الأسئلة (صورة، صور متعددة، أو مجموعة نصية)
                  </Text>
                </VStack>
              </HStack>
            </Box>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} left={3} right="auto" zIndex={2} />
          <ModalBody flex="1" minH={0} overflowY="auto" overscrollBehavior="contain" py={5}>
            <Tabs
              index={questionManagerModal.tabIndex}
              onChange={(idx) =>
                setQuestionManagerModal((prev) => ({ ...prev, tabIndex: idx }))
              }
              isFitted
              variant="enclosed"
            >
              <TabList overflowX="auto">
                <Tab>سؤال بصورة واحدة</Tab>
                <Tab>صور متعددة</Tab>
                <Tab>مجموعة أسئلة (نص)</Tab>
                <Tab>إضافة من قطعة</Tab>
              </TabList>
              <TabPanels mt={4}>
                <TabPanel px={0}>
                  <VStack spacing={4} align="stretch">
                    <Box
                      borderWidth="1px"
                      borderColor={modalSectionBorder}
                      borderRadius="lg"
                      p={{ base: 3, md: 4 }}
                      bg={modalSectionBg}
                    >
                      <VStack spacing={4} align="stretch">
                        <FormControl isRequired>
                          <FormLabel>نص السؤال</FormLabel>
                          <Textarea
                            placeholder="أدخل نص السؤال"
                            value={singleImageQuestion.text}
                            onChange={(e) =>
                              setSingleImageQuestion((prev) => ({
                                ...prev,
                                text: e.target.value,
                              }))
                            }
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel>صورة السؤال (اختياري)</FormLabel>
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              handleSingleImageFileChange(e.target.files?.[0])
                            }
                            p={1}
                            border="2px dashed"
                            borderColor="blue.300"
                            borderRadius="md"
                            _hover={{ borderColor: "blue.400" }}
                          />
                          {singleImageQuestion.imagePreview && (
                            <Box
                              mt={3}
                              borderRadius="lg"
                              overflow="hidden"
                              borderWidth="1px"
                              borderColor={modalSectionBorder}
                            >
                              <Image
                                src={singleImageQuestion.imagePreview}
                                alt="معاينة السؤال"
                                w="100%"
                                h="220px"
                                objectFit="cover"
                              />
                            </Box>
                          )}
                        </FormControl>
                        <Box>
                          <FormLabel mb={2}>الاختيارات (مطلوبة)</FormLabel>
                          <RadioGroup
                            value={singleImageQuestion.correctIndex.toString()}
                            onChange={(val) =>
                              handleSingleImageCorrectChange(Number(val))
                            }
                          >
                            <VStack align="stretch" spacing={3}>
                              {singleImageQuestion.choices.map((choice, idx) => {
                                const labels = ["A", "B", "C", "D"];
                                return (
                                  <HStack
                                    key={`choice-${idx}`}
                                    borderWidth="1px"
                                    borderColor={modalSectionBorder}
                                    borderRadius="lg"
                                    p={2}
                                    bg={useColorModeValue("white", "gray.800")}
                                  >
                                    <Radio value={idx.toString()} colorScheme="blue" />
                                    <Text fontWeight="bold" minW="20px">
                                      {labels[idx]}:
                                    </Text>
                                    <Input
                                      placeholder={`نص الاختيار ${labels[idx]}`}
                                      value={choice}
                                      onChange={(e) =>
                                        handleSingleImageChoiceChange(idx, e.target.value)
                                      }
                                    />
                                  </HStack>
                                );
                              })}
                            </VStack>
                          </RadioGroup>
                          <Text fontSize="xs" color="gray.500" mt={2}>
                            اختر الإجابة الصحيحة من الخيارات أعلاه
                          </Text>
                        </Box>
                      </VStack>
                    </Box>
                    <Button
                      colorScheme="blue"
                      alignSelf="flex-end"
                      onClick={handleSubmitSingleImageQuestion}
                      isLoading={singleImageLoading}
                    >
                      إضافة السؤال
                    </Button>
                  </VStack>
                </TabPanel>
                <TabPanel px={0}>
                  <VStack spacing={4} align="stretch">
                    <Box
                      borderWidth="1px"
                      borderColor={modalSectionBorder}
                      borderRadius="lg"
                      p={{ base: 3, md: 4 }}
                      bg={modalSectionBg}
                    >
                      <VStack align="stretch" spacing={2}>
                        <FormControl>
                          <FormLabel>اختر الصور (حتى 10 ملفات)</FormLabel>
                          <Input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) => handleSelectImageQuestions(e.target.files)}
                            p={1}
                            border="2px dashed"
                            borderColor="purple.300"
                            borderRadius="md"
                            _hover={{ borderColor: "purple.400" }}
                          />
                        </FormControl>
                        <Text fontSize="sm" color="gray.500">
                          يتم إنشاء اختيارات A/B/C/D تلقائياً. يمكنك تحديد الإجابة الصحيحة لاحقاً من صفحة الامتحان.
                        </Text>
                      </VStack>
                    </Box>
                    {imageQuestionItems.length > 0 && (
                      <VStack align="stretch" spacing={4}>
                        {imageQuestionItems.map((item, index) => (
                          <Box
                            key={item.id}
                            borderWidth="1px"
                            borderColor={modalSectionBorder}
                            borderRadius="xl"
                            p={{ base: 3, md: 4 }}
                            bg={useColorModeValue("white", "gray.800")}
                            boxShadow="sm"
                          >
                            <HStack justify="space-between" mb={3}>
                              <Text fontWeight="bold" color="gray.600">
                                صورة #{index + 1}
                              </Text>
                              <IconButton
                                icon={<FaTimes />}
                                size="sm"
                                variant="ghost"
                                aria-label="إزالة الصورة"
                                onClick={() => handleRemoveImageQuestion(item.id)}
                              />
                            </HStack>
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                              <Box
                                borderRadius="lg"
                                overflow="hidden"
                                borderWidth="1px"
                                borderColor={modalSectionBorder}
                              >
                                <Image
                                  src={item.preview}
                                  alt={`question-${index + 1}`}
                                  w="100%"
                                  h="200px"
                                  objectFit="cover"
                                />
                              </Box>
                            </SimpleGrid>
                          </Box>
                        ))}
                      </VStack>
                    )}
                    <Button
                      colorScheme="purple"
                      alignSelf="flex-end"
                      onClick={handleSubmitImageQuestions}
                      isLoading={imageQuestionsLoading}
                      isDisabled={imageQuestionItems.length === 0}
                    >
                      رفع الأسئلة المصورة
                    </Button>
                  </VStack>
                </TabPanel>
                <TabPanel px={0}>
                  <VStack spacing={4} align="stretch">
                    <Box
                      borderWidth="1px"
                      borderColor={modalSectionBorder}
                      borderRadius="lg"
                      p={{ base: 3, md: 4 }}
                      bg={modalSectionBg}
                    >
                      <Text fontSize="sm" color="gray.600" mb={3}>
                        الصيغة: كل سؤال يتكوّن من سطر أو أكثر لنص السؤال، ثم أربعة أسطر بالترتيب:
                        <strong> a. </strong> ثم <strong> b. </strong> ثم <strong> c. </strong> ثم <strong> d. </strong>
                        يمكن وضع سطر فاضي بين الأسئلة.
                      </Text>
                      <FormControl>
                        <FormLabel>نص الأسئلة (مطلوب)</FormLabel>
                        <Textarea
                          rows={12}
                          placeholder={`أي مما يلي لا يعتبر من الجزيئات العضوية الصغيرة؟\na. الأحماض النووية\nb. الأحماض الأمينية\nc. الأحماض الدهنية\nd. لا توجد إجابة صحيحة\n\nأي المركبات الآتية يحتوي على أقل عدد من جزيئات الجلوكوز؟\na. السليلوز\nb. السكروز\nc. النشا\nd. الكيتين`}
                          value={bulkTextInput}
                          onChange={(e) => setBulkTextInput(e.target.value)}
                        />
                      </FormControl>
                      <FormControl mt={3}>
                        <FormLabel fontSize="sm">
                          الإجابات الصحيحة بالترتيب (اختياري) — مثل: C,D,D,D,C,A,D
                        </FormLabel>
                        <Input
                          placeholder="C, D, D, D, C, A, D"
                          value={bulkCorrectAnswers}
                          onChange={(e) => setBulkCorrectAnswers(e.target.value)}
                        />
                        <Text fontSize="xs" color="gray.500" mt={1}>
                          إن لم تُدخل، تُعامل كل الأسئلة إجابتها الصحيحة A.
                        </Text>
                      </FormControl>
                    </Box>
                    <Button
                      colorScheme="green"
                      alignSelf="flex-end"
                      onClick={handleSubmitBulkTextQuestions}
                      isLoading={bulkTextLoading}
                    >
                      إضافة مجموعة الأسئلة
                    </Button>
                  </VStack>
                </TabPanel>
                <TabPanel px={0}>
                  <VStack spacing={4} align="stretch">
                    <Box
                      borderWidth="1px"
                      borderColor={modalSectionBorder}
                      borderRadius="lg"
                      p={{ base: 3, md: 4 }}
                      bg={modalSectionBg}
                    >
                      <Text fontSize="sm" color="gray.600" mb={3}>
                        أضف كل أسئلة قطعة واحدة مباشرة إلى الامتحان باستخدام معرف القطعة.
                      </Text>
                      <FormControl isRequired>
                        <FormLabel>معرف القطعة (passageId)</FormLabel>
                        <Input
                          type="number"
                          min={1}
                          placeholder="مثال: 44"
                          value={passageIdInput}
                          onChange={(e) => setPassageIdInput(e.target.value)}
                        />
                      </FormControl>
                      <Text fontSize="xs" color="gray.500" mt={2}>
                        سيتم استدعاء API: /api/exams/:examId/questions/from-passage
                      </Text>
                    </Box>
                    <Button
                      colorScheme="teal"
                      alignSelf="flex-end"
                      onClick={handleSubmitPassageQuestions}
                      isLoading={passageLoading}
                    >
                      إضافة أسئلة القطعة
                    </Button>
                  </VStack>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </ModalBody>
          <ModalFooter flexShrink={0}>
            <Button variant="ghost" onClick={resetQuestionManagerState}>
              إغلاق
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
};

export default CourseExamsTab;