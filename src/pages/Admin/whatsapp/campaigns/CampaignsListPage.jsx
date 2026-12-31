import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Flex,
  HStack,
  Image,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Progress,
  Select,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { MdAdd, MdArrowForward, MdBlock, MdCampaign, MdRefresh } from "react-icons/md";
import { campaignsApi } from "../../../../api/whatsappCampaignsApi";
import { WaCard, WaEmptyState, WaLoading, WaPageShell, WaStatRow } from "../../../../components/whatsapp/ui";
import { Pager, Phone, StatusBadge } from "./CampaignUi";
import { CAMPAIGNS_PATH, CAMPAIGN_STATUS, errMsg, fmtDate, fmtNum } from "./campaignUtils";

const LIMIT = 20;

function OptOutsModal({ isOpen, onClose }) {
  const toast = useToast();
  const [data, setData] = useState({ rows: [], total: 0 });
  const [offset, setOffset] = useState(0);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await campaignsApi.optOuts({ limit: LIMIT, offset }));
    } catch (err) {
      toast({ title: errMsg(err), status: "error" });
    }
  }, [offset, toast]);

  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, load]);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (err) {
      toast({ title: errMsg(err), status: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent dir="rtl" mx={3}>
        <ModalHeader>قائمة إلغاء الاشتراك</ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          <Text fontSize="sm" color="gray.500" mb={4}>
            هذه الأرقام تُستبعد تلقائياً من كل الحملات. يُضاف العميل هنا عندما يرد بكلمة «إيقاف» أو «STOP» بعد استلام حملة.
          </Text>
          <HStack
            as="form"
            mb={4}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await campaignsApi.addOptOut({ phone });
                setPhone("");
              });
            }}
          >
            <Input dir="ltr" placeholder="01012345678" aria-label="رقم الهاتف" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Button type="submit" colorScheme="green" isLoading={busy} isDisabled={!phone.trim()} flexShrink={0}>
              إضافة
            </Button>
          </HStack>
          {!data.rows.length ? (
            <Text color="gray.500" textAlign="center" py={6}>
              القائمة فارغة
            </Text>
          ) : (
            <Box overflowX="auto">
              <Table size="sm">
                <Thead>
                  <Tr>
                    <Th>الرقم</Th>
                    <Th>المصدر</Th>
                    <Th />
                  </Tr>
                </Thead>
                <Tbody>
                  {data.rows.map((r) => (
                    <Tr key={r.phone}>
                      <Td>
                        <Phone value={r.phone} />
                      </Td>
                      <Td fontSize="xs">{r.source === "manual" ? "إضافة يدوية" : `رد على: ${r.campaign_name || "حملة"}`}</Td>
                      <Td textAlign="end">
                        <Button size="xs" variant="ghost" colorScheme="red" isDisabled={busy} onClick={() => void run(() => campaignsApi.removeOptOut(r.phone))}>
                          إزالة
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
          <Pager offset={offset} limit={LIMIT} total={data.total} onChange={setOffset} />
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

export default function CampaignsListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const salesSession = params.get("session") || "";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [optOutsOpen, setOptOutsOpen] = useState(false);
  const muted = useColorModeValue("gray.500", "gray.400");
  const hover = useColorModeValue("green.50", "whiteAlpha.100");

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    try {
      const res = await campaignsApi.list({
        status: status || undefined,
        search: search || undefined,
        sales_session_id: salesSession || undefined,
        limit: LIMIT,
        offset,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(errMsg(err));
    }
  }, [status, search, salesSession, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasRunning = (data?.counts?.running || 0) > 0;
  useEffect(() => {
    if (!hasRunning) return undefined;
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [hasRunning, load]);

  const counts = data?.counts || {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const newPath = `${CAMPAIGNS_PATH}/new${salesSession ? `?session=${salesSession}` : ""}`;
  const open = (c) => navigate(`${CAMPAIGNS_PATH}/${c.id}${c.status === "draft" ? "/edit" : ""}`);
  const filtered = Boolean(status || search || salesSession);

  return (
    <WaPageShell
      title="الحملات التسويقية"
      description="أرسل رسائل واتساب إلى قائمة عملاء من ملف Excel وتابع نتائج كل حملة"
      showAdminNav
      maxW="7xl"
      actions={
        <>
          <Button as={RouterLink} to="/admin/whatsapp/sales-agent" size="sm" variant="outline" leftIcon={<MdArrowForward />}>
            وكيل المبيعات
          </Button>
          <Button size="sm" variant="outline" leftIcon={<MdBlock />} onClick={() => setOptOutsOpen(true)}>
            إلغاء الاشتراك
          </Button>
          <Button size="sm" variant="outline" leftIcon={<MdRefresh />} onClick={() => void load()}>
            تحديث
          </Button>
          <Button as={RouterLink} to={newPath} size="sm" colorScheme="green" leftIcon={<MdAdd />}>
            حملة جديدة
          </Button>
        </>
      }
      alert={
        error ? (
          <Alert status="error" borderRadius="md">
            <AlertIcon />
            {error}
          </Alert>
        ) : null
      }
    >
      <WaStatRow
        columns={{ base: 2, md: 5 }}
        items={[
          { label: "كل الحملات", value: fmtNum(all) },
          { label: "قيد الإرسال", value: fmtNum(counts.running), accent: "blue.500" },
          { label: "متوقفة مؤقتاً", value: fmtNum(counts.paused), accent: "orange.500" },
          { label: "مكتملة", value: fmtNum(counts.completed), accent: "green.500" },
          { label: "مسودات", value: fmtNum(counts.draft) },
        ]}
      />

      <WaCard
        title="سجل الحملات"
        description={salesSession ? "حملات جلسة المبيعات المحددة فقط" : undefined}
        actions={
          <HStack wrap="wrap">
            {salesSession && (
              <Button size="sm" variant="ghost" onClick={() => setParams({})}>
                عرض الكل
              </Button>
            )}
            <Input size="sm" w="220px" borderRadius="md" placeholder="ابحث بالاسم أو نص الرسالة" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            <Select
              size="sm"
              w="150px"
              borderRadius="md"
              aria-label="حالة الحملة"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">كل الحالات</option>
              {Object.entries(CAMPAIGN_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </HStack>
        }
      >
        {!data && !error ? (
          <WaLoading label="جارٍ تحميل الحملات…" />
        ) : !data?.rows.length ? (
          <WaEmptyState
            icon={MdCampaign}
            title={filtered ? "لا توجد حملات مطابقة" : "لا توجد حملات بعد"}
            description={filtered ? "جرّب تغيير البحث أو الفلتر." : "أنشئ أول حملة وارفع قائمة عملائك من ملف Excel."}
          >
            {!filtered && (
              <Button as={RouterLink} to={newPath} colorScheme="green" leftIcon={<MdAdd />}>
                إنشاء حملة جديدة
              </Button>
            )}
          </WaEmptyState>
        ) : (
          <Box overflowX="auto">
            <Table size="sm">
              <Thead>
                <Tr>
                  <Th>الحملة</Th>
                  <Th>الرسالة</Th>
                  <Th>العملاء</Th>
                  <Th>الحالة</Th>
                  <Th minW="170px">النتائج</Th>
                  <Th />
                </Tr>
              </Thead>
              <Tbody>
                {data.rows.map((c) => (
                  <Tr key={c.id} cursor="pointer" _hover={{ bg: hover }} onClick={() => open(c)}>
                    <Td py={3}>
                      <Text fontWeight="700">{c.name}</Text>
                      <Text fontSize="xs" color={muted}>
                        {fmtDate(c.created_at)}
                      </Text>
                      {c.sales_session_name && (
                        <Text fontSize="xs" color={muted}>
                          {c.sales_session_name}
                        </Text>
                      )}
                    </Td>
                    <Td maxW="280px">
                      <Flex align="center" gap={2}>
                        {c.image_url && c.message_type !== "text" && (
                          <Image src={c.image_url} alt="" boxSize="40px" objectFit="cover" borderRadius="md" flexShrink={0} />
                        )}
                        <Text fontSize="sm" noOfLines={2} color={muted}>
                          {c.message_type === "image" ? "صورة فقط" : c.message_body || "—"}
                        </Text>
                      </Flex>
                    </Td>
                    <Td fontWeight="600">{fmtNum(c.total_recipients)}</Td>
                    <Td>
                      <StatusBadge status={c.status} />
                    </Td>
                    <Td>
                      {c.status === "draft" ? (
                        <Text color={muted}>—</Text>
                      ) : (
                        <>
                          <Progress value={c.stats.progress} size="sm" colorScheme="green" borderRadius="full" mb={1} />
                          <Text fontSize="xs" color={muted}>
                            {c.stats.progress}% · <Text as="span" color="green.500">{fmtNum(c.stats.sent)} نجح</Text> ·{" "}
                            <Text as="span" color="red.500">{fmtNum(c.stats.failed + c.stats.unknown)} فشل</Text>
                          </Text>
                        </>
                      )}
                    </Td>
                    <Td textAlign="end">
                      <Button size="xs" variant="outline">
                        {c.status === "draft" ? "استكمال" : "التفاصيل"}
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
        <Pager offset={offset} limit={LIMIT} total={data?.total || 0} onChange={setOffset} />
      </WaCard>
      <OptOutsModal isOpen={optOutsOpen} onClose={() => setOptOutsOpen(false)} />
    </WaPageShell>
  );
}
