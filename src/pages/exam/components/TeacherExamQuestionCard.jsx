import { Box, Flex, Icon, Image, SimpleGrid, Spinner, Text, Tooltip, VStack, useColorModeValue } from "@chakra-ui/react";
import { LuAlertCircle, LuCheck, LuMaximize2, LuPenLine } from "react-icons/lu";
import { examQuestionTextSx } from "../../../components/question/FormattedQuestionText";
import { renderFormattedExamText } from "../../../utils/renderFormattedExamText";
import { ExamPassageBlock } from "./ExamQuestionDisplay";
import { EXAM_ACCENT, useExamSurface } from "./TeacherExamHeader";

const ARABIC_LETTERS = ["أ", "ب", "ج", "د"];

const textProps = { sx: examQuestionTextSx, className: "exam-q-text", "data-exam-q-text": "" };

function choiceHandlers(onToggle) {
  return {
    role: "checkbox",
    tabIndex: 0,
    onClick: onToggle,
    onKeyDown: (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onToggle();
      }
    },
    _focusVisible: { outline: `2px solid ${EXAM_ACCENT}`, outlineOffset: "2px" },
  };
}

function QuestionImage({ src, onZoom, maxH }) {
  const s = useExamSurface();
  return (
    <Box position="relative" borderRadius="xl" borderWidth="1px" borderColor={s.border} bg={s.subtle} overflow="hidden">
      <Image
        src={src}
        alt="صورة السؤال"
        w="100%"
        h="auto"
        maxH={maxH}
        minH="80px"
        objectFit="contain"
        display="block"
        p={3}
        loading="lazy"
        decoding="async"
        cursor="zoom-in"
        onClick={() => onZoom(src)}
        onError={(e) => {
          if (!e.target.dataset.retried) {
            e.target.dataset.retried = "1";
            e.target.src = `${src}${src.includes("?") ? "&" : "?"}t=${Date.now()}`;
          }
        }}
        fallback={
          <Flex minH="80px" align="center" justify="center">
            <Spinner size="sm" color={EXAM_ACCENT} />
          </Flex>
        }
      />
      <Tooltip label="تكبير الصورة" hasArrow fontSize="xs">
        <Flex
          as="button"
          type="button"
          aria-label="تكبير الصورة"
          position="absolute"
          bottom={2}
          left={2}
          w={8}
          h={8}
          align="center"
          justify="center"
          borderRadius="lg"
          bg="blackAlpha.700"
          color="white"
          _hover={{ bg: "blackAlpha.800" }}
          onClick={() => onZoom(src)}
        >
          <Icon as={LuMaximize2} boxSize={3.5} />
        </Flex>
      </Tooltip>
    </Box>
  );
}

function LetterBadge({ label, correct }) {
  const s = useExamSurface();
  return (
    <Flex
      w={7}
      h={7}
      flexShrink={0}
      align="center"
      justify="center"
      borderRadius="lg"
      fontSize="xs"
      fontWeight="700"
      bg={correct ? "#16A34A" : s.hover}
      color={correct ? "white" : s.text}
      transition="background 0.15s"
    >
      {label}
    </Flex>
  );
}

