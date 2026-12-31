import { Box, Flex, Heading, Icon, Input, InputGroup, InputLeftElement, Text, useColorModeValue } from "@chakra-ui/react";
import { LuInbox, LuSearch } from "react-icons/lu";
import { examQuestionTextSx } from "../../../components/question/FormattedQuestionText";
import { renderFormattedExamText } from "../../../utils/renderFormattedExamText";
import { EXAM_ACCENT, useExamSurface } from "./TeacherExamHeader";

/** أنماط تعتمد على عرض مساحة التقرير نفسها، لأن القائمة الجانبية تغيّر العرض المتاح. */
export const cq = (minWidth, styles) => ({ [`@container report (min-width: ${minWidth}px)`]: styles });

export const REPORT_COLORS = {
  correct: "#16A34A",
  wrong: "#E5484D",
  unanswered: "#F59E0B",
  neutral: "#94A3B8",
  accent: EXAM_ACCENT,
};

export const ANSWER_KINDS = [
  { key: "correct", label: "صحيح", long: "إجابات صحيحة" },
  { key: "wrong", label: "خطأ", long: "إجابات خاطئة" },
  { key: "unanswered", label: "بدون إجابة", long: "بدون إجابة" },
];

export function useReportTones() {
  const dark = useColorModeValue(false, true);
  return dark
    ? {
        correct: { fg: "#86EFAC", bg: "rgba(34,197,94,0.14)", border: "rgba(74,222,128,0.4)" },
        wrong: { fg: "#FCA5A5", bg: "rgba(239,68,68,0.15)", border: "rgba(248,113,113,0.4)" },
        unanswered: { fg: "#FCD34D", bg: "rgba(245,158,11,0.15)", border: "rgba(251,191,36,0.4)" },
        accent: { fg: "#93C5FD", bg: "rgba(59,130,246,0.15)", border: "rgba(96,165,250,0.4)" },
        neutral: { fg: "#CBD5E1", bg: "#263040", border: "#3B475A" },
      }
    : {
        correct: { fg: "#15803D", bg: "#F0FDF4", border: "#BBF7D0" },
        wrong: { fg: "#C81E1E", bg: "#FEF2F2", border: "#FECACA" },
        unanswered: { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
        accent: { fg: "#1D4ED8", bg: "#EFF6FF", border: "#BFDBFE" },
        neutral: { fg: "#475569", bg: "#F1F5F9", border: "#E2E8F0" },
      };
}

export const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

export function questionStats(question) {
  const correct = Number(question.correctCount ?? 0) || 0;
  const unanswered = Number(question.unansweredCount ?? question.unansweredStudents?.length ?? 0) || 0;
  const missed = Number(question.wrongCount ?? 0) || 0;
  const wrong = Math.max(0, missed - unanswered);
  const total = Number(question.statistics?.totalStudents ?? correct + missed) || 0;
  const missRate = total > 0 ? (missed / total) * 100 : 0;
  const difficulty = !total
    ? { key: "none", label: "بدون بيانات", tone: "neutral" }
    : missRate >= 60
      ? { key: "hard", label: "صعب", tone: "wrong" }
      : missRate >= 35
        ? { key: "medium", label: "متوسط", tone: "unanswered" }
        : { key: "easy", label: "سهل", tone: "correct" };
  return { correct, wrong, unanswered, missed, total, rate: pct(correct, total), difficulty };
}

export function plainPreview(question) {
  const clean = String(question?.questionText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean && clean !== "Image Question") return clean;
  return question?.questionImage || clean === "Image Question" ? "سؤال بصورة" : "بدون نص";
}

function textDirection(value) {
  const text = String(value || "");
  if (/[\u0600-\u06FF]/.test(text)) return "rtl";
  return /[A-Za-z]{2,}/.test(text.replace(/<[^>]+>|\\[A-Za-z]+/g, "")) ? "ltr" : undefined;
}

export function PreviewText({ question, ...rest }) {
  const text = plainPreview(question);
  return (
    <Box
      dir={textDirection(text)}
      style={{ textAlign: "right" }}
      sx={{ "& .katex-display": { display: "inline", margin: 0 } }}
      noOfLines={1}
      minW={0}
      fontSize="sm"
      fontWeight="600"
      {...rest}
    >
      {text.includes("$") || text.includes("\\") ? renderFormattedExamText(text) : text}
    </Box>
  );
}

export function ExamText({ value, sx, ...rest }) {
  return (
    <Box
      className="exam-q-text"
      data-exam-q-text=""
      dir={textDirection(value)}
      style={{ textAlign: "right" }}
      overflowWrap="anywhere"
      sx={{ ...examQuestionTextSx, "& .katex-display": { overflowX: "auto", overflowY: "hidden" }, ...sx }}
      {...rest}
    >
      {renderFormattedExamText(value)}
    </Box>
  );
}

export function Panel({ children, ...rest }) {
  const s = useExamSurface();
  return (
    <Box
      bg={s.card}
      borderWidth="1px"
      borderColor={s.border}
      borderRadius="2xl"
      boxShadow={s.shadow}
      minW={0}
      {...rest}
    >
      {children}
    </Box>
  );
}

export function PanelHeader({ title, subtitle, children }) {
  const s = useExamSurface();
  return (
    <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={4}>
      <Box minW={0} flex="1 1 200px">
        <Heading as="h2" fontFamily="inherit" fontSize="md" fontWeight="800" color={s.heading} lineHeight="1.5">
          {title}
        </Heading>
        {subtitle ? (
          <Text fontSize="xs" color={s.muted} mt={0.5} lineHeight="1.7">
            {subtitle}
          </Text>
        ) : null}
      </Box>
      {children}
    </Flex>
  );
}

export function Pill({ tone = "neutral", icon, children, ...rest }) {
  const t = useReportTones()[tone];
  return (
    <Flex
      as="span"
      display="inline-flex"
      align="center"
      gap={1}
      px={2}
      py={0.5}
      borderRadius="md"
      bg={t.bg}
      color={t.fg}
      fontSize="xs"
      fontWeight="700"
      lineHeight="1.6"
      whiteSpace="nowrap"
      flexShrink={0}
      {...rest}
    >
      {icon ? <Icon as={icon} boxSize={3.5} /> : null}
      {children}
    </Flex>
  );
}

export function Dot({ color }) {
  return <Box as="span" w="8px" h="8px" borderRadius="full" bg={color} flexShrink={0} />;
}

export function StackedBar({ segments, h = "8px", ...rest }) {
  const s = useExamSurface();
  const visible = segments.filter((seg) => seg.value > 0);
  return (
    <Flex h={h} gap="2px" borderRadius="full" overflow="hidden" bg={visible.length ? "transparent" : s.hover} {...rest}>
      {visible.map((seg) => (
        <Box key={seg.key} flex={`${seg.value} 1 0`} minW="4px" bg={seg.color} transition="flex-grow 0.3s ease" />
      ))}
    </Flex>
  );
}

export function AnswerBar({ stats, ...rest }) {
  return (
    <StackedBar
      role="img"
      aria-label={ANSWER_KINDS.map((k) => `${k.label} ${stats[k.key]}`).join("، ")}
      segments={ANSWER_KINDS.map((k) => ({ key: k.key, value: stats[k.key], color: REPORT_COLORS[k.key] }))}
      {...rest}
    />
  );
}

export function AnswerLegend() {
  const s = useExamSurface();
  return (
    <Flex wrap="wrap" columnGap={4} rowGap={1} fontSize="xs" color={s.muted} fontWeight="600">
      {ANSWER_KINDS.map((k) => (
        <Flex key={k.key} align="center" gap={1.5}>
          <Dot color={REPORT_COLORS[k.key]} />
          {k.label}
        </Flex>
      ))}
    </Flex>
  );
}

export function StatTile({ label, value, hint, icon, tone = "accent", progress, inset = false }) {
  const s = useExamSurface();
  const t = useReportTones()[tone];
  return (
    <Panel
      p={{ base: 3.5, md: 4 }}
      display="flex"
      flexDirection="column"
      {...(inset ? { bg: s.subtle, borderRadius: "xl", boxShadow: "none" } : {})}
    >
      <Flex align="center" justify="space-between" gap={2} mb={2}>
        <Text fontSize={{ base: "xs", md: "sm" }} fontWeight="600" color={s.muted} lineHeight="1.5">
          {label}
        </Text>
        <Flex w={8} h={8} flexShrink={0} align="center" justify="center" borderRadius="lg" bg={t.bg} color={t.fg}>
          <Icon as={icon} boxSize={4} />
        </Flex>
      </Flex>
      <Text fontSize={{ base: "2xl", md: "28px" }} fontWeight="800" color={s.heading} lineHeight="1.2" sx={{ fontVariantNumeric: "tabular-nums" }}>
        {value}
      </Text>
      {hint ? (
        <Text fontSize="xs" color={s.muted} mt={1} lineHeight="1.6">
          {hint}
        </Text>
      ) : null}
      {progress != null ? (
        <Box mt="auto" pt={3}>
          <Box h="5px" borderRadius="full" bg={s.hover} overflow="hidden">
            <Box h="full" w={`${Math.min(100, Math.max(0, progress))}%`} bg={REPORT_COLORS[tone]} borderRadius="full" />
          </Box>
        </Box>
      ) : null}
    </Panel>
  );
}

export function Segmented({ label, value, onChange, options, isDisabled }) {
  const s = useExamSurface();
  return (
    <Flex role="group" aria-label={label} bg={s.hover} p="3px" gap="2px" borderRadius="lg" maxW="full" wrap="wrap">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Flex
            key={opt.value}
            as="button"
            type="button"
            aria-pressed={active}
            disabled={isDisabled}
            onClick={() => onChange(opt.value)}
            align="center"
            justify="center"
            gap={1.5}
            flex="1 0 auto"
            h="32px"
            px={{ base: 2.5, md: 3 }}
            borderRadius="md"
            fontSize="xs"
            fontWeight={active ? "700" : "600"}
            whiteSpace="nowrap"
            bg={active ? s.card : "transparent"}
            color={active ? s.heading : s.muted}
            boxShadow={active ? "0 1px 2px rgba(15,23,42,0.12)" : "none"}
            _hover={{ color: s.heading }}
            _disabled={{ opacity: 0.6, cursor: "not-allowed" }}
          >
            {opt.dot ? <Dot color={opt.dot} /> : null}
            {opt.label}
            {opt.count != null ? (
              <Box as="span" color={s.muted} fontWeight="600">
                {opt.count}
              </Box>
            ) : null}
          </Flex>
        );
      })}
    </Flex>
  );
}

