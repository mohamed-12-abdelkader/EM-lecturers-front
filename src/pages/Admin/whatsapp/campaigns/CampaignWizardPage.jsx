import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Checkbox,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  HStack,
  Icon,
  Image,
  Input,
  InputGroup,
  InputRightAddon,
  Select,
  SimpleGrid,
  Text,
  Textarea,
  VStack,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MdArrowBack, MdArrowForward, MdDelete, MdImage, MdNotes, MdPhotoLibrary, MdSend } from "react-icons/md";
import { campaignsApi } from "../../../../api/whatsappCampaignsApi";
import { WaCard, WaEmptyState, WaLoading, WaPageShell } from "../../../../components/whatsapp/ui";
import { CampaignStepper, ConfirmDialog, WhatsAppPreview } from "./CampaignUi";
import { FileDrop, ReviewNumbersStep, UploadStep } from "./ImportSteps";
import { CAMPAIGNS_PATH, MESSAGE_TYPES, effectiveDelay, errMsg, estimateSeconds, fmtDuration, fmtNum, newKey, senderLabel } from "./campaignUtils";

const TYPE_ICONS = { text: MdNotes, image: MdImage, text_image: MdPhotoLibrary };

function toForm(c) {
  return {
    name: c.name || "",
    sales_session_id: c.sales_session_id ? String(c.sales_session_id) : "",
    wa_session_slug: c.wa_session_slug || "",
    message_type: c.message_type || "text",
    message_body: c.message_body || "",
    batch_size: String(c.batch_size),
    message_delay_seconds: String(c.message_delay_seconds),
    batch_delay_minutes: String(+(c.batch_delay_seconds / 60).toFixed(2)),
    max_attempts: String(c.max_attempts),
  };
}

function replyHint(sender, sales) {
  if (!sender) return null;
  if (sender.service_key === "ai_sales_agent" && sender.service_enabled) {
    if (sales?.status === "active") return { status: "success", text: `سيرد وكيل المبيعات «${sales.name}» على ردود العملاء.` };
    return { status: "warning", text: "لن يرد وكيل المبيعات على هذا الرقم حتى تكون جلسة المبيعات المرتبطة به نشطة." };
  }
  if (sender.service_key && sender.service_key !== "ai_sales_agent") {
    return { status: "warning", text: `هذا الرقم مخصص لخدمة «${sender.service_name}»، وستذهب ردود العملاء إليها. يُفضّل استخدام رقم خاص بالمبيعات.` };
  }
  return { status: "info", text: "لا يوجد رد آلي على هذا الرقم. ليرد وكيل المبيعات، اربط الرقم بخدمة المبيعات وفعّلها." };
}

function NumberField({ label, unit, value, onChange, min, max, step = 1, helper }) {
  return (
    <FormControl>
      <FormLabel fontSize="sm">{label}</FormLabel>
      <InputGroup>
        <Input type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.value)} />
        <InputRightAddon fontSize="sm">{unit}</InputRightAddon>
      </InputGroup>
      {helper && <FormHelperText>{helper}</FormHelperText>}
    </FormControl>
  );
}

function Info({ label, children }) {
  return (
    <Box>
      <Text fontSize="xs" color="gray.500" mb={0.5}>
        {label}
      </Text>
      <Text fontWeight="600" fontSize="sm">
        {children}
      </Text>
    </Box>
  );
}

