import React, { useState } from "react";
import {
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  NumberInput,
  NumberInputField,
  SimpleGrid,
  Text,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { FiCheckCircle, FiFilePlus } from "react-icons/fi";
import { createSahhliHomework } from "../../api/sahhliApi";
import SahhliImagePicker, { applyServerRejections, pickerSummary, readyFiles } from "./SahhliImagePicker";
import { SahhliCard, SahhliHeader, SahhliPage, StepTitle } from "./SahhliUi";

export default function TeacherSahhliCreatePage() {
  const token = localStorage.getItem("token");
  const toast = useToast();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [totalScore, setTotalScore] = useState("10");
  const [pages, setPages] = useState([]);
  const [saving, setSaving] = useState(false);
  const summary = pickerSummary(pages);

  const blocker = !title.trim()
    ? "اكتب اسم الواجب"
    : !summary.total
      ? "أضف صور نموذج الإجابة"
      : summary.checking
        ? "انتظر انتهاء فحص الصور"
        : summary.rejected
          ? "استبدل أو احذف الصور المرفوضة"
          : "";

  const onSave = async () => {
    if (blocker) {
      toast({ title: blocker, status: "warning" });
      return;
    }
    setSaving(true);
    try {
      const hw = await createSahhliHomework(
        { title: title.trim(), totalScore: Number(totalScore) || 10, files: readyFiles(pages) },
        token,
      );
      toast({ title: "تم الحفظ، جاري قراءة نموذج الإجابة", status: "success" });
      navigate(`/sahhli/${hw.id}/edit`);
    } catch (e) {
      const data = e?.response?.data;
      if (data?.rejected) setPages((prev) => applyServerRejections(prev, data.rejected));
      toast({ title: data?.error || "تعذر حفظ الواجب", status: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SahhliPage maxW="4xl">
      <SahhliHeader
        title="إنشاء واجب جديد"
        subtitle="ارفع نموذج الإجابة مرة واحدة، وبعدها صحح أي عدد من أوراق الطلاب"
        icon={FiFilePlus}
        backTo="/sahhli"
      />

      <VStack align="stretch" spacing={5}>
        <SahhliCard>
          <StepTitle n={1} title="بيانات الواجب" done={Boolean(title.trim())} />
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <FormControl isRequired gridColumn={{ md: "span 2" }}>
              <FormLabel>اسم الواجب</FormLabel>
              <Input
                size="lg"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: واجب الدرس الثالث"
              />
            </FormControl>
            <FormControl>
              <FormLabel>الدرجة النهائية</FormLabel>
              <NumberInput min={1} value={totalScore} onChange={(v) => setTotalScore(v)} size="lg">
                <NumberInputField dir="ltr" />
              </NumberInput>
              <FormHelperText>تتوزع بالتساوي على الأسئلة</FormHelperText>
            </FormControl>
          </SimpleGrid>
        </SahhliCard>

        <SahhliCard>
          <StepTitle
            n={2}
            title="صور نموذج الإجابة"
            desc="صفحة أو أكتر للحل الصحيح: اختيار من متعدد أو أسئلة مقالية مكتوبة بخط اليد"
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
            {blocker || `جاهز للحفظ: ${summary.ok} صفحة`}
          </Text>
          <Button
            colorScheme="orange"
            size="lg"
            leftIcon={<FiCheckCircle />}
            onClick={onSave}
            isLoading={saving}
            loadingText="جاري الرفع"
            isDisabled={Boolean(blocker)}
          >
            حفظ وقراءة النموذج
          </Button>
        </Flex>
      </VStack>
    </SahhliPage>
  );
}
