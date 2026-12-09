/**
 * شريط علوي خفيف لجلسة امتحان/واجب الطالب — زر عودة + مؤقت + تقدّم مختصر
 */
import {
  Badge,
  Box,
  Button,
  Flex,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { MdArrowForward } from "react-icons/md";
import ExamStudentProgress from "./ExamStudentProgress";

function formatRemainingTime(value) {
  if (value == null) return "--:--";
  const s = Math.max(0, value);
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = (s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export default function ExamStudentSessionHeader({
  examTitle,
  currentIndex,
  totalQuestions,
  answeredCount = 0,
  remainingSeconds,
  scheduleEndAt = null,
  timingMode = null,
  questions,
  studentAnswers,
  onBack,
  onGoToQuestion,
  backDisabled = false,
  hasActiveAttempt = true,
}) {
  const barBg = useColorModeValue("white", "gray.900");
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");
  const titleColor = useColorModeValue("gray.800", "gray.100");
  const hoverBg = useColorModeValue("gray.100", "whiteAlpha.100");
  const timerIdleBg = useColorModeValue("blue.50", "blue.900");
  const timerIdleColor = useColorModeValue("blue.700", "blue.200");
  const noTimeBg = useColorModeValue("gray.100", "whiteAlpha.200");
  const isUrgent = remainingSeconds != null && remainingSeconds < 300;

  const scheduleEndLabel = (() => {
    if (timingMode !== "fixed" || !scheduleEndAt) return null;
    const end = new Date(scheduleEndAt);
    if (Number.isNaN(end.getTime())) return null;
    return end.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
  })();

  return (
    <Box
      as="header"
      position="sticky"
      top={0}
      zIndex={30}
      bg={barBg}
      borderBottomWidth="1px"
      borderColor={border}
      boxShadow="sm"
      pt={0}
      px={{ base: 3, md: 4 }}
      pb={2}
    >
      <Box maxW="4xl" mx="auto">
        <Flex align="center" gap={2} mb={2}>
          <Button
            size="sm"
            variant="ghost"
            borderRadius="lg"
            fontWeight="800"
            color={titleColor}
            leftIcon={<MdArrowForward />}
            onClick={onBack}
            isDisabled={backDisabled}
            px={2}
            h="36px"
            minW="auto"
            _hover={{ bg: hoverBg }}
          >
            عودة
          </Button>

          <Box flex={1} minW={0} textAlign="right">
            <Text
              fontWeight="800"
              fontSize={{ base: "sm", md: "md" }}
              color={titleColor}
              noOfLines={1}
            >
              {examTitle || "الامتحان"}
            </Text>
            <Text fontSize="xs" color={muted} fontWeight="600" noOfLines={1}>
              سؤال {currentIndex + 1} من {totalQuestions}
              {answeredCount > 0 ? ` · ${answeredCount} مجاب` : ""}
              {scheduleEndLabel ? ` · ينتهي ${scheduleEndLabel}` : ""}
            </Text>
          </Box>

          {remainingSeconds != null ? (
            <Badge
              px={2.5}
              py={1.5}
              minW="68px"
              textAlign="center"
              borderRadius="lg"
              fontSize="sm"
              fontFamily="mono"
              fontWeight="800"
              bg={isUrgent ? "red.500" : timerIdleBg}
              color={isUrgent ? "white" : timerIdleColor}
              title={scheduleEndLabel ? `موعد النهاية: ${scheduleEndLabel}` : undefined}
            >
              {formatRemainingTime(remainingSeconds)}
            </Badge>
          ) : (
            <Badge
              px={2}
              py={1.5}
              borderRadius="lg"
              fontSize="xs"
              fontWeight="700"
              bg={noTimeBg}
              color={muted}
            >
              بلا وقت
            </Badge>
          )}
        </Flex>

        <ExamStudentProgress
          remainingSeconds={remainingSeconds}
          answeredCount={answeredCount}
          totalQuestions={totalQuestions}
          questions={questions}
          currentQuestionIndex={currentIndex}
          studentAnswers={studentAnswers}
          showPagination
          hasActiveAttempt={hasActiveAttempt}
          compact
          onGoToQuestion={onGoToQuestion}
        />
      </Box>
    </Box>
  );
}
