import { useMemo, useState } from "react";
import { Box, Flex, Grid, Icon, IconButton, Image, Select, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { LuCheck, LuChevronLeft, LuChevronRight, LuMaximize2 } from "react-icons/lu";
import { isImageUrl } from "./PlatformExamQuestionCard";
import { ExamButton, useExamSurface } from "./TeacherExamHeader";
import {
  ANSWER_KINDS,
  AnswerBar,
  AnswerLegend,
  Dot,
  EmptyState,
  ExamText,
  Panel,
  PanelHeader,
  Pill,
  REPORT_COLORS,
  SearchField,
  Segmented,
  cq,
  pct,
  PreviewText,
  useFieldProps,
  useReportTones,
} from "./ExamReportUi";

const PAGE_SIZE = 10;
const LETTERS = ["A", "B", "C", "D"];

const SORT_OPTIONS = [
  { value: "most-errors", label: "الأكثر خطأً" },
  { value: "least-errors", label: "الأقل خطأً" },
  { value: "order", label: "ترتيب الامتحان" },
];

function sortReportQuestions(list, sort) {
  return [...list].sort((a, b) => {
    if (sort !== "order") {
      const diff = a.stats.missed - b.stats.missed;
      if (diff) return sort === "most-errors" ? -diff : diff;
    }
    return a.displayNumber - b.displayNumber;
  });
}

const DIFFICULTY_FILTERS = [
  { value: "all", label: "الكل" },
  { value: "hard", label: "صعب", dot: REPORT_COLORS.wrong },
  { value: "medium", label: "متوسط", dot: REPORT_COLORS.unanswered },
  { value: "easy", label: "سهل", dot: REPORT_COLORS.correct },
];

function NumberBadge({ n }) {
  const s = useExamSurface();
  return (
    <Flex minW={8} h={8} px={1.5} flexShrink={0} align="center" justify="center" borderRadius="lg" bg={s.accentSoft} color={s.accent} fontSize="sm" fontWeight="800">
      {n}
    </Flex>
  );
}

export function AnswerDistribution({ questions, overall }) {
  const s = useExamSurface();
  const totals = questions.length
    ? questions.reduce(
        (acc, q) => {
          ANSWER_KINDS.forEach((k) => (acc[k.key] += q.stats[k.key]));
          return acc;
        },
        { correct: 0, wrong: 0, unanswered: 0 },
      )
    : {
        correct: Number(overall.totalCorrect ?? 0),
        unanswered: Number(overall.totalUnanswered ?? 0),
        wrong: Math.max(0, Number(overall.totalWrong ?? 0) - Number(overall.totalUnanswered ?? 0)),
      };
  const total = totals.correct + totals.wrong + totals.unanswered;
  const r = 52;
  const c = 2 * Math.PI * r;
  const active = ANSWER_KINDS.filter((k) => totals[k.key] > 0);
  const gap = active.length > 1 ? 3 : 0;
  let offset = 0;

  return (
    <Panel p={{ base: 4, md: 5 }}>
      <PanelHeader title="توزيع الإجابات" subtitle="نسبة الصحيح والخطأ والمتروك في الامتحان كله" />
      {total === 0 ? (
        <EmptyState minH="200px">لا توجد إجابات بعد</EmptyState>
      ) : (
        <Flex
          align="center"
          gap={5}
          sx={{ flexDirection: "column", ...cq(520, { flexDirection: "row" }), ...cq(940, { flexDirection: "column" }) }}
        >
          <Box position="relative" w="168px" h="168px" flexShrink={0}>
            <svg viewBox="0 0 128 128" width="100%" height="100%" style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
              <circle cx="64" cy="64" r={r} fill="none" stroke={s.hover} strokeWidth="14" />
              {active.map((k) => {
                const len = (totals[k.key] / total) * c;
                const dash = Math.max(1.5, len - gap);
                const el = (
                  <circle key={k.key} cx="64" cy="64" r={r} fill="none" stroke={REPORT_COLORS[k.key]} strokeWidth="14" strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-offset} />
                );
                offset += len;
                return el;
              })}
            </svg>
            <Flex position="absolute" inset={0} direction="column" align="center" justify="center">
              <Text fontSize="2xl" fontWeight="800" color={s.heading} lineHeight="1.1">
                {total}
              </Text>
              <Text fontSize="xs" color={s.muted} fontWeight="600">
                إجابة
              </Text>
            </Flex>
          </Box>
          <VStack align="stretch" spacing={0} flex={1} w="full" minW={0}>
            {ANSWER_KINDS.map((k, i) => (
              <Flex key={k.key} align="center" gap={2.5} py={2.5} borderTopWidth={i ? "1px" : 0} borderColor={s.border} fontSize="sm">
                <Dot color={REPORT_COLORS[k.key]} />
                <Text flex={1} color={s.text} fontWeight="600">
                  {k.label}
                </Text>
                <Text color={s.muted}>{totals[k.key]}</Text>
                <Text w="48px" textAlign="end" fontWeight="800" color={s.heading}>
                  {pct(totals[k.key], total)}%
                </Text>
              </Flex>
            ))}
          </VStack>
        </Flex>
      )}
    </Panel>
  );
}

