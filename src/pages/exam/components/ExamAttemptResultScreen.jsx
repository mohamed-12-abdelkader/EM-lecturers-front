import React from "react";
import {
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  Icon,
  Image,
  SimpleGrid,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaCheckCircle, FaLock, FaTimesCircle } from "react-icons/fa";
import { MdArrowBack } from "react-icons/md";
import { AiOutlineCheckCircle, AiOutlineCloseCircle } from "react-icons/ai";
import FormattedQuestionText from "../../../components/question/FormattedQuestionText";
import { isImageUrl } from "./PlatformExamQuestionCard";
import {
  formatExamDate,
  getAnswerLetterLabel,
  getAnswerTextFromQuestion,
  getAnswersVisibilityInfo,
} from "../../../utils/examAttemptResultUtils";

function StatCard({ icon, label, value, colorScheme = "blue" }) {
  const bg = useColorModeValue(`${colorScheme}.50`, `${colorScheme}.900`);
  const border = useColorModeValue(`${colorScheme}.200`, `${colorScheme}.700`);

  return (
    <Box
      flex={1}
      p={4}
      borderRadius="2xl"
      bg={bg}
      borderWidth="1px"
      borderColor={border}
      textAlign="center"
    >
      <Icon as={icon} boxSize={6} color={`${colorScheme}.500`} mb={2} />
      <Text fontSize="2xl" fontWeight="bold" color="gray.800" _dark={{ color: "white" }}>
        {value}
      </Text>
      <Text fontSize="sm" color="gray.600" _dark={{ color: "gray.300" }}>
        {label}
      </Text>
    </Box>
  );
}

