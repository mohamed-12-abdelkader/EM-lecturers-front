import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  ButtonGroup,
  CircularProgress,
  CircularProgressLabel,
  Collapse,
  Flex,
  Heading,
  HStack,
  Image,
  NumberInput,
  NumberInputField,
  Select,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { FiAward, FiCamera, FiImage } from "react-icons/fi";
import { fetchSahhliCorrection, patchSahhliGrade, sahhliFileUrl } from "../../api/sahhliApi";
import { SahhliCard, SahhliHeader, SahhliPage, StageProgress, scoreColor } from "./SahhliUi";

const resultInfo = {
  correct: { label: "صحيح", color: "green" },
  partial: { label: "إجابة جزئية", color: "yellow" },
  wrong: { label: "خطأ", color: "red" },
  review: { label: "تحتاج مراجعة", color: "orange" },
};

const fmt = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? String(Number(v.toFixed(2))) : "0";
};

const isEssay = (g) => g.question_type === "essay" || g.question_type === "problem";

const kindOf = (g) => {
  const awarded = Number(g.awarded_score);
  if (g.result !== "review" && awarded > 0 && awarded < Number(g.max_score)) return "partial";
  return g.result;
};

function AnswerBox({ title, text, tone }) {
  const bg = useColorModeValue(`${tone}.50`, "whiteAlpha.100");
  const border = useColorModeValue(`${tone}.100`, "whiteAlpha.200");
  return (
    <Box bg={bg} border="1px solid" borderColor={border} borderRadius="lg" p={3}>
      <Text fontSize="xs" fontWeight="bold" color={`${tone}.600`} mb={1}>
        {title}
      </Text>
      <Text whiteSpace="pre-wrap">{text || "—"}</Text>
    </Box>
  );
}

