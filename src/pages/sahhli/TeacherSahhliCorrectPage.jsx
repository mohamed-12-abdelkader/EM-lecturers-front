import React, { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Spinner,
  Text,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { useNavigate, useParams } from "react-router-dom";
import { FiCheckSquare, FiPlayCircle, FiUser } from "react-icons/fi";
import { createSahhliCorrection, fetchSahhliHomework } from "../../api/sahhliApi";
import SahhliImagePicker, { applyServerRejections, pickerSummary, readyFiles } from "./SahhliImagePicker";
import { SahhliCard, SahhliHeader, SahhliPage, StepTitle } from "./SahhliUi";

export default function TeacherSahhliCorrectPage() {
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [studentName, setStudentName] = useState("");
  const [pages, setPages] = useState([]);
  const [saving, setSaving] = useState(false);
  const summary = pickerSummary(pages);

  useEffect(() => {
    fetchSahhliHomework(id, token)
      .then(setData)
      .catch(() => toast({ title: "تعذر تحميل الواجب", status: "error" }));
  }, [id, token, toast]);

  const hw = data?.homework;
  const questions = data?.questions || [];
  const essayCount = questions.filter((q) => q.question_type === "essay" || q.question_type === "problem").length;

  const blocker =
    hw && hw.key_status !== "ready"
      ? "نموذج الإجابة لسه مش جاهز"
      : !summary.total
        ? "أضف صور ورقة الطالب"
        : summary.checking
          ? "انتظر انتهاء فحص الصور"
          : summary.rejected
            ? "استبدل أو احذف الصور المرفوضة"
            : "";

  const start = async () => {
    if (blocker) {
      toast({ title: blocker, status: "warning" });
      return;
    }
    setSaving(true);
    try {
      const correction = await createSahhliCorrection(
        id,
        { studentName: studentName.trim(), files: readyFiles(pages) },
        token,
      );
      navigate(`/sahhli/${id}/results/${correction.id}`);
    } catch (e) {
      const res = e?.response?.data;
      if (res?.rejected) setPages((prev) => applyServerRejections(prev, res.rejected));
      toast({ title: res?.error || "تعذر بدء التصحيح", status: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SahhliPage maxW="4xl">
      <SahhliHeader
        title="تصحيح ورقة طالب"
        subtitle={hw?.title || "..."}
        icon={FiCheckSquare}
        backTo="/sahhli"
        actions={
          hw ? (
            <HStack spacing={2} flexWrap="wrap">
              <Badge bg="whiteAlpha.300" color="white" px={3} py={1} borderRadius="full">
                {questions.length} سؤال
              </Badge>
              {essayCount > 0 && (
                <Badge bg="whiteAlpha.300" color="white" px={3} py={1} borderRadius="full">
                  {essayCount} مقالي
                </Badge>
              )}
              <Badge bg="whiteAlpha.300" color="white" px={3} py={1} borderRadius="full">
                <Text as="span" dir="ltr">
                  {Number(hw.total_score)}
                </Text>{" "}
                درجة
              </Badge>
            </HStack>
          ) : (
            <Spinner color="white" />
          )
        }
      />

      <VStack align="stretch" spacing={5}>
        <SahhliCard>
          <StepTitle n={1} title="اسم الطالب" desc="اختياري، عشان تعرف النتيجة لمين" done={Boolean(studentName.trim())} />
          <FormControl>
            <FormLabel srOnly>اسم الطالب</FormLabel>
            <InputGroup size="lg">
              <InputLeftElement pointerEvents="none" color="gray.400">
                <FiUser />
              </InputLeftElement>
              <Input
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="مثال: أحمد محمد"
              />
            </InputGroup>
          </FormControl>
        </SahhliCard>

        <SahhliCard>
          <StepTitle
            n={2}
            title="صور ورقة الطالب"
            desc="صوّر كل صفحات الطالب بالترتيب، بما فيها الإجابات المقالية المكتوبة بخط اليد"
            done={summary.ok > 0 && !summary.rejected && !summary.checking}
          />
          <SahhliImagePicker items={pages} onChange={setPages} />
        </SahhliCard>

        <Flex
          position="sticky"
          bottom={3}
          zIndex={2}
          justify="space-between"
          align="center"
          gap={3}
          wrap="wrap"
          bg="whiteAlpha.900"
          _dark={{ bg: "blackAlpha.700" }}
          backdropFilter="blur(6px)"
          p={3}
          borderRadius="xl"
          boxShadow="md"
        >
          <Text fontSize="sm" color={blocker ? "orange.600" : "green.600"} fontWeight="semibold">
            {blocker || `جاهز للتصحيح: ${summary.ok} صفحة`}
          </Text>
          <Button
            colorScheme="orange"
            size="lg"
            leftIcon={<FiPlayCircle />}
            onClick={start}
            isLoading={saving}
            loadingText="جاري الرفع"
            isDisabled={Boolean(blocker)}
          >
            ابدأ التصحيح
          </Button>
        </Flex>
      </VStack>
    </SahhliPage>
  );
}