function WrongQuestionCard({ question, index, onZoomImage, showAsReview = false }) {
  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.700");
  const imageFrameBg = useColorModeValue("gray.50", "gray.900");
  const isEssay = String(question.type || "").toUpperCase() === "ESSAY";
  const isCorrect = question.isCorrect === true;
  const statusScheme = question.isCorrect == null ? "red" : isCorrect ? "green" : "red";
  const yourAnswer = question.yourAnswer;
  const correctAnswers = Array.isArray(question.correctAnswers) && question.correctAnswers.length
    ? question.correctAnswers
    : [question.correctAnswer, question.correctAnswer2].filter(Boolean);
  const yourText =
    (question.yourAnswerText && String(question.yourAnswerText).trim()) ||
    (!isEssay ? getAnswerTextFromQuestion(question, yourAnswer) : "");
  const correctParts = correctAnswers.map((letter) => ({
    letter,
    text: getAnswerTextFromQuestion(question, letter),
  }));
  const correctText = isEssay
    ? (question.correctAnswerText && String(question.correctAnswerText).trim()) || "—"
    : correctParts.length > 1
      ? correctParts.map((p) => `${getAnswerLetterLabel(p.letter)} — ${p.text}`).join(" · ")
      : correctParts[0]?.text ||
        (question.correctAnswerText && String(question.correctAnswerText).trim()) ||
        "—";
  const correctLettersLabel = correctAnswers
    .map((letter) => getAnswerLetterLabel(letter))
    .filter(Boolean)
    .join(" / ");
  const yourImg = yourText && isImageUrl(yourText) ? yourText : null;
  const yourAnswerImages = Array.isArray(question.yourAnswerImages) ? question.yourAnswerImages : [];
  const correctImg = isEssay
    ? question.correctAnswerImage || null
    : correctParts.length === 1 && correctParts[0]?.text && isImageUrl(correctParts[0].text)
      ? correctParts[0].text
      : null;

  return (
    <Box
      p={{ base: 4, md: 5 }}
      borderRadius="2xl"
      borderWidth="1px"
      borderColor={question.isCorrect == null ? border : `${statusScheme}.200`}
      borderRightWidth="4px"
      borderRightColor={question.isCorrect == null ? "red.400" : `${statusScheme}.400`}
      bg={cardBg}
      boxShadow="sm"
    >
      <HStack justify="space-between" mb={3} wrap="wrap">
        <Badge colorScheme={statusScheme} borderRadius="full" px={3}>
          {showAsReview
            ? `سؤال ${index + 1}`
            : `سؤال خاطئ ${index + 1}`}
        </Badge>
        <HStack spacing={2}>
          {showAsReview && question.isCorrect != null ? (
            <Badge colorScheme={isCorrect ? "green" : "red"} borderRadius="full" px={3}>
              {isCorrect ? "صحيح" : "خطأ"}
            </Badge>
          ) : null}
          {isEssay ? (
            <Badge colorScheme="purple" borderRadius="full" px={3}>
              مقالي
            </Badge>
          ) : null}
          {String(question.type || "").toUpperCase() === "IMAGE" ? (
            <Badge colorScheme="blue" borderRadius="full" px={3}>
              صورة
            </Badge>
          ) : null}
          {question.unanswered ? (
            <Badge colorScheme="orange" borderRadius="full" px={3}>
              بدون إجابة
            </Badge>
          ) : null}
        </HStack>
      </HStack>

      {question.questionText ? (
        <FormattedQuestionText
          value={question.questionText}
          fontSize="md"
          color="gray.800"
          mb={3}
          lineHeight="1.9"
        />
      ) : null}

      {question.questionImage ? (
        <Box
          mb={4}
          cursor="pointer"
          onClick={() => onZoomImage?.(question.questionImage)}
          borderWidth="1px"
          borderColor={border}
          borderRadius="xl"
          overflow="hidden"
          bg={imageFrameBg}
          p={2}
        >
          <Image
            src={question.questionImage}
            alt="صورة السؤال"
            maxH={{ base: "280px", md: "360px" }}
            w="100%"
            borderRadius="lg"
            objectFit="contain"
          />
        </Box>
      ) : !question.questionText ? (
        <Text fontSize="sm" color="gray.500" mb={3}>
          سؤال بصورة
        </Text>
      ) : null}

      <VStack align="stretch" spacing={3}>
        <Box
          p={3}
          borderRadius="xl"
          bg="red.50"
          borderWidth="1px"
          borderColor="red.200"
          _dark={{ bg: "red.900", borderColor: "red.700" }}
        >
          <HStack align="start" spacing={2}>
            <AiOutlineCloseCircle color="#DC2626" size={18} style={{ marginTop: 4, flexShrink: 0 }} />
            <Box flex={1}>
              <Text fontSize="sm" fontWeight="bold" color="red.600" mb={1}>
                إجابتك{" "}
                {!isEssay && yourAnswer ? `(${getAnswerLetterLabel(yourAnswer)})` : ""}
              </Text>
              <FormattedQuestionText
                value={
                  question.unanswered
                    ? "لم يجب"
                    : yourImg
                      ? "صورة"
                      : yourText || (yourAnswerImages.length ? "صورة مرفقة" : "—")
                }
                fontSize="sm"
                color="red.600"
              />
              {yourImg && (
                <Image
                  src={yourImg}
                  mt={2}
                  maxH="120px"
                  objectFit="contain"
                  borderRadius="md"
                  cursor="pointer"
                  onClick={() => onZoomImage?.(yourImg)}
                />
              )}
              {yourAnswerImages.map((src) => (
                <Image
                  key={src}
                  src={src}
                  mt={2}
                  maxH="140px"
                  objectFit="contain"
                  borderRadius="md"
                  cursor="pointer"
                  onClick={() => onZoomImage?.(src)}
                />
              ))}
            </Box>
          </HStack>
        </Box>

        <Box
          p={3}
          borderRadius="xl"
          bg="green.50"
          borderWidth="1px"
          borderColor="green.200"
          _dark={{ bg: "green.900", borderColor: "green.700" }}
        >
          <HStack align="start" spacing={2}>
            <AiOutlineCheckCircle color="#16A34A" size={18} style={{ marginTop: 4, flexShrink: 0 }} />
            <Box flex={1}>
              <Text fontSize="sm" fontWeight="bold" color="green.600" mb={1}>
                {isEssay
                  ? "الإجابة النموذجية"
                  : `الإجابة الصحيحة${correctLettersLabel ? ` (${correctLettersLabel})` : ""}`}
              </Text>
              <FormattedQuestionText
                value={correctImg && !correctText ? "صورة" : correctText}
                fontSize="sm"
                color="green.600"
              />
              {correctImg && (
                <Image
                  src={correctImg}
                  mt={2}
                  maxH="120px"
                  objectFit="contain"
                  borderRadius="md"
                  cursor="pointer"
                  onClick={() => onZoomImage?.(correctImg)}
                />
              )}
            </Box>
          </HStack>
        </Box>
      </VStack>
    </Box>
  );
}