export function ProblemQuestions({ items, questions, onOpen }) {
  const s = useExamSurface();
  const tones = useReportTones();
  const byId = new Map(questions.map((q) => [String(q.questionId), q]));
  return (
    <Panel p={{ base: 4, md: 5 }}>
      <PanelHeader title="أسئلة تحتاج مراجعة" subtitle="الأكثر في الأخطاء والأسئلة المتروكة" />
      <VStack align="stretch" spacing={1}>
        {items.map((item, idx) => {
          const q = item.questionId != null ? byId.get(String(item.questionId)) : null;
          const missed = item.wrongAnswers ?? item.wrongCount ?? q?.stats.missed ?? 0;
          const rate = Math.round(Number(item.wrongPercentage) || (q ? pct(missed, q.stats.total) : 0));
          return (
            <Flex
              key={item.questionId ?? idx}
              as={q ? "button" : "div"}
              type={q ? "button" : undefined}
              onClick={q ? () => onOpen(q.displayNumber) : undefined}
              align="center"
              gap={3}
              p={2}
              mx={-2}
              borderRadius="lg"
              textAlign="start"
              _hover={q ? { bg: s.hover } : undefined}
            >
              <NumberBadge n={q?.displayNumber ?? idx + 1} />
              <Box flex={1} minW={0}>
                <PreviewText question={q || item} color={s.text} />
                <Text fontSize="xs" color={s.muted}>
                  {missed} خطأ أو متروك
                </Text>
              </Box>
              <Text fontSize="sm" fontWeight="800" color={tones.wrong.fg}>
                {rate}%
              </Text>
            </Flex>
          );
        })}
      </VStack>
    </Panel>
  );
}

function Pager({ page, pages, onChange }) {
  const s = useExamSurface();
  if (pages <= 1) return null;
  const btn = { size: "sm", variant: "outline", borderRadius: "lg", borderColor: s.border, color: s.text };
  return (
    <Flex align="center" justify="center" gap={3} mt={4}>
      <IconButton {...btn} aria-label="الصفحة السابقة" icon={<LuChevronRight />} isDisabled={page <= 1} onClick={() => onChange(page - 1)} />
      <Text fontSize="sm" color={s.muted} fontWeight="600">
        صفحة {page} من {pages}
      </Text>
      <IconButton {...btn} aria-label="الصفحة التالية" icon={<LuChevronLeft />} isDisabled={page >= pages} onClick={() => onChange(page + 1)} />
    </Flex>
  );
}