export default function CampaignWizardPage() {
  const { campaignId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const keyRef = useRef(newKey());
  const [options, setOptions] = useState(null);
  const [campaign, setCampaign] = useState(null);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [consent, setConsent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const border = useColorModeValue("gray.200", "gray.600");
  const selectedBg = useColorModeValue("green.50", "whiteAlpha.100");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [opts, existing] = await Promise.all([campaignsApi.options(), campaignId ? campaignsApi.get(campaignId) : null]);
        if (!alive) return;
        if (existing && existing.status !== "draft") {
          navigate(`${CAMPAIGNS_PATH}/${existing.id}`, { replace: true });
          return;
        }
        setOptions(opts);
        if (existing) {
          setCampaign(existing);
          setForm(toForm(existing));
          if (existing.total_recipients > 0) setStep(existing.message_body || existing.image_url ? 4 : 3);
          else setStep(1);
        } else {
          const L = opts.limits;
          const pre = opts.sales_sessions.find((s) => String(s.id) === params.get("session"));
          const sender = pre?.wa_session_slug || opts.senders.find((s) => s.service_key === "ai_sales_agent")?.slug || "";
          setForm(
            toForm({
              sales_session_id: pre?.id,
              wa_session_slug: sender,
              batch_size: L.batchSize.default,
              message_delay_seconds: L.messageDelaySeconds.default,
              batch_delay_seconds: L.batchDelaySeconds.default,
              max_attempts: L.maxAttempts.default,
            }),
          );
        }
      } catch (err) {
        if (alive) setLoadError(errMsg(err));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const warn = (title) => toast({ title, status: "warning" });

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast({ title: errMsg(err), status: "error" });
    } finally {
      setBusy(false);
    }
  };

  const go = (i) => {
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loadError) {
    return (
      <WaPageShell title="حملة تسويقية" showAdminNav>
        <WaEmptyState title="تعذّر فتح الحملة" description={loadError}>
          <Button as={RouterLink} to={CAMPAIGNS_PATH}>
            العودة إلى الحملات
          </Button>
        </WaEmptyState>
      </WaPageShell>
    );
  }
  if (!options || !form) return <WaLoading label="جارٍ التحميل…" />;

  const L = options.limits;
  const sales = options.sales_sessions.find((s) => String(s.id) === form.sales_session_id);
  const boundSlug = sales?.wa_session_slug || "";
  const slug = boundSlug || form.wa_session_slug;
  const sender = options.senders.find((s) => s.slug === slug);
  const hint = replyHint(sender, sales || options.sales_sessions.find((s) => s.wa_session_slug === slug));

  const settings = {
    batch_size: Number(form.batch_size),
    message_delay_seconds: Number(form.message_delay_seconds),
    batch_delay_seconds: Math.round(Number(form.batch_delay_minutes) * 60),
    max_attempts: Number(form.max_attempts),
  };
  const estimate = estimateSeconds({ ...settings, total_recipients: campaign?.total_recipients }, sender?.max_messages_per_minute);
  const batches = Math.ceil((campaign?.total_recipients || 0) / (settings.batch_size || 1));
  const maxLen = form.message_type === "text_image" ? L.maxCaptionLength : L.maxTextLength;
  const bodyLen = form.message_body.trim().length;
  const preview = <WhatsAppPreview type={form.message_type} body={form.message_body} imageUrl={campaign?.image_url} sender={sender?.label || sender?.phone_number || slug} />;

  const save = async (patch) => {
    const updated = await campaignsApi.update(campaign.id, patch);
    setCampaign(updated);
    return updated;
  };

  const onAnalyze = (f, fields) =>
    run(async () => {
      const res = await campaignsApi.previewImport(f, fields);
      setFile(f);
      setAnalysis(res);
    });

  const onImage = (f) => {
    if (f.size > L.maxImageBytes) return warn("حجم الصورة أكبر من 5 ميجابايت");
    return run(async () => setCampaign(await campaignsApi.uploadImage(campaign.id, f)));
  };

  const next = () => {
    if (step === 0) {
      if (form.name.trim().length < 2) return warn("اكتب اسم الحملة");
      if (!slug) return warn("اختر رقم الإرسال");
      const data = { name: form.name.trim(), sales_session_id: sales ? sales.id : null, wa_session_slug: slug };
      return run(async () => {
        if (campaign) {
          await save(data);
          go(1);
        } else {
          const created = await campaignsApi.create({ ...data, idempotency_key: keyRef.current });
          navigate(`${CAMPAIGNS_PATH}/${created.id}/edit`, { replace: true });
        }
      });
    }
    if (step === 1) {
      if (!analysis && !campaign.total_recipients) return warn("ارفع ملف Excel أولاً");
      return go(2);
    }
    if (step === 2) {
      if (!analysis) return go(3);
      if (!analysis.summary.valid) return warn("لا توجد أرقام صالحة في العمود المحدد");
      if (analysis.summary.valid > analysis.max_recipients) return warn("عدد الأرقام أكبر من الحد المسموح");
      return run(async () => {
        const { sheet, column, has_header, country } = analysis;
        setCampaign(await campaignsApi.importRecipients(campaign.id, file, { sheet, column, has_header, country }));
        setAnalysis(null);
        setFile(null);
        go(3);
      });
    }
    if (step === 3) {
      if (form.message_type !== "image" && !bodyLen) return warn("اكتب نص الرسالة");
      if (form.message_type !== "image" && bodyLen > maxLen) return warn(`الحد الأقصى للنص ${maxLen} حرف`);
      if (form.message_type !== "text" && !campaign.image_url) return warn("ارفع صورة الحملة");
      return run(async () => {
        await save({ message_type: form.message_type, message_body: form.message_body });
        go(4);
      });
    }
    if (step === 4) {
      const checks = [
        [settings.batch_size, L.batchSize, "حجم الدفعة"],
        [settings.message_delay_seconds, L.messageDelaySeconds, "الفاصل بين الرسائل"],
        [settings.batch_delay_seconds, L.batchDelaySeconds, "الفاصل بين الدفعات"],
        [settings.max_attempts, L.maxAttempts, "عدد المحاولات"],
      ];
      for (const [v, r, label] of checks) {
        if (!Number.isInteger(v) || v < r.min || v > r.max) return warn(`${label}: القيمة خارج النطاق المسموح`);
      }
      return run(async () => {
        await save(settings);
        go(5);
      });
    }
    return run(async () => {
      await campaignsApi.start(campaign.id);
      toast({ title: "بدأ إرسال الحملة", status: "success" });
      navigate(`${CAMPAIGNS_PATH}/${campaign.id}`, { replace: true });
    });
  };

  const summary = (
    <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
      <Info label="اسم الحملة">{form.name}</Info>
      <Info label="رقم الإرسال">{senderLabel(sender) || slug}</Info>
      <Info label="عدد العملاء">{fmtNum(campaign?.total_recipients)}</Info>
      <Info label="نوع الرسالة">{MESSAGE_TYPES[form.message_type]}</Info>
      <Info label="الدفعات">
        {fmtNum(batches)} (حتى {fmtNum(settings.batch_size)} رسالة)
      </Info>
      <Info label="المدة التقديرية">{fmtDuration(estimate)}</Info>
    </SimpleGrid>
  );

  return (
    <WaPageShell
      title={campaign ? campaign.name : "حملة جديدة"}
      description="تُحفظ الحملة كمسودة تلقائياً عند الانتقال بين الخطوات."
      showAdminNav
      maxW="6xl"
      actions={
        <>
          {campaign && (
            <Button size="sm" variant="ghost" colorScheme="red" leftIcon={<MdDelete />} onClick={() => setConfirmDelete(true)}>
              حذف المسودة
            </Button>
          )}
          <Button as={RouterLink} to={CAMPAIGNS_PATH} size="sm" variant="outline">
            كل الحملات
          </Button>
        </>
      }
    >
      <WaCard>
        <CampaignStepper current={step} onSelect={busy ? undefined : go} />
      </WaCard>

      {step === 0 && (
        <WaCard title="بيانات الحملة">
          <VStack align="stretch" spacing={4} maxW="640px">
            <FormControl isRequired>
              <FormLabel fontSize="sm">اسم الحملة</FormLabel>
              <Input autoFocus maxLength={200} placeholder="مثال: عرض بداية الترم" value={form.name} onChange={(e) => set("name")(e.target.value)} />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">جلسة المبيعات (اختياري)</FormLabel>
              <Select value={form.sales_session_id} onChange={(e) => set("sales_session_id")(e.target.value)}>
                <option value="">بدون ربط بجلسة</option>
                {options.sales_sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.status !== "active" ? " (غير نشطة)" : ""}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm">رقم الإرسال</FormLabel>
              <Select value={slug} isDisabled={Boolean(boundSlug)} onChange={(e) => set("wa_session_slug")(e.target.value)}>
                <option value="">اختر رقماً</option>
                {options.senders.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {senderLabel(s)} ({s.status === "ready" ? "متصل" : "غير متصل"})
                  </option>
                ))}
              </Select>
              {boundSlug && <FormHelperText>يُستخدم الرقم المرتبط بجلسة المبيعات.</FormHelperText>}
            </FormControl>
            {!options.senders.length && (
              <Alert status="warning" borderRadius="md">
                <AlertIcon />
                <Box>
                  لا توجد أرقام واتساب متاحة.{" "}
                  <Button as={RouterLink} to="/admin/whatsapp/sessions" variant="link" colorScheme="green">
                    أضف رقماً من صفحة الجلسات
                  </Button>
                </Box>
              </Alert>
            )}
            {hint && (
              <Alert status={hint.status} borderRadius="md" fontSize="sm">
                <AlertIcon />
                {hint.text}
              </Alert>
            )}
          </VStack>
        </WaCard>
      )}

      {step === 1 && <UploadStep campaign={campaign} file={file} analysis={analysis} busy={busy} maxBytes={L.maxExcelBytes} onAnalyze={onAnalyze} />}
      {step === 2 && <ReviewNumbersStep campaign={campaign} analysis={analysis} />}

      {step === 3 && (
        <Grid templateColumns={{ base: "1fr", lg: "1fr 400px" }} gap={4} alignItems="start">
          <WaCard title="محتوى الرسالة">
            <SimpleGrid columns={3} spacing={3} mb={5}>
              {Object.entries(MESSAGE_TYPES).map(([k, label]) => {
                const on = form.message_type === k;
                return (
                  <Flex
                    key={k}
                    as="button"
                    type="button"
                    aria-pressed={on}
                    direction="column"
                    align="center"
                    gap={2}
                    py={4}
                    border="2px solid"
                    borderColor={on ? "green.400" : border}
                    bg={on ? selectedBg : undefined}
                    borderRadius="xl"
                    onClick={() => set("message_type")(k)}
                  >
                    <Icon as={TYPE_ICONS[k]} boxSize={6} color={on ? "green.500" : "gray.400"} />
                    <Text fontSize="sm" fontWeight="600">
                      {label}
                    </Text>
                  </Flex>
                );
              })}
            </SimpleGrid>
            <VStack align="stretch" spacing={5}>
              {form.message_type !== "text" && (
                <FormControl>
                  <FormLabel fontSize="sm">الصورة</FormLabel>
                  {campaign.image_url ? (
                    <HStack spacing={4}>
                      <Image src={campaign.image_url} alt="" boxSize="96px" objectFit="cover" borderRadius="lg" />
                      <Button as="label" size="sm" variant="outline" cursor="pointer" isDisabled={busy}>
                        تغيير
                        <input
                          type="file"
                          hidden
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            if (e.target.files[0]) onImage(e.target.files[0]);
                            e.target.value = "";
                          }}
                        />
                      </Button>
                      <Button size="sm" variant="ghost" colorScheme="red" isDisabled={busy} onClick={() => run(async () => setCampaign(await campaignsApi.removeImage(campaign.id)))}>
                        حذف
                      </Button>
                    </HStack>
                  ) : (
                    <FileDrop accept="image/jpeg,image/png,image/webp" onFile={onImage} disabled={busy} title={busy ? "جارٍ رفع الصورة…" : "اختر صورة أو اسحبها هنا"} hint="JPG أو PNG أو WEBP — حتى 5 ميجابايت" />
                  )}
                </FormControl>
              )}
              {form.message_type !== "image" && (
                <FormControl>
                  <FormLabel fontSize="sm">نص الرسالة</FormLabel>
                  <Textarea rows={10} dir="auto" maxLength={L.maxTextLength} placeholder="اكتب رسالتك هنا…" value={form.message_body} onChange={(e) => set("message_body")(e.target.value)} isInvalid={bodyLen > maxLen} />
                  <Flex justify="space-between" mt={1} fontSize="xs" color="gray.500" gap={2}>
                    <Text>
                      <bdi>*عريض*</bdi> · <bdi>_مائل_</bdi> · <bdi>~مشطوب~</bdi>
                    </Text>
                    <Text dir="ltr" color={bodyLen > maxLen ? "red.500" : undefined}>
                      {bodyLen} / {maxLen}
                    </Text>
                  </Flex>
                  <FormHelperText>ننصح بإضافة سطر مثل: «لإيقاف الرسائل أرسل: إيقاف».</FormHelperText>
                </FormControl>
              )}
            </VStack>
          </WaCard>
          <Box position={{ lg: "sticky" }} top="16px">
            {preview}
          </Box>
        </Grid>
      )}

      {step === 4 && (
        <Grid templateColumns={{ base: "1fr", lg: "1fr 400px" }} gap={4} alignItems="start">
          <VStack align="stretch" spacing={4}>
            <WaCard title="ملخص الحملة">{summary}</WaCard>
            <WaCard title="إعدادات الإرسال على دفعات">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <NumberField label="حجم الدفعة" unit="رسالة" min={L.batchSize.min} max={L.batchSize.max} value={form.batch_size} onChange={set("batch_size")} helper={`من ${L.batchSize.min} إلى ${L.batchSize.max}`} />
                <NumberField
                  label="الفاصل بين الرسائل"
                  unit="ثانية"
                  min={L.messageDelaySeconds.min}
                  max={L.messageDelaySeconds.max}
                  value={form.message_delay_seconds}
                  onChange={set("message_delay_seconds")}
                  helper={
                    effectiveDelay(form.message_delay_seconds, sender?.max_messages_per_minute) > settings.message_delay_seconds
                      ? `سيُطبَّق ${effectiveDelay(form.message_delay_seconds, sender?.max_messages_per_minute)} ثانية حسب حد الرقم`
                      : `الحد الأدنى ${L.messageDelaySeconds.min} ثوانٍ`
                  }
                />
                <NumberField label="الفاصل بين الدفعات" unit="دقيقة" min={0} max={1440} step={0.5} value={form.batch_delay_minutes} onChange={set("batch_delay_minutes")} />
                <NumberField label="أقصى عدد محاولات" unit="محاولة" min={L.maxAttempts.min} max={L.maxAttempts.max} value={form.max_attempts} onChange={set("max_attempts")} helper="للأخطاء المؤقتة فقط" />
              </SimpleGrid>
            </WaCard>
          </VStack>
          {preview}
        </Grid>
      )}

      {step === 5 && (
        <WaCard title="جاهز لبدء الإرسال" description="يستمر الإرسال على الخادم حتى بعد إغلاق الصفحة، ويمكنك إيقافه في أي وقت.">
          <VStack align="stretch" spacing={5}>
            {summary}
            {!options.worker_enabled && (
              <Alert status="error" borderRadius="md">
                <AlertIcon />
                خدمة إرسال واتساب غير مفعّلة على الخادم. ستبقى الحملة محفوظة كمسودة.
              </Alert>
            )}
            <Alert status="warning" borderRadius="md" fontSize="sm">
              <AlertIcon />
              الإرسال يتم عبر اتصال واتساب ويب الحالي. إرسال رسائل جماعية لأرقام لم تتواصل معك قد يؤدي إلى تقييد الرقم أو حظره من واتساب.
            </Alert>
            <Checkbox colorScheme="green" isChecked={consent} onChange={(e) => setConsent(e.target.checked)}>
              أؤكد أن العملاء في هذه القائمة وافقوا على استقبال رسائلنا عبر واتساب.
            </Checkbox>
          </VStack>
        </WaCard>
      )}

      <Flex justify="space-between">
        <Button variant="outline" leftIcon={<MdArrowForward />} isDisabled={step === 0 || busy} onClick={() => go(step - 1)}>
          السابق
        </Button>
        {step < 5 ? (
          <Button colorScheme="green" rightIcon={<MdArrowBack />} isLoading={busy} onClick={next}>
            التالي
          </Button>
        ) : (
          <Button colorScheme="green" leftIcon={<MdSend />} isLoading={busy} isDisabled={!consent || !options.worker_enabled} onClick={next}>
            بدء الإرسال إلى {fmtNum(campaign.total_recipients)} عميل
          </Button>
        )}
      </Flex>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="حذف المسودة"
        confirmLabel="حذف"
        isLoading={busy}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          run(async () => {
            await campaignsApi.remove(campaign.id);
            navigate(CAMPAIGNS_PATH, { replace: true });
          })
        }
      >
        سيتم حذف هذه المسودة وقائمة أرقامها نهائياً.
      </ConfirmDialog>
    </WaPageShell>
  );
}
