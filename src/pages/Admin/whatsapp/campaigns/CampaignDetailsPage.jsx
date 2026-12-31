import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Flex,
  Grid,
  HStack,
  Input,
  Progress,
  Select,
  SimpleGrid,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { MdArrowForward, MdCancel, MdDownload, MdPause, MdPlayArrow, MdRefresh } from "react-icons/md";
import { campaignsApi } from "../../../../api/whatsappCampaignsApi";
import { WaCard, WaEmptyState, WaLoading, WaPageShell, WaStatRow } from "../../../../components/whatsapp/ui";
import { ConfirmDialog, Pager, Phone, StatusBadge, WhatsAppPreview } from "./CampaignUi";
import { CAMPAIGNS_PATH, RECIPIENT_STATUS, errMsg, fmtDate, fmtDuration, fmtNum } from "./campaignUtils";

const LIMIT = 25;

function Info({ label, children }) {
  return (
    <Box>
      <Text fontSize="xs" color="gray.500">
        {label}
      </Text>
      <Text fontSize="sm" fontWeight="600">
        {children}
      </Text>
    </Box>
  );
}

export default function CampaignDetailsPage() {
  const { campaignId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [recipients, setRecipients] = useState({ rows: [], total: 0 });
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [acting, setActing] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const reqId = useRef(0);
  const muted = useColorModeValue("gray.500", "gray.400");

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const [camp, rec, ev] = await Promise.all([
        campaignsApi.get(campaignId),
        campaignsApi.recipients(campaignId, { status: status || undefined, search: search || undefined, limit: LIMIT, offset }),
        campaignsApi.events(campaignId),
      ]);
      if (id !== reqId.current) return;
      if (camp.status === "draft") {
        navigate(`${CAMPAIGNS_PATH}/${camp.id}/edit`, { replace: true });
        return;
      }
      setC(camp);
      setRecipients(rec);
      setEvents(ev);
      setError("");
    } catch (err) {
      if (id === reqId.current) setError(errMsg(err));
    }
  }, [campaignId, status, search, offset, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const live = c?.status === "running" || (c?.stats.sending || 0) > 0;
  useEffect(() => {
    if (!live) return undefined;
    const t = setInterval(() => {
      void load();
    }, 4000);
    return () => clearInterval(t);
  }, [live, load]);

  const act = async (name, fn, success) => {
    setActing(name);
    try {
      await fn(campaignId);
      if (success) {
        toast({ title: success, status: "success" });
        await load();
      }
      setConfirmCancel(false);
    } catch (err) {
      toast({ title: errMsg(err), status: "error" });
    } finally {
      setActing("");
    }
  };

  if (!c) {
    if (!error) return <WaLoading label="جارٍ تحميل الحملة…" />;
    return (
      <WaPageShell title="تفاصيل الحملة" showAdminNav>
        <WaEmptyState title="تعذّر تحميل الحملة" description={error}>
          <Button as={RouterLink} to={CAMPAIGNS_PATH}>
            العودة إلى الحملات
          </Button>
        </WaEmptyState>
      </WaPageShell>
    );
  }

  const s = c.stats;
  const totalBatches = Math.ceil(s.total / c.batch_size);
  const waitSeconds = c.next_run_at ? (new Date(c.next_run_at).getTime() - Date.now()) / 1000 : 0;
  const controllable = c.status === "running" || c.status === "paused";

  return (
    <WaPageShell
      title={c.name}
      description={`أُنشئت ${fmtDate(c.created_at)}${c.created_by_name ? ` بواسطة ${c.created_by_name}` : ""}`}
      showAdminNav
      maxW="7xl"
      actions={
        <>
          <Button as={RouterLink} to={CAMPAIGNS_PATH} size="sm" variant="outline" leftIcon={<MdArrowForward />}>
            كل الحملات
          </Button>
          <Button size="sm" variant="outline" leftIcon={<MdRefresh />} onClick={() => void load()}>
            تحديث
          </Button>
          <Button size="sm" variant="outline" colorScheme="green" leftIcon={<MdDownload />} isLoading={acting === "export"} onClick={() => act("export", campaignsApi.exportReport)}>
            تصدير Excel
          </Button>
          {c.status === "running" && (
            <Button size="sm" colorScheme="orange" leftIcon={<MdPause />} isLoading={acting === "pause"} onClick={() => act("pause", campaignsApi.pause, "تم إيقاف الحملة مؤقتاً")}>
              إيقاف مؤقت
            </Button>
          )}
          {c.status === "paused" && (
            <Button size="sm" colorScheme="green" leftIcon={<MdPlayArrow />} isLoading={acting === "resume"} onClick={() => act("resume", campaignsApi.resume, "تم استكمال الحملة")}>
              استكمال
            </Button>
          )}
          {controllable && (
            <Button size="sm" variant="outline" colorScheme="red" leftIcon={<MdCancel />} onClick={() => setConfirmCancel(true)}>
              إلغاء الحملة
            </Button>
          )}
        </>
      }
      alert={
        c.status === "paused" && c.auto_paused ? (
          <Alert status="error" borderRadius="md">
            <AlertIcon />
            <Box>
              <Text fontWeight="700" fontSize="sm">
                توقفت الحملة تلقائياً
              </Text>
              <Text fontSize="sm">{c.pause_reason}</Text>
              <Text fontSize="xs" mt={1}>
                عالج المشكلة ثم اضغط «استكمال». لن تُعاد الرسائل التي أُرسلت.
              </Text>
            </Box>
          </Alert>
        ) : error ? (
          <Alert status="warning" borderRadius="md">
            <AlertIcon />
            تعذّر تحديث البيانات: {error}
          </Alert>
        ) : null
      }
    >
      <WaCard>
        <Flex justify="space-between" align="center" mb={3} gap={3} wrap="wrap">
          <HStack spacing={3}>
            <StatusBadge status={c.status} />
            <Text fontSize="sm" color={muted}>
              {fmtNum(s.processed)} من {fmtNum(s.total)} رسالة
            </Text>
          </HStack>
          <Text fontSize="2xl" fontWeight="800">
            {s.progress}%
          </Text>
        </Flex>
        <Progress value={s.progress} size="md" colorScheme={c.status === "cancelled" ? "gray" : "green"} borderRadius="full" isAnimated hasStripe={c.status === "running"} />
        {c.status === "running" && (
          <Text fontSize="sm" color={muted} mt={3}>
            الدفعة {fmtNum(Math.min(c.current_batch, totalBatches))} من {fmtNum(totalBatches)}
            {waitSeconds > 5 ? ` · الإرسال التالي بعد ${fmtDuration(waitSeconds)} تقريباً` : ""} · يتم التحديث تلقائياً
          </Text>
        )}
      </WaCard>

      <WaStatRow
        columns={{ base: 2, md: 3, lg: 6 }}
        items={[
          { label: "إجمالي العملاء", value: fmtNum(s.total) },
          { label: "أُرسلت بنجاح", value: fmtNum(s.sent), accent: "green.500" },
          { label: "فشل الإرسال", value: fmtNum(s.failed), accent: "red.500", hint: s.unknown ? `+ ${fmtNum(s.unknown)} غير مؤكدة` : undefined },
          {
            label: "في الانتظار",
            value: fmtNum(s.pending),
            accent: "blue.500",
            hint: s.cancelled ? `${fmtNum(s.cancelled)} ملغاة` : s.skipped ? `${fmtNum(s.skipped)} مستبعدة` : undefined,
          },
          {
            label: "تم التسليم",
            value: s.delivery_available ? fmtNum(s.delivered) : "غير متاح",
            hint: s.delivery_available ? (s.read ? `${fmtNum(s.read)} مقروءة` : undefined) : "البوابة لا ترسلها",
          },
          { label: "ردود العملاء", value: fmtNum(s.replied) },
        ]}
      />

      <Grid templateColumns={{ base: "1fr", xl: "minmax(0, 1fr) 380px" }} gap={4} alignItems="start">
        <VStack align="stretch" spacing={4} minW={0}>
          <WaCard
            title="تفاصيل الأرقام"
            actions={
              <HStack>
                <Input size="sm" w="160px" borderRadius="md" placeholder="بحث برقم" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
                <Select
                  size="sm"
                  w="140px"
                  borderRadius="md"
                  aria-label="حالة الرسالة"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">كل الحالات</option>
                  {Object.entries(RECIPIENT_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                  <option value="delivered">تم التسليم</option>
                  <option value="replied">ردّ العميل</option>
                </Select>
              </HStack>
            }
          >
            <Box overflowX="auto">
              <Table size="sm">
                <Thead>
                  <Tr>
                    <Th>#</Th>
                    <Th>الرقم</Th>
                    <Th>الدفعة</Th>
                    <Th>الحالة</Th>
                    <Th>المحاولات</Th>
                    <Th>التفاصيل</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {recipients.rows.map((r) => (
                    <Tr key={r.id}>
                      <Td color={muted}>{r.position}</Td>
                      <Td>
                        <Phone value={r.phone} />
                      </Td>
                      <Td>{r.batch_number}</Td>
                      <Td>
                        <StatusBadge status={r.status} map={RECIPIENT_STATUS} />
                      </Td>
                      <Td>{r.attempts}</Td>
                      <Td fontSize="xs" maxW="320px">
                        {r.sent_at && <Text color={muted}>{fmtDate(r.sent_at)}</Text>}
                        {r.delivered_at && <Text color="green.500">{r.read_at ? "تمت القراءة" : "تم التسليم"}</Text>}
                        {r.replied_at && <Text color="blue.500">ردّ العميل</Text>}
                        {r.error_message && <Text color={r.status === "failed" ? "red.500" : "orange.500"}>{r.error_message}</Text>}
                        {r.status === "pending" && r.next_attempt_at && <Text color={muted}>إعادة المحاولة: {fmtDate(r.next_attempt_at)}</Text>}
                      </Td>
                    </Tr>
                  ))}
                  {!recipients.rows.length && (
                    <Tr>
                      <Td colSpan={6} textAlign="center" py={6} color={muted}>
                        لا توجد أرقام مطابقة
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </Box>
            <Pager offset={offset} limit={LIMIT} total={recipients.total} onChange={setOffset} />
          </WaCard>

          <WaCard title="إعدادات الحملة">
            <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
              <Info label="رقم الإرسال">{c.sender_phone ? <Phone value={c.sender_phone} /> : c.wa_session_slug}</Info>
              <Info label="جلسة المبيعات">{c.sales_session_name || "—"}</Info>
              <Info label="ملف العملاء">{c.source_file_name || "—"}</Info>
              <Info label="حجم الدفعة">{fmtNum(c.batch_size)} رسالة</Info>
              <Info label="بين الرسائل">{fmtDuration(c.message_delay_seconds)}</Info>
              <Info label="بين الدفعات">{fmtDuration(c.batch_delay_seconds)}</Info>
              <Info label="بدء الإرسال">{fmtDate(c.started_at)}</Info>
              <Info label="الانتهاء">{fmtDate(c.completed_at || c.cancelled_at)}</Info>
              <Info label="آخر رقم تمت معالجته">
                <Phone value={c.last_processed_phone} />
              </Info>
            </SimpleGrid>
          </WaCard>
        </VStack>

        <VStack align="stretch" spacing={4}>
          <WhatsAppPreview type={c.message_type} body={c.message_body} imageUrl={c.image_url} sender={c.sender_phone || c.wa_session_slug} />
          <WaCard title="سجل الأحداث">
            <VStack align="stretch" spacing={3} maxH="320px" overflowY="auto">
              {events.map((e) => (
                <Box key={e.id} borderInlineStart="3px solid" borderColor={e.event_type === "auto_paused" ? "red.400" : "green.300"} ps={3}>
                  <Text fontSize="sm">{e.message}</Text>
                  <Text fontSize="xs" color={muted}>
                    {fmtDate(e.created_at)}
                    {e.actor_name ? ` · ${e.actor_name}` : ""}
                  </Text>
                </Box>
              ))}
            </VStack>
          </WaCard>
        </VStack>
      </Grid>

      <ConfirmDialog
        isOpen={confirmCancel}
        title="إلغاء الحملة"
        confirmLabel="إلغاء الحملة"
        isLoading={acting === "cancel"}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => act("cancel", campaignsApi.cancel, "تم إلغاء الحملة")}
      >
        لن تُرسل {fmtNum(s.pending)} رسالة متبقية، ولا يمكن استكمال الحملة بعد إلغائها.
      </ConfirmDialog>
    </WaPageShell>
  );
}
