import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Image,
  Input,
  NumberInput,
  NumberInputField,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
  useColorModeValue,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { FiCamera, FiEdit3, FiRefreshCw, FiSave, FiUploadCloud } from "react-icons/fi";
import {
  fetchSahhliHomework,
  patchSahhliHomework,
  reextractSahhliKey,
  replaceSahhliKeyPages,
  sahhliFileUrl,
} from "../../api/sahhliApi";
import SahhliImagePicker, { applyServerRejections, pickerSummary, readyFiles } from "./SahhliImagePicker";
import { HomeworkStatusBadge, SahhliCard, SahhliHeader, SahhliPage, StageProgress } from "./SahhliUi";

const isEssay = (q) => q.question_type === "essay" || q.question_type === "problem";

export default function TeacherSahhliDetailPage() {
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const toast = useToast();
  const replace = useDisclosure();
  const [data, setData] = useState(null);
  const [pages, setPages] = useState([]);
  const [title, setTitle] = useState("");
  const [totalScore, setTotalScore] = useState("");
  const [saving, setSaving] = useState(false);
  const muted = useColorModeValue("gray.500", "gray.400");
  const rowBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const summary = pickerSummary(pages);

  const load = useCallback(async () => {
    const d = await fetchSahhliHomework(id, token);
    setData(d);
    setTitle(d?.homework?.title || "");
    setTotalScore(String(Number(d?.homework?.total_score ?? 10)));
  }, [id, token]);

  useEffect(() => {
    load().catch(() => toast({ title: "تعذر تحميل الواجب", status: "error" }));
  }, [load, toast]);

  useEffect(() => {
    if (data?.homework?.key_status !== "processing") return undefined;
    const t = setInterval(() => load().catch(() => undefined), 2500);
    return () => clearInterval(t);
  }, [data?.homework?.key_status, load]);

  const saveMeta = async () => {
    try {
      await patchSahhliHomework(id, { title, total_score: Number(totalScore) }, token);
      toast({ title: "تم التحديث", status: "success" });
      await load();
    } catch (e) {
      toast({ title: e?.response?.data?.error || "تعذر التحديث", status: "error" });
    }
  };

  const savePages = async () => {
    if (!summary.ok || summary.checking || summary.rejected) {
      toast({
        title: summary.rejected ? "استبدل أو احذف الصور المرفوضة" : "أضف صور النموذج الجديدة",
        status: "warning",
      });
      return;
    }
    setSaving(true);
    try {
      await replaceSahhliKeyPages(id, readyFiles(pages), token);
      setPages([]);
      replace.onClose();
      toast({ title: "جاري إعادة قراءة النموذج", status: "success" });
      await load();
    } catch (e) {
      const res = e?.response?.data;
      if (res?.rejected) setPages((prev) => applyServerRejections(prev, res.rejected));
      toast({ title: res?.error || "تعذر رفع الصور", status: "error" });
    } finally {
      setSaving(false);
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

  const hw = data.homework;
  const questions = data.questions || [];
  const reviewCount = questions.filter((q) => q.unclear || !q.correct_answer).length;

  return (
    <SahhliPage maxW="4xl">
      <SahhliHeader
        title="نموذج الإجابة"
        subtitle={hw.title}
        icon={FiEdit3}
        backTo="/sahhli"
        actions={
          hw.key_status === "ready" && (
            <Button
              as={RouterLink}
              to={`/sahhli/${id}/correct`}
              leftIcon={<FiCamera />}
              bg="white"
              color="orange.600"
              _hover={{ bg: "orange.50" }}
            >
              صحح ورقة طالب
            </Button>
          )
        }
      />

      <Stack spacing={5}>
        {hw.key_status === "processing" && (
          <SahhliCard>
            <StageProgress stage={hw.key_stage || "queued"} kind="key" />
          </SahhliCard>
        )}
        {hw.key_status === "failed" && (
          <Alert status="error" borderRadius="xl">
            <AlertIcon />
            <AlertDescription flex={1}>{hw.key_error || "فشل قراءة نموذج الإجابة"}</AlertDescription>
            <Button
              size="sm"
              leftIcon={<FiRefreshCw />}
              colorScheme="red"
              variant="outline"
              onClick={() => reextractSahhliKey(id, token).then(load)}
            >
              إعادة القراءة
            </Button>
          </Alert>
        )}

        <SahhliCard>
          <Heading size="sm" mb={4}>
            بيانات الواجب
          </Heading>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} alignItems="end">
            <FormControl gridColumn={{ md: "span 2" }}>
              <FormLabel>اسم الواجب</FormLabel>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </FormControl>
            <FormControl>
              <FormLabel>الدرجة النهائية</FormLabel>
              <NumberInput min={1} value={totalScore} onChange={(v) => setTotalScore(v)}>
                <NumberInputField dir="ltr" />
              </NumberInput>
            </FormControl>
          </SimpleGrid>
          <Button mt={4} leftIcon={<FiSave />} onClick={saveMeta}>
            حفظ الاسم والدرجة
          </Button>
        </SahhliCard>

        <SahhliCard>
          <Flex justify="space-between" align="center" mb={4} gap={2} wrap="wrap">
            <HStack>
              <Heading size="sm">صفحات النموذج</Heading>
              <HomeworkStatusBadge status={hw.key_status} />
            </HStack>
            <Button size="sm" leftIcon={<FiUploadCloud />} variant="outline" colorScheme="orange" onClick={replace.onToggle}>
              {replace.isOpen ? "إلغاء الاستبدال" : "استبدال الصور"}
            </Button>
          </Flex>
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
            {(data.key_pages || []).map((p, i) => (
              <Box key={p.id} position="relative">
                <Image
                  src={sahhliFileUrl(p.file_url || p.file_path)}
                  alt={`صفحة ${i + 1}`}
                  borderRadius="lg"
                  h="160px"
                  w="100%"
                  objectFit="cover"
                  border="1px solid"
                  borderColor="gray.200"
                />
                <Badge position="absolute" top={2} right={2} colorScheme="blackAlpha" variant="solid">
                  صفحة {i + 1}
                </Badge>
              </Box>
            ))}
          </SimpleGrid>
          <Collapse in={replace.isOpen} animateOpacity>
            <Box mt={5}>
              <SahhliImagePicker
                items={pages}
                onChange={setPages}
                label="الصور الجديدة لنموذج الإجابة"
                hint="الصور الجديدة هتحل محل كل الصفحات الحالية، والأسئلة هتتقري من جديد"
              />
              <Button
                mt={4}
                colorScheme="orange"
                leftIcon={<FiSave />}
                onClick={savePages}
                isLoading={saving}
                isDisabled={!summary.ok || summary.checking > 0 || summary.rejected > 0}
              >
                حفظ النموذج الجديد
              </Button>
            </Box>
          </Collapse>
        </SahhliCard>

        {questions.length > 0 && (
          <SahhliCard>
            <Flex justify="space-between" align="center" mb={4} gap={2} wrap="wrap">
              <Heading size="sm">الأسئلة المستخرجة ({questions.length})</Heading>
              {reviewCount > 0 && (
                <Badge colorScheme="orange" px={2} py={1} borderRadius="md">
                  {reviewCount} محتاج مراجعة
                </Badge>
              )}
            </Flex>
            <Stack spacing={2}>
              {questions.map((q) => {
                const unclear = q.unclear || !q.correct_answer;
                return (
                  <Flex key={q.id} bg={rowBg} borderRadius="lg" p={3} gap={3} align="flex-start">
                    <Flex
                      boxSize={8}
                      flexShrink={0}
                      borderRadius="full"
                      bg="orange.500"
                      color="white"
                      align="center"
                      justify="center"
                      fontWeight="bold"
                      fontSize="sm"
                    >
                      {q.question_no}
                    </Flex>
                    <Box flex={1} minW={0}>
                      <HStack spacing={2} mb={1}>
                        <Badge colorScheme={isEssay(q) ? "purple" : "blue"} variant="subtle">
                          {isEssay(q) ? "مقالي" : "اختيار"}
                        </Badge>
                        {unclear && <Badge colorScheme="orange">تحتاج مراجعة</Badge>}
                      </HStack>
                      <Text whiteSpace="pre-wrap" color={unclear ? muted : undefined}>
                        {unclear ? "الإجابة غير واضحة في النموذج" : q.correct_answer}
                      </Text>
                    </Box>
                    <Text fontSize="sm" color={muted} flexShrink={0}>
                      {Number(q.max_score)} درجة
                    </Text>
                  </Flex>
                );
              })}
            </Stack>
          </SahhliCard>
        )}
      </Stack>
    </SahhliPage>
  );
}