function useQuestionFilters(questions, initialSort) {
  const [sort, setSort] = useState(initialSort);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const list = useMemo(() => {
    const term = query.trim().toLowerCase();
    return sortReportQuestions(questions, sort).filter(
      (q) =>
        (filter === "all" || q.stats.difficulty.key === filter) &&
        (!term || String(q.displayNumber) === term || String(q.questionText || "").toLowerCase().includes(term)),
    );
  }, [questions, sort, filter, query]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const wrap = (setter) => (v) => {
    setter(v);
    setPage(1);
  };
  const filterOptions = DIFFICULTY_FILTERS.map((f) => ({
    ...f,
    count: f.value === "all" ? questions.length : questions.filter((q) => q.stats.difficulty.key === f.value).length,
  }));
  return {
    sort, filter, query, list, pages, page: current, setPage, filterOptions,
    setSort: wrap(setSort), setFilter: wrap(setFilter), setQuery: wrap(setQuery),
    visible: list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
  };
}

function FilterBar({ f, withSearch }) {
  const field = useFieldProps();
  return (
    <Flex wrap="wrap" gap={2} align="center" mb={4}>
      {withSearch ? <SearchField value={f.query} onChange={f.setQuery} placeholder="ابحث برقم السؤال أو نصه..." flex="1 1 220px" /> : null}
      <Box maxW="full" minW={0}>
        <Segmented label="تصفية حسب الصعوبة" value={f.filter} onChange={f.setFilter} options={f.filterOptions} />
      </Box>
      <Box flex={{ base: "1 1 140px", md: "0 0 150px" }} ms={{ md: "auto" }}>
        <Select {...field} aria-label="ترتيب الأسئلة" value={f.sort} onChange={(e) => f.setSort(e.target.value)}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Box>
    </Flex>
  );
}

const ROW_WIDE = {
  gridTemplateColumns: "32px minmax(0, 1.4fr) minmax(80px, 1fr) 126px 44px",
  gridTemplateAreas: '"num text bar counts rate"',
  columnGap: "12px",
};

const WIDE = "@container perf (min-width: 540px)";

export function QuestionPerformance({ questions, onOpen }) {
  const s = useExamSurface();
  const tones = useReportTones();
  const f = useQuestionFilters(questions, "order");
  const rowGrid = {
    display: "grid",
    alignItems: "center",
    gridTemplateColumns: "32px minmax(0, 1fr) auto",
    gridTemplateAreas: '"num text rate" "bar bar bar" "counts counts counts"',
    columnGap: "10px",
    rowGap: "8px",
    [WIDE]: ROW_WIDE,
  };

  return (
    <Panel p={{ base: 4, md: 5 }}>
      <PanelHeader title="أداء الأسئلة بالتفصيل" subtitle="اضغط على أي سؤال لعرض إجاباته وطلابه">
        <AnswerLegend />
      </PanelHeader>
      <FilterBar f={f} />
      {f.visible.length === 0 ? (
        <EmptyState>لا توجد أسئلة بهذا المستوى</EmptyState>
      ) : (
        <Box borderWidth="1px" borderColor={s.border} borderRadius="xl" overflow="hidden" sx={{ containerType: "inline-size", containerName: "perf" }}>
          <Box
            px={3}
            py={2.5}
            bg={s.subtle}
            fontSize="xs"
            fontWeight="700"
            color={s.muted}
            sx={{ display: "none", [WIDE]: { display: "grid", ...ROW_WIDE } }}
          >
            <span>#</span>
            <span>السؤال</span>
            <span>توزيع الإجابات</span>
            <Flex>
              {ANSWER_KINDS.map((k) => (
                <Text key={k.key} as="span" flex={1} textAlign="center" whiteSpace="nowrap" color={tones[k.key].fg} title={k.label}>
                  {k.key === "unanswered" ? "متروك" : k.label}
                </Text>
              ))}
            </Flex>
            <Text as="span" textAlign="end">
              النجاح
            </Text>
          </Box>
          {f.visible.map((q, i) => (
            <Box
              key={q.displayNumber}
              as="button"
              type="button"
              w="full"
              textAlign="start"
              px={3}
              py={3}
              borderTopWidth={i ? "1px" : 0}
              borderColor={s.border}
              _hover={{ bg: s.subtle }}
              _focusVisible={{ outline: `2px solid ${REPORT_COLORS.accent}`, outlineOffset: "-2px" }}
              sx={rowGrid}
              onClick={() => onOpen(q.displayNumber)}
              aria-label={`السؤال ${q.displayNumber}، نسبة النجاح ${q.stats.rate}%`}
            >
              <Box gridArea="num">
                <NumberBadge n={q.displayNumber} />
              </Box>
              <PreviewText gridArea="text" question={q} color={s.text} />
              <AnswerBar gridArea="bar" stats={q.stats} />
              <Flex
                gridArea="counts"
                fontSize="xs"
                sx={{ gap: "14px", flexWrap: "wrap", [WIDE]: { gap: 0, "& > *": { flex: 1, justifyContent: "center" }, "& .lbl": { display: "none" } } }}
              >
                {ANSWER_KINDS.map((k) => (
                  <Flex key={k.key} align="center" gap={1} title={k.label}>
                    <Text as="span" fontWeight="700" color={q.stats[k.key] ? tones[k.key].fg : s.muted} opacity={q.stats[k.key] ? 1 : 0.6}>
                      {q.stats[k.key]}
                    </Text>
                    <Text as="span" className="lbl" color={s.muted}>
                      {k.label}
                    </Text>
                  </Flex>
                ))}
              </Flex>
              <Text gridArea="rate" textAlign="end" fontSize="sm" fontWeight="800" color={tones[q.stats.difficulty.tone].fg}>
                {q.stats.total ? `${q.stats.rate}%` : "—"}
              </Text>
            </Box>
          ))}
        </Box>
      )}
      <Pager page={f.page} pages={f.pages} onChange={f.setPage} />
    </Panel>
  );
}

function AnswerContent({ value, onZoom, ...rest }) {
  if (!value) return null;
  if (isImageUrl(value)) {
    return (
      <Image
        src={value}
        alt="صورة الاختيار"
        maxH="72px"
        maxW="100%"
        objectFit="contain"
        borderRadius="md"
        cursor="zoom-in"
        onClick={() => onZoom(value)}
      />
    );
  }
  return <ExamText value={String(value)} fontSize="sm" lineHeight="1.7" minW={0} {...rest} />;
}

function correctLetters(q) {
  const raw = Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : [q.correctAnswer, q.correctAnswer2];
  return raw.filter(Boolean).map((l) => String(l).trim().toUpperCase());
}

function OptionBreakdown({ question, onZoom }) {
  const s = useExamSurface();
  const tones = useReportTones();
  const dist = question.statistics?.answerDistribution;
  const correct = correctLetters(question);
  const options = LETTERS.map((l) => ({ letter: l, value: question[`option${l}`], count: Number(dist?.[l] ?? 0) || 0 })).filter(
    (o) => o.value != null && String(o.value).trim() !== "",
  );
  const hasBreakdown = dist && typeof dist === "object" && options.length > 0;

  if (!hasBreakdown) {
    if (!question.correctAnswer && !question.correctAnswerText) return null;
    return (
      <Box>
        <Text fontSize="xs" fontWeight="700" color={s.muted} mb={2}>
          الإجابة الصحيحة
        </Text>
        <Flex align="center" gap={3} p={3} borderRadius="xl" borderWidth="1px" bg={tones.correct.bg} borderColor={tones.correct.border}>
          <Icon as={LuCheck} color={tones.correct.fg} flexShrink={0} />
          {question.correctAnswer ? <Text fontWeight="800" color={tones.correct.fg}>{question.correctAnswer}</Text> : null}
          <AnswerContent value={question.correctAnswerText} onZoom={onZoom} color={s.heading} />
        </Flex>
      </Box>
    );
  }

  return (
    <Box>
      <Text fontSize="xs" fontWeight="700" color={s.muted} mb={2}>
        اختيارات الطلاب
      </Text>
      <VStack align="stretch" spacing={2}>
        {options.map((o) => {
          const ok = correct.includes(o.letter);
          const share = pct(o.count, question.stats.total);
          return (
            <Box key={o.letter} px={3} py={2.5} borderRadius="xl" borderWidth="1px" borderColor={ok ? tones.correct.border : s.border} bg={ok ? tones.correct.bg : s.card}>
              <Flex align="center" gap={3}>
                <Flex w={7} h={7} flexShrink={0} align="center" justify="center" borderRadius="lg" fontSize="xs" fontWeight="800" bg={ok ? REPORT_COLORS.correct : s.hover} color={ok ? "white" : s.text}>
                  {o.letter}
                </Flex>
                <Box flex={1} minW={0}>
                  <AnswerContent value={o.value} onZoom={onZoom} color={s.heading} />
                </Box>
                {ok ? <Icon as={LuCheck} aria-label="الإجابة الصحيحة" color={tones.correct.fg} strokeWidth={3} flexShrink={0} /> : null}
                <Text fontSize="xs" color={s.muted} whiteSpace="nowrap">
                  <Text as="span" fontWeight="800" color={s.heading} fontSize="sm">
                    {o.count}
                  </Text>{" "}
                  ({share}%)
                </Text>
              </Flex>
              <Box mt={2} h="4px" borderRadius="full" bg={s.hover} overflow="hidden">
                <Box h="full" w={`${Math.min(100, share)}%`} bg={ok ? REPORT_COLORS.correct : REPORT_COLORS.wrong} />
              </Box>
            </Box>
          );
        })}
      </VStack>
    </Box>
  );
}

function StudentBreakdown({ question, onZoom }) {
  const s = useExamSurface();
  const tones = useReportTones();
  const lists = useMemo(() => {
    const unanswered = question.unansweredStudents || [];
    const ids = new Set(unanswered.map((st) => Number(st.studentId ?? st.student_id)));
    const wrong = (question.wrongStudents || []).filter((st) => {
      const selected = st.selectedAnswer ?? st.selectedAnswerText ?? st.selectedChoiceId;
      if (selected != null && selected !== "") return true;
      return !ids.has(Number(st.studentId ?? st.student_id));
    });
    return { correct: question.correctStudents || [], wrong, unanswered };
  }, [question]);
  const [picked, setPicked] = useState(null);
  const [query, setQuery] = useState("");
  const active = picked || ["wrong", "unanswered", "correct"].find((k) => lists[k].length) || "correct";
  const term = query.trim().toLowerCase();
  const name = (st) => st.studentName || `طالب #${st.studentId}`;
  const shown = lists[active].filter((st) => !term || name(st).toLowerCase().includes(term));

  return (
    <Box minW={0}>
      <Text fontSize="xs" fontWeight="700" color={s.muted} mb={2}>
        الطلاب (آخر محاولة لكل طالب)
      </Text>
      <Segmented
        label="تصنيف الطلاب"
        value={active}
        onChange={(v) => {
          setPicked(v);
          setQuery("");
        }}
        options={ANSWER_KINDS.map((k) => ({ value: k.key, label: k.label, count: lists[k.key].length, dot: REPORT_COLORS[k.key] }))}
      />
      {lists[active].length > 8 ? <SearchField mt={2} value={query} onChange={setQuery} placeholder="ابحث باسم الطالب" /> : null}
      <Box mt={2}>
        {shown.length === 0 ? (
          <EmptyState minH="96px">{term ? "لا يوجد طالب بهذا الاسم" : "لا يوجد طلاب في هذا التصنيف"}</EmptyState>
        ) : (
          <Box maxH="320px" overflowY="auto" borderWidth="1px" borderColor={s.border} borderRadius="xl">
            {shown.map((st, i) => (
              <Flex key={`${st.studentId}-${i}`} align="center" gap={3} wrap="wrap" px={3} py={2.5} borderTopWidth={i ? "1px" : 0} borderColor={s.border}>
                <Text flex="1 1 120px" minW={0} fontSize="sm" fontWeight="600" color={s.text} noOfLines={1}>
                  {name(st)}
                </Text>
                {active === "wrong" && (st.selectedAnswer || st.selectedAnswerText) ? (
                  <Flex align="center" gap={2} minW={0} maxW="100%">
                    {st.selectedAnswer ? <Pill tone="wrong">{st.selectedAnswer}</Pill> : null}
                    <AnswerContent value={st.selectedAnswerText} onZoom={onZoom} color={tones.wrong.fg} fontSize="xs" />
                  </Flex>
                ) : null}
              </Flex>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}

function QuestionDetail({ question, onZoom }) {
  const s = useExamSurface();
  const tones = useReportTones();
  const { stats, displayNumber, questionText, questionImage } = question;
  return (
    <Panel as="article" overflow="hidden">
      <Flex align="center" wrap="wrap" gap={2.5} px={{ base: 4, md: 5 }} py={3} borderBottomWidth="1px" borderColor={s.border}>
        <NumberBadge n={displayNumber} />
        <Text fontSize="sm" fontWeight="700" color={s.heading}>
          السؤال {displayNumber}
        </Text>
        <Pill tone={stats.difficulty.tone}>{stats.difficulty.label}</Pill>
        <Text ms="auto" fontSize="xs" color={s.muted} fontWeight="600">
          {stats.total} طالب
          {stats.total ? (
            <Text as="span" ms={2} fontSize="sm" fontWeight="800" color={tones[stats.difficulty.tone].fg}>
              {stats.rate}% نجاح
            </Text>
          ) : null}
        </Text>
      </Flex>
      <VStack align="stretch" spacing={5} p={{ base: 4, md: 5 }}>
        {questionText ? <ExamText value={questionText} fontSize="md" fontWeight="600" lineHeight="1.9" color={s.heading} /> : null}
        {questionImage ? (
          <Box as="button" type="button" aria-label="تكبير صورة السؤال" position="relative" p={3} bg={s.subtle} borderWidth="1px" borderColor={s.border} borderRadius="xl" cursor="zoom-in" onClick={() => onZoom(questionImage)}>
            <Image src={questionImage} alt={`صورة السؤال ${displayNumber}`} maxH={{ base: "240px", md: "320px" }} w="100%" objectFit="contain" loading="lazy" />
            <Flex position="absolute" bottom={2} left={2} w={8} h={8} align="center" justify="center" borderRadius="lg" bg="blackAlpha.700" color="white">
              <Icon as={LuMaximize2} boxSize={3.5} />
            </Flex>
          </Box>
        ) : null}
        {stats.total > 0 ? (
          <Box>
            <AnswerBar stats={stats} h="10px" mb={3} />
            <SimpleGrid columns={3} spacing={{ base: 2, md: 3 }}>
              {ANSWER_KINDS.map((k) => (
                <Box key={k.key} bg={tones[k.key].bg} borderRadius="xl" px={{ base: 2.5, md: 4 }} py={2.5}>
                  <Text fontSize="xs" fontWeight="700" color={tones[k.key].fg}>
                    {k.label}
                  </Text>
                  <Flex align="baseline" gap={1.5} wrap="wrap">
                    <Text fontSize="lg" fontWeight="800" color={s.heading}>
                      {stats[k.key]}
                    </Text>
                    <Text fontSize="xs" color={s.muted}>
                      {pct(stats[k.key], stats.total)}%
                    </Text>
                  </Flex>
                </Box>
              ))}
            </SimpleGrid>
          </Box>
        ) : null}
        <Grid gap={5} sx={{ gridTemplateColumns: "minmax(0,1fr)", ...cq(860, { gridTemplateColumns: "repeat(2, minmax(0,1fr))" }) }}>
          <OptionBreakdown question={question} onZoom={onZoom} />
          <StudentBreakdown question={question} onZoom={onZoom} />
        </Grid>
      </VStack>
    </Panel>
  );
}

export function QuestionDetails({ questions, focused, onClearFocus, onZoom }) {
  const s = useExamSurface();
  const f = useQuestionFilters(questions, "most-errors");
  const single = focused != null ? questions.find((q) => q.displayNumber === focused) : null;

  if (single) {
    return (
      <VStack align="stretch" spacing={3}>
        <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
          <ExamButton icon={LuChevronRight} onClick={onClearFocus}>
            عرض كل الأسئلة
          </ExamButton>
          <Text fontSize="sm" color={s.muted}>
            السؤال {single.displayNumber} من {questions.length}
          </Text>
        </Flex>
        <QuestionDetail key={single.displayNumber} question={single} onZoom={onZoom} />
      </VStack>
    );
  }

  return (
    <Box>
      <Panel p={{ base: 4, md: 5 }} pb={{ base: 0, md: 1 }} mb={4}>
        <PanelHeader title={`تفاصيل الأسئلة (${f.list.length})`} subtitle="الصعوبة محسوبة من نسبة الأخطاء والأسئلة المتروكة" />
        <FilterBar f={f} withSearch />
      </Panel>
      {f.visible.length === 0 ? (
        <EmptyState
          action={
            <ExamButton
              onClick={() => {
                f.setQuery("");
                f.setFilter("all");
              }}
            >
              مسح التصفية
            </ExamButton>
          }
        >
          لا توجد أسئلة مطابقة
        </EmptyState>
      ) : (
        <VStack align="stretch" spacing={4}>
          {f.visible.map((q) => (
            <QuestionDetail key={q.displayNumber} question={q} onZoom={onZoom} />
          ))}
        </VStack>
      )}
      <Pager
        page={f.page}
        pages={f.pages}
        onChange={(p) => {
          f.setPage(p);
          document.getElementById("report-content")?.scrollIntoView({ block: "start" });
        }}
      />
    </Box>
  );
}