function GradeCard({ g, onSave }) {
  const [showPage, setShowPage] = useState(false);
  const muted = useColorModeValue("gray.500", "gray.400");
  const kind = kindOf(g);
  const info = resultInfo[kind] || resultInfo.review;

  const saveScore = (value) => {
    const v = Math.min(Number(g.max_score), Math.max(0, Number(value)));
    if (!Number.isFinite(v) || v === Number(g.awarded_score)) return;
    onSave(g, { awarded_score: v });
  };

  return (
    <SahhliCard p={{ base: 4, md: 5 }} borderRightWidth="4px" borderRightColor={`${info.color}.400`}>
      <Flex justify="space-between" align="center" gap={3} wrap="wrap" mb={3}>
        <HStack spacing={2}>
          <Heading size="sm">السؤال {g.question_no}</Heading>
          <Badge colorScheme={isEssay(g) ? "purple" : "blue"} variant="subtle">
            {isEssay(g) ? "مقالي" : "اختيار"}
          </Badge>
          <Badge colorScheme={info.color} variant="solid">
            {info.label}
          </Badge>
        </HStack>
        <HStack spacing={2}>
          <Select
            size="sm"
            w="auto"
            value={g.result}
            aria-label="النتيجة"
            onChange={(e) => {
              const result = e.target.value;
              const awarded =
                result === "correct" ? Number(g.max_score) : result === "wrong" ? 0 : Number(g.awarded_score);
              onSave(g, { result, awarded_score: awarded });
            }}
          >
            <option value="correct">صحيح</option>
            <option value="wrong">خطأ</option>
            <option value="review">تحتاج مراجعة</option>
          </Select>
          <HStack spacing={1} dir="ltr">
            <NumberInput
              key={`${g.id}-${g.awarded_score}`}
              size="sm"
              w="72px"
              min={0}
              max={Number(g.max_score)}
              step={0.25}
              defaultValue={fmt(g.awarded_score)}
              onBlur={(e) => saveScore(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.querySelector("input")?.blur()}
            >
              <NumberInputField aria-label="الدرجة" textAlign="center" px={2} />
            </NumberInput>
            <Text fontSize="sm" color={muted}>
              / {fmt(g.max_score)}
            </Text>
          </HStack>
        </HStack>
      </Flex>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
        <AnswerBox title="إجابة الطالب" text={g.student_answer} tone={kind === "correct" ? "green" : kind === "wrong" ? "red" : "orange"} />
        <AnswerBox title="إجابة المدرس" text={g.correct_answer} tone="blue" />
      </SimpleGrid>

      {g.explanation && (
        <Text mt={3} fontSize="sm" color={muted}>
          {g.explanation}
        </Text>
      )}

      {g.student_page_url && (
        <>
          <Button mt={2} size="xs" variant="ghost" leftIcon={<FiImage />} onClick={() => setShowPage((v) => !v)}>
            {showPage ? "إخفاء صفحة الطالب" : "عرض صفحة الطالب"}
          </Button>
          <Collapse in={showPage} animateOpacity>
            <Image src={sahhliFileUrl(g.student_page_url)} alt="" mt={2} maxH="420px" borderRadius="md" />
          </Collapse>
        </>
      )}
    </SahhliCard>
  );
}

export default function TeacherSahhliCorrectionPage() {
  const { id, correctionId } = useParams();
  const token = localStorage.getItem("token");
  const toast = useToast();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const muted = useColorModeValue("gray.500", "gray.400");

  const load = useCallback(async () => {
    setData(await fetchSahhliCorrection(correctionId, token));
  }, [correctionId, token]);

  useEffect(() => {
    load().catch(() => toast({ title: "تعذر تحميل النتيجة", status: "error" }));
  }, [load, toast]);

  useEffect(() => {
    const status = data?.correction?.status;
    if (status !== "processing" && status !== "uploaded") return undefined;
    const t = setInterval(() => load().catch(() => undefined), 2500);
    return () => clearInterval(t);
  }, [data?.correction?.status, load]);

  const saveGrade = async (grade, patch) => {
    try {
      await patchSahhliGrade(grade.id, patch, token);
      await load();
      toast({ title: "تم حفظ الدرجة", status: "success", duration: 1200 });
    } catch (e) {
      toast({ title: e?.response?.data?.error || "تعذر تعديل الدرجة", status: "error" });
    }
  };

  if (!data) {
    return (
      <SahhliPage>
        <Flex py={20} justify="center">
          <Spinner size="lg" color="orange.400" />
        </Flex>
      </SahhliPage>
    );
  }

  const c = data.correction;
  const hw = data.homework;
  const grades = data.grades || [];
  const busy = c.status === "processing" || c.status === "uploaded";
  const max = Number(c.total_max ?? hw?.total_score ?? 0);
  const awarded = Number(c.total_awarded ?? 0);
  const pct = max > 0 ? Math.round((awarded / max) * 100) : 0;
  const color = scoreColor(awarded, max);
  const counts = grades.reduce((acc, g) => {
    const k = kindOf(g);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const visible = filter === "all" ? grades : grades.filter((g) => kindOf(g) === filter);

  return (
    <SahhliPage maxW="5xl">
      <SahhliHeader
        title={c.student_name ? `نتيجة ${c.student_name}` : "نتيجة التصحيح"}
        subtitle={hw?.title}
        icon={FiAward}
        backTo={`/sahhli/${id}/results`}
        backLabel="كل النتائج"
        actions={
          <Button
            as={RouterLink}
            to={`/sahhli/${id}/correct`}
            leftIcon={<FiCamera />}
            bg="white"
            color="orange.600"
            _hover={{ bg: "orange.50" }}
          >
            صحح ورقة تانية
          </Button>
        }
      />

      {busy && (
        <SahhliCard mb={5}>
          <StageProgress stage={c.stage || "queued"} kind="grade" />
          <Text fontSize="sm" color={muted} mt={3}>
            التصحيح بياخد عادة أقل من دقيقة، الصفحة هتتحدث لوحدها.
          </Text>
        </SahhliCard>
      )}

      {c.status === "failed" && (
        <Alert status="error" borderRadius="xl" mb={5}>
          <AlertIcon />
          <AlertDescription flex={1}>{c.error_message || "فشل التصحيح"}</AlertDescription>
          <Button as={RouterLink} to={`/sahhli/${id}/correct`} size="sm" colorScheme="red" variant="outline">
            صوّر الورقة من جديد
          </Button>
        </Alert>
      )}

      {c.status === "done" && (
        <SahhliCard mb={5}>
          <Flex align="center" gap={{ base: 4, md: 8 }} direction={{ base: "column", sm: "row" }}>
            <CircularProgress value={pct} size="130px" thickness="10px" color={`${color}.400`}>
              <CircularProgressLabel>
                <Text fontSize="2xl" fontWeight="bold" dir="ltr" lineHeight="1">
                  {fmt(awarded)}
                </Text>
                <Text fontSize="sm" color={muted}>
                  من {fmt(max)}
                </Text>
              </CircularProgressLabel>
            </CircularProgress>
            <Box flex={1} w="100%">
              <Text fontSize="3xl" fontWeight="bold" color={`${color}.500`} dir="ltr" textAlign={{ base: "center", sm: "right" }}>
                {pct}%
              </Text>
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={2} mt={3}>
                {["correct", "partial", "wrong", "review"].map((k) => (
                  <Box key={k} bg={`${resultInfo[k].color}.50`} _dark={{ bg: "whiteAlpha.100" }} borderRadius="lg" p={2} textAlign="center">
                    <Text fontSize="xl" fontWeight="bold" color={`${resultInfo[k].color}.600`}>
                      {counts[k] || 0}
                    </Text>
                    <Text fontSize="xs" color={muted}>
                      {resultInfo[k].label}
                    </Text>
                  </Box>
                ))}
              </SimpleGrid>
            </Box>
          </Flex>
          {counts.review > 0 && (
            <Alert status="warning" borderRadius="lg" mt={4} fontSize="sm">
              <AlertIcon />
              فيه {counts.review} سؤال محتاج تراجعه بنفسك وتحدد درجته
            </Alert>
          )}
        </SahhliCard>
      )}

      {grades.length > 0 && (
        <>
          <ButtonGroup size="sm" isAttached variant="outline" mb={4} flexWrap="wrap">
            {[
              ["all", `الكل (${grades.length})`],
              ["review", `مراجعة (${counts.review || 0})`],
              ["wrong", `خطأ (${counts.wrong || 0})`],
              ["partial", `جزئي (${counts.partial || 0})`],
              ["correct", `صحيح (${counts.correct || 0})`],
            ].map(([k, label]) => (
              <Button
                key={k}
                onClick={() => setFilter(k)}
                colorScheme={filter === k ? "orange" : "gray"}
                variant={filter === k ? "solid" : "outline"}
              >
                {label}
              </Button>
            ))}
          </ButtonGroup>
          <Stack spacing={4}>
            {visible.map((g) => (
              <GradeCard key={g.id} g={g} onSave={saveGrade} />
            ))}
            {!visible.length && (
              <Text color={muted} textAlign="center" py={6}>
                مفيش أسئلة في الفلتر ده
              </Text>
            )}
          </Stack>
        </>
      )}
    </SahhliPage>
  );
}