export function useFieldProps() {
  const s = useExamSurface();
  return {
    h: "38px",
    fontSize: "sm",
    borderRadius: "lg",
    bg: s.card,
    color: s.text,
    borderColor: s.border,
    _hover: { borderColor: s.borderStrong },
    _focusVisible: { borderColor: EXAM_ACCENT, boxShadow: `0 0 0 1px ${EXAM_ACCENT}` },
    sx: { option: { background: s.card, color: s.text } },
  };
}

export function SearchField({ value, onChange, placeholder, ...rest }) {
  const s = useExamSurface();
  const field = useFieldProps();
  return (
    <InputGroup minW={0} {...rest}>
      <InputLeftElement h="100%" pointerEvents="none" color={s.muted}>
        <LuSearch />
      </InputLeftElement>
      <Input {...field} aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </InputGroup>
  );
}

export function EmptyState({ children, icon = LuInbox, action, minH = "120px" }) {
  const s = useExamSurface();
  return (
    <Flex direction="column" align="center" justify="center" gap={3} minH={minH} p={5} textAlign="center" bg={s.subtle} borderRadius="xl" color={s.muted}>
      <Icon as={icon} boxSize={6} />
      <Text fontSize="sm" fontWeight="600" maxW="sm" lineHeight="1.8">
        {children}
      </Text>
      {action}
    </Flex>
  );
}