export default function TeacherExamQuestionCard({
  question,
  index,
  pending,
  onSetCorrect,
  onZoomImage,
  actions,
  isTourTarget = false,
}) {
  const s = useExamSurface();
  const okBg = useColorModeValue("#F0FDF4", "rgba(34,197,94,0.12)");
  const okBorder = useColorModeValue("#86EFAC", "rgba(74,222,128,0.5)");
  const okText = useColorModeValue("#166534", "#BBF7D0");
  const okIcon = useColorModeValue("#16A34A", "#4ADE80");
  const warnText = useColorModeValue("#B45309", "#FCD34D");

  const hasText = Boolean(question.text?.trim());
  const hasImage = Boolean(question.image);
  const isEssay = String(question.type || "").toUpperCase() === "ESSAY";
  const isImageQuestion = !isEssay && (question.type === "IMAGE" || (!hasText && hasImage));
  const passage =
    question.passageText || question.passage?.content || question.passage?.text || question.passage?.passageText;

  const choices = (question.choices || []).map((c, i) => ({ ...c, label: ARABIC_LETTERS[i] || c.letter }));
  const textChoices = choices.filter((c) => !c.isImageOnly && !c.image);
  const imageChoices = choices.filter((c) => c.isImageOnly || c.image);
  const correctCount = choices.filter((c) => c.is_correct).length;

  const choiceStyle = (c) => ({
    borderWidth: "1px",
    borderRadius: "xl",
    borderColor: c.is_correct ? okBorder : s.border,
    bg: c.is_correct ? okBg : s.card,
    cursor: "pointer",
    transition: "background 0.15s, border-color 0.15s",
    _hover: c.is_correct ? { borderColor: okIcon } : { bg: s.subtle, borderColor: s.borderStrong },
    "aria-checked": Boolean(c.is_correct),
    ...choiceHandlers(() => onSetCorrect(question.id, c.id)),
  });

  const tooltip = (c) =>
    c.is_correct ? "إجابة صحيحة — اضغط لإلغاء التحديد" : "اضغط لتحديد إجابة صحيحة (حتى إجابتين)";

  return (
    <Flex
      as="article"
      direction="column"
      data-tour-id={isTourTarget ? "exam-question-card" : undefined}
      bg={s.card}
      borderWidth="1px"
      borderColor={s.border}
      borderRadius="2xl"
      boxShadow={s.shadow}
      h="full"
      minW={0}
      overflow="hidden"
      transition="border-color 0.15s"
      _hover={{ borderColor: s.borderStrong }}
    >
      <Flex align="center" justify="space-between" gap={2} px={{ base: 3.5, md: 5 }} py={2.5} borderBottomWidth="1px" borderColor={s.border}>
        <Flex align="center" gap={2.5} minW={0} wrap="wrap">
          <Flex
            minW={8}
            h={8}
            px={1.5}
            align="center"
            justify="center"
            borderRadius="lg"
            bg={s.accentSoft}
            color={s.accent}
            fontSize="sm"
            fontWeight="800"
            aria-label={`السؤال ${index + 1}`}
          >
            {index + 1}
          </Flex>
          <Text fontSize="xs" fontWeight="600" color={s.text}>
            {isEssay ? "مقالي" : isImageQuestion ? "سؤال مصوّر" : "اختيار من متعدد"}
            {question.passageText || question.passage ? " · قطعة" : ""}
          </Text>
          <Box w="1px" h={3} bg={s.borderStrong} />
          <Text fontSize="xs" fontWeight="500" color={s.muted}>
            {question.grade ?? 1} درجة
          </Text>
        </Flex>
        <Flex align="center" gap={0.5} flexShrink={0}>
          {actions}
        </Flex>
      </Flex>

      <VStack align="stretch" spacing={4} p={{ base: 3.5, md: 5 }} flex={1}>
        {passage ? (
          <Box>
            <ExamPassageBlock content={passage} variant="teacher" />
          </Box>
        ) : null}

        {isImageQuestion && hasImage ? <QuestionImage src={question.image} onZoom={onZoomImage} maxH="240px" /> : null}

        {hasText ? (
          <Text fontSize="md" fontWeight="600" color={s.heading} lineHeight="1.9" overflowWrap="anywhere" {...textProps}>
            {renderFormattedExamText(question.text)}
          </Text>
        ) : null}

        {!isImageQuestion && hasImage ? <QuestionImage src={question.image} onZoom={onZoomImage} maxH="200px" /> : null}

        {!hasText && !hasImage ? (
          <Text fontSize="sm" color={s.muted}>
            سؤال {index + 1}
          </Text>
        ) : null}

        {isEssay ? (
          <Flex align="center" gap={2.5} p={3.5} borderRadius="xl" bg={s.subtle} borderWidth="1px" borderStyle="dashed" borderColor={s.borderStrong} color={s.muted}>
            <Icon as={LuPenLine} boxSize={4} flexShrink={0} />
            <Text fontSize="sm">يُصحَّح السؤال المقالي آليًا، ثم يراجعه المدرس عند الحاجة.</Text>
          </Flex>
        ) : choices.length ? (
          <Box data-tour-id={isTourTarget ? "exam-question-choices" : undefined}>
            {textChoices.length ? (
              <SimpleGrid columns={1} spacing={2} mb={imageChoices.length ? 3 : 0}>
                {textChoices.map((c, i) => (
                  <Tooltip key={c.id ?? i} label={tooltip(c)} hasArrow openDelay={600} fontSize="xs">
                    <Flex align="center" gap={3} px={3} py={2} minH="46px" {...choiceStyle(c)}>
                      <LetterBadge label={c.label} correct={c.is_correct} />
                      <Text
                        flex={1}
                        minW={0}
                        fontSize="sm"
                        fontWeight={c.is_correct ? "700" : "500"}
                        color={c.is_correct ? okText : s.text}
                        lineHeight="1.75"
                        overflowWrap="anywhere"
                        {...textProps}
                      >
                        {renderFormattedExamText(c.text)}
                      </Text>
                      {c.is_correct ? <Icon as={LuCheck} color={okIcon} boxSize={4} strokeWidth={3} flexShrink={0} /> : null}
                    </Flex>
                  </Tooltip>
                ))}
              </SimpleGrid>
            ) : null}

            {imageChoices.length ? (
              <SimpleGrid columns={{ base: 2, md: imageChoices.length >= 4 ? 4 : 2 }} spacing={2}>
                {imageChoices.map((c, i) => (
                  <Box key={c.id ?? i} p={2} {...choiceStyle(c)}>
                    <Flex align="center" justify="space-between" mb={2}>
                      <LetterBadge label={c.label} correct={c.is_correct} />
                      {c.is_correct ? <Icon as={LuCheck} color={okIcon} boxSize={4} strokeWidth={3} /> : null}
                    </Flex>
                    {c.text && !c.isImageOnly ? (
                      <Text fontSize="xs" mb={1.5} lineHeight="1.6" noOfLines={2} color={s.text} {...textProps}>
                        {renderFormattedExamText(c.text)}
                      </Text>
                    ) : null}
                    {c.image ? (
                      <Image
                        src={c.image}
                        alt={`الخيار ${c.label}`}
                        w="100%"
                        maxH={c.isImageOnly ? "120px" : "80px"}
                        objectFit="contain"
                        borderRadius="md"
                        loading="lazy"
                        cursor="zoom-in"
                        onClick={(e) => {
                          e.stopPropagation();
                          onZoomImage(c.image);
                        }}
                      />
                    ) : null}
                  </Box>
                ))}
              </SimpleGrid>
            ) : null}
          </Box>
        ) : null}
      </VStack>

      {!isEssay && choices.length && (pending || correctCount !== 1) ? (
        <Flex align="center" gap={2} px={{ base: 3.5, md: 5 }} py={2} bg={s.subtle} borderTopWidth="1px" borderColor={s.border} fontSize="xs" fontWeight="600">
          {pending ? (
            <>
              <Spinner size="xs" color={EXAM_ACCENT} />
              <Text color={s.muted}>جارٍ حفظ الإجابة…</Text>
            </>
          ) : correctCount === 0 ? (
            <>
              <Icon as={LuAlertCircle} color={warnText} boxSize={3.5} />
              <Text color={warnText}>لم تُحدَّد إجابة صحيحة بعد</Text>
            </>
          ) : (
            <>
              <Icon as={LuCheck} color={okIcon} boxSize={3.5} />
              <Text color={s.muted}>إجابتان مقبولتان لهذا السؤال</Text>
            </>
          )}
        </Flex>
      ) : null}
    </Flex>
  );
}