export default function ExamAttemptResultScreen({
  result,
  examTitle,
  onBack,
  onZoomImage,
  pageBg,
  compactTop = false,
}) {
  const cardBg = useColorModeValue("white", "gray.800");
  const cardBorder = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.600", "gray.300");
  const headingColor = useColorModeValue("gray.800", "white");
  const visibilityInfo = getAnswersVisibilityInfo(result);
  const isBlocked = result?.mode === "blocked";
  const scorePercent =
    result?.maxGrade > 0
      ? Math.round((result.totalGrade / result.maxGrade) * 100)
      : 0;

  return (
    <Box
      minH="100dvh"
      bg={pageBg}
      pt={compactTop ? { base: "max(16px, env(safe-area-inset-top))", md: 8 } : "96px"}
      pb={10}
      dir="rtl"
    >
      <Container maxW="3xl">
        <Box
          borderRadius="3xl"
          borderWidth="1px"
          borderColor={cardBorder}
          bg={cardBg}
          overflow="hidden"
          boxShadow="xl"
        >
          <Box h="4px" bgGradient="linear(to-r, blue.500, orange.500)" />

          <VStack spacing={6} align="stretch" p={{ base: 5, md: 8 }}>
            <VStack spacing={3} textAlign="center">
              <Flex
                w={16}
                h={16}
                borderRadius="2xl"
                bg={isBlocked ? "orange.100" : "green.100"}
                color={isBlocked ? "orange.500" : "green.500"}
                align="center"
                justify="center"
              >
                <Icon as={isBlocked ? FaLock : FaCheckCircle} boxSize={8} />
              </Flex>
              <Heading size="lg" color={headingColor}>
                {result?.title || "نتيجة الامتحان"}
              </Heading>
              {examTitle && (
                <Text fontSize="md" color={muted}>
                  {examTitle}
                </Text>
              )}
              {result?.message && (
                <Text fontSize="sm" color="orange.600" lineHeight="1.8" maxW="lg">
                  {result.message}
                </Text>
              )}
              {Array.isArray(result?.essayQuestions) &&
                result.essayQuestions.some((item) => item.pending) && (
                <VStack align="stretch" spacing={2} w="full" maxW="lg">
                  {result.essayQuestions
                    .filter((item) => item.pending)
                    .map((item) => (
                      <Box key={item.questionId} p={3} borderWidth="1px" borderRadius="xl" textAlign="right">
                        <Text fontWeight="700" fontSize="sm">{item.statusLabel}</Text>
                        <Text fontSize="sm" color={muted}>
                          الدرجة معلّقة حتى مراجعة المدرس
                        </Text>
                        {item.teacherNote && <Text fontSize="sm">{item.teacherNote}</Text>}
                      </Box>
                    ))}
                </VStack>
              )}
            </VStack>

            <Box textAlign="center" py={2}>
              <Text fontSize="5xl" fontWeight="bold" color="blue.600" lineHeight="1">
                {result?.totalGrade ?? 0}
              </Text>
              <Text fontSize="lg" color={muted}>
                من {result?.maxGrade ?? 0}
              </Text>
              <Badge mt={3} colorScheme={scorePercent >= 50 ? "green" : "orange"} borderRadius="full" px={3} py={1}>
                {scorePercent}%
              </Badge>
            </Box>

            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
              <StatCard
                icon={FaCheckCircle}
                label="إجابات صحيحة"
                value={result?.correctCount ?? 0}
                colorScheme="green"
              />
              <StatCard
                icon={FaTimesCircle}
                label="إجابات خاطئة"
                value={result?.wrongCount ?? result?.wrongQuestions?.length ?? 0}
                colorScheme="red"
              />
            </SimpleGrid>

            <HStack justify="space-between" flexWrap="wrap" gap={2}>
              <Text fontSize="sm" color={muted}>
                تاريخ التسليم: {formatExamDate(result?.submittedAt)}
              </Text>
              {result?.attemptNumber ? (
                <Badge colorScheme="gray" borderRadius="full">
                  المحاولة {result.attemptNumber}
                </Badge>
              ) : result?.attemptId ? (
                <Badge colorScheme="gray" borderRadius="full">
                  محاولة #{result.attemptId}
                </Badge>
              ) : null}
            </HStack>

            {visibilityInfo && (
              <Box
                p={4}
                borderRadius="xl"
                bg={`${visibilityInfo.colorScheme}.50`}
                borderWidth="1px"
                borderColor={`${visibilityInfo.colorScheme}.200`}
              >
                <Text fontSize="sm" color={`${visibilityInfo.colorScheme}.700`} lineHeight="1.8">
                  {visibilityInfo.text}
                </Text>
              </Box>
            )}

            {result?.showAnswers !== false &&
              (result?.questions?.length > 0 || result?.wrongQuestions?.length > 0) && (
              <VStack align="stretch" spacing={4}>
                <Heading size="sm" color={headingColor}>
                  {result?.questions?.length > 0
                    ? `مراجعة الأسئلة (${result.questions.length})`
                    : `مراجعة الأسئلة الخاطئة (${result.wrongQuestions.length})`}
                </Heading>
                {(result?.questions?.length > 0
                  ? result.questions
                  : result.wrongQuestions
                ).map((question, index) => (
                  <WrongQuestionCard
                    key={`${question.questionId ?? question.id ?? "q"}-${index}`}
                    question={question}
                    index={index}
                    onZoomImage={onZoomImage}
                    showAsReview={result?.questions?.length > 0}
                  />
                ))}
              </VStack>
            )}

            {result?.showAnswers === false && (
              <Box
                p={4}
                borderRadius="xl"
                bg="gray.50"
                borderWidth="1px"
                borderColor="gray.200"
                textAlign="center"
              >
                <Text fontSize="sm" color={muted} lineHeight="1.8">
                  الإجابات التفصيلية غير متاحة بعد. ستظهر حسب إعدادات المدرس.
                </Text>
              </Box>
            )}

            <Button
              colorScheme="blue"
              size="lg"
              w="full"
              borderRadius="xl"
              leftIcon={<MdArrowBack />}
              onClick={onBack}
            >
              العودة
            </Button>
          </VStack>
        </Box>
      </Container>
    </Box>
  );
}
