import { useEffect, useState } from "react";
import {
  Box,
  FormControl,
  FormHelperText,
  FormLabel,
  NumberInput,
  NumberInputField,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Text,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  useCenterSettings,
  useSettingsMutations,
} from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { apiErrorMessage } from "../../api/centerMgmtApi";
import {
  ATTENDANCE_MODE_LABELS,
  WEEK_START_LABELS,
} from "./centerMgmtUtils";
import { LoadingBlock, PageHeader, PrimaryButton, Surface } from "./components/UiBits";

export default function CenterSettingsPage() {
  const toast = useToast();
  const { data, isLoading } = useCenterSettings();
  const { updateSettings } = useSettingsMutations();
  const [form, setForm] = useState({
    attendance_mode: "group_schedule",
    weekly_required_sessions: 2,
    week_starts_on: 6,
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      attendance_mode: data.attendance_mode || "group_schedule",
      weekly_required_sessions: Number(data.weekly_required_sessions) || 2,
      week_starts_on: Number(data.week_starts_on ?? 6),
    });
  }, [data]);

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync(form);
      toast({ title: "تم حفظ إعدادات السنتر", status: "success", duration: 2200 });
    } catch (err) {
      toast({
        title: apiErrorMessage(err, "فشل حفظ الإعدادات"),
        status: "error",
        duration: 3500,
      });
    }
  };

  if (isLoading) return <LoadingBlock />;

  return (
    <Box>
      <PageHeader
        title="إعدادات السنتر"
        description="اختر طريقة احتساب الحضور وبداية الأسبوع وعدد المحاضرات المطلوبة"
      />

      <Surface>
        <VStack align="stretch" spacing={6} maxW="640px">
          <FormControl>
            <FormLabel fontWeight="bold">طريقة الحضور والغياب</FormLabel>
            <RadioGroup
              value={form.attendance_mode}
              onChange={(v) => setForm((s) => ({ ...s, attendance_mode: v }))}
            >
              <Stack spacing={3}>
                <Radio value="group_schedule">
                  {ATTENDANCE_MODE_LABELS.group_schedule}
                </Radio>
                <Text fontSize="sm" color="gray.500" ms={6} mt={-2}>
                  يُسجَّل الحضور في مواعيد مجموعة الطالب فقط. يمكن تفعيل استثناء يدوياً عند الحاجة.
                </Text>
                <Radio value="flexible_weekly">
                  {ATTENDANCE_MODE_LABELS.flexible_weekly}
                </Radio>
                <Text fontSize="sm" color="gray.500" ms={6} mt={-2}>
                  الطالب يحضر أي موعد متاح، ويُقاس الالتزام بعدد المحاضرات الأسبوعية المطلوبة.
                </Text>
              </Stack>
            </RadioGroup>
          </FormControl>

          {form.attendance_mode === "flexible_weekly" ? (
            <FormControl>
              <FormLabel fontWeight="bold">عدد المحاضرات المطلوبة أسبوعياً</FormLabel>
              <NumberInput
                min={1}
                max={14}
                value={form.weekly_required_sessions}
                onChange={(_, n) =>
                  setForm((s) => ({
                    ...s,
                    weekly_required_sessions: Number.isFinite(n) ? n : 2,
                  }))
                }
                maxW="160px"
              >
                <NumberInputField />
              </NumberInput>
              <FormHelperText>مثال: 2 أو 3 محاضرات كل أسبوع</FormHelperText>
            </FormControl>
          ) : null}

          <FormControl maxW="280px">
            <FormLabel fontWeight="bold">بداية الأسبوع</FormLabel>
            <Select
              value={String(form.week_starts_on)}
              onChange={(e) =>
                setForm((s) => ({ ...s, week_starts_on: Number(e.target.value) }))
              }
            >
              {Object.entries(WEEK_START_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormControl>

          <PrimaryButton
            alignSelf="flex-start"
            onClick={handleSave}
            isLoading={updateSettings.isPending}
          >
            حفظ الإعدادات
          </PrimaryButton>
        </VStack>
      </Surface>
    </Box>
  );
}
