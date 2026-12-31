import { useEffect, useMemo, useRef, useState } from "react";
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
  HStack,
  Icon,
  Input,
  Select,
  SimpleGrid,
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
import { MdCloudUpload, MdDownload, MdInsertDriveFile } from "react-icons/md";
import { campaignsApi } from "../../../../api/whatsappCampaignsApi";
import { WaCard, WaStatRow } from "../../../../components/whatsapp/ui";
import { Pager, Phone, StatusBadge } from "./CampaignUi";
import { COUNTRIES, IMPORT_STATUS, errMsg, fmtNum } from "./campaignUtils";

export function FileDrop({ accept, onFile, disabled, title, hint }) {
  const ref = useRef();
  const [over, setOver] = useState(false);
  const bg = useColorModeValue("gray.50", "whiteAlpha.50");
  const activeBg = useColorModeValue("green.50", "whiteAlpha.100");
  const pick = (files) => {
    if (!disabled && files?.[0]) onFile(files[0]);
  };
  return (
    <>
    <input
      ref={ref}
      type="file"
      accept={accept}
      hidden
      onChange={(e) => {
        pick(e.target.files);
        e.target.value = "";
      }}
    />
    <Flex
      as="button"
      type="button"
      w="100%"
      direction="column"
      align="center"
      gap={2}
      py={10}
      px={4}
      border="2px dashed"
      borderColor={over ? "green.400" : "gray.300"}
      borderRadius="xl"
      bg={over ? activeBg : bg}
      opacity={disabled ? 0.6 : 1}
      cursor={disabled ? "wait" : "pointer"}
      _hover={{ borderColor: "green.400" }}
      onClick={() => !disabled && ref.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files);
      }}
    >
      <Icon as={MdCloudUpload} boxSize={12} color="green.500" />
      <Text fontWeight="700">{title}</Text>
      <Text fontSize="sm" color="gray.500">
        {hint}
      </Text>
    </Flex>
    </>
  );
}

export function UploadStep({ campaign, file, analysis, busy, maxBytes, onAnalyze }) {
  const toast = useToast();
  const muted = useColorModeValue("gray.500", "gray.400");
  const base = analysis
    ? { sheet: analysis.sheet, column: analysis.column, has_header: analysis.has_header, country: analysis.country }
    : {};

  const onFile = (f) => {
    if (!/\.(xlsx|xls)$/i.test(f.name)) {
      toast({ title: "اختر ملف Excel بصيغة .xlsx أو .xls", status: "warning" });
      return;
    }
    if (f.size > maxBytes) {
      toast({ title: `حجم الملف أكبر من ${Math.round(maxBytes / 1048576)} ميجابايت`, status: "warning" });
      return;
    }
    onAnalyze(f, { country: analysis?.country || "EG" });
  };

  return (
    <WaCard
      title="رفع ملف العملاء"
      description="سنتعرف على عمود أرقام الهواتف تلقائياً، ويمكنك تغييره."
      actions={
        <Button
          size="sm"
          variant="outline"
          leftIcon={<MdDownload />}
          onClick={() => campaignsApi.downloadTemplate().catch((err) => toast({ title: errMsg(err), status: "error" }))}
        >
          تحميل نموذج
        </Button>
      }
    >
      {!analysis && campaign.total_recipients > 0 && (
        <Alert status="info" borderRadius="md" mb={4}>
          <AlertIcon />
          محفوظ حالياً {fmtNum(campaign.total_recipients)} رقم من «{campaign.source_file_name}». اضغط التالي للمتابعة بها أو ارفع ملفاً بديلاً.
        </Alert>
      )}

      {!analysis ? (
        <FileDrop
          accept=".xlsx,.xls"
          onFile={onFile}
          disabled={busy}
          title={busy ? "جارٍ قراءة الملف…" : "اسحب ملف Excel هنا أو اضغط للاختيار"}
          hint={`الصيغ المدعومة .xlsx و .xls — حتى ${Math.round(maxBytes / 1048576)} ميجابايت`}
        />
      ) : (
        <>
          <Flex justify="space-between" align="center" gap={3} mb={5} wrap="wrap">
            <HStack>
              <Icon as={MdInsertDriveFile} color="green.500" boxSize={6} />
              <Text fontWeight="600" wordBreak="break-all">
                {file.name}
              </Text>
            </HStack>
            <Button as="label" size="sm" variant="outline" cursor="pointer" isDisabled={busy}>
              تغيير الملف
              <input
                type="file"
                accept=".xlsx,.xls"
                hidden
                disabled={busy}
                onChange={(e) => {
                  if (e.target.files[0]) onFile(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </Button>
          </Flex>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {analysis.sheets.length > 1 && (
              <FormControl>
                <FormLabel fontSize="sm">ورقة العمل</FormLabel>
                <Select isDisabled={busy} value={analysis.sheet} onChange={(e) => onAnalyze(file, { sheet: e.target.value, country: analysis.country })}>
                  {analysis.sheets.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({fmtNum(s.rows)} صف)
                    </option>
                  ))}
                </Select>
              </FormControl>
            )}
            <FormControl>
              <FormLabel fontSize="sm">عمود أرقام الهواتف</FormLabel>
              <Select isDisabled={busy} value={analysis.column} onChange={(e) => onAnalyze(file, { ...base, column: e.target.value })}>
                {analysis.columns.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.letter}: {c.label}
                    {c.sample[0] ? ` — ${c.sample[0]}` : ""}
                  </option>
                ))}
              </Select>
              <FormHelperText dir="ltr" textAlign="start">
                {analysis.columns.find((c) => c.index === analysis.column)?.sample.join("  ·  ")}
              </FormHelperText>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">الدولة الافتراضية</FormLabel>
              <Select isDisabled={busy} value={analysis.country} onChange={(e) => onAnalyze(file, { ...base, country: e.target.value })}>
                {COUNTRIES.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </Select>
              <FormHelperText>تُستخدم للأرقام المكتوبة بدون كود الدولة.</FormHelperText>
            </FormControl>
            <Checkbox
              colorScheme="green"
              isDisabled={busy}
              isChecked={analysis.has_header}
              onChange={(e) => onAnalyze(file, { ...base, has_header: e.target.checked })}
            >
              الصف الأول يحتوي على عناوين الأعمدة
            </Checkbox>
          </SimpleGrid>
          <Text mt={5} fontSize="sm" color={analysis.summary.valid ? "green.600" : "red.500"} fontWeight="600">
            {busy ? <Text as="span" color={muted}>جارٍ التحليل…</Text> : `تم العثور على ${fmtNum(analysis.summary.valid)} رقم صالح من أصل ${fmtNum(analysis.summary.total)}`}
          </Text>
        </>
      )}
    </WaCard>
  );
}

const LIMIT = 50;

export function ReviewNumbersStep({ campaign, analysis }) {
  const toast = useToast();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [saved, setSaved] = useState({ rows: [], total: 0 });
  const summary = analysis?.summary || campaign.import_summary || {};

  useEffect(() => {
    if (analysis) return;
    campaignsApi
      .recipients(campaign.id, { limit: LIMIT, offset })
      .then(setSaved)
      .catch((err) => toast({ title: errMsg(err), status: "error" }));
  }, [analysis, campaign.id, offset, toast]);

  const rows = useMemo(() => {
    if (!analysis) return [];
    const q = search.trim();
    return analysis.rows.filter((r) => (!filter || r.status === filter) && (!q || r.raw.includes(q) || r.phone?.includes(q)));
  }, [analysis, filter, search]);

  const page = analysis
    ? rows.slice(offset, offset + LIMIT)
    : saved.rows.map((r) => ({ row: r.source_row, raw: r.raw_phone, phone: r.phone, status: "valid" }));
  const tooMany = analysis && summary.valid > analysis.max_recipients;

  return (
    <WaCard title="مراجعة قائمة الأرقام" description="سيتم الإرسال إلى الأرقام الصالحة فقط بعد توحيد صيغتها الدولية.">
      <WaStatRow
        columns={{ base: 2, md: summary.opted_out ? 5 : 4 }}
        items={[
          { label: "إجمالي الصفوف", value: fmtNum(summary.total), hint: summary.empty ? `${fmtNum(summary.empty)} خلية فارغة` : undefined },
          { label: "أرقام صحيحة", value: fmtNum(summary.valid), accent: "green.500" },
          { label: "أرقام مكررة", value: fmtNum(summary.duplicate), accent: "orange.500" },
          { label: "أرقام غير صالحة", value: fmtNum(summary.invalid), accent: "red.500" },
          ...(summary.opted_out ? [{ label: "ألغوا الاشتراك", value: fmtNum(summary.opted_out), accent: "purple.500" }] : []),
        ]}
      />
      {tooMany && (
        <Alert status="error" borderRadius="md" mt={4}>
          <AlertIcon />
          الحد الأقصى {fmtNum(analysis.max_recipients)} رقم في الحملة الواحدة. قسّم الملف على أكثر من حملة.
        </Alert>
      )}
      {analysis && (
        <Flex gap={2} my={4} wrap="wrap" align="center">
          {[["", "الكل"], ...Object.entries(IMPORT_STATUS).filter(([k]) => summary[k]).map(([k, v]) => [k, v.label])].map(([k, label]) => (
            <Button
              key={k}
              size="sm"
              borderRadius="full"
              colorScheme={filter === k ? "green" : "gray"}
              variant={filter === k ? "solid" : "outline"}
              onClick={() => {
                setFilter(k);
                setOffset(0);
              }}
            >
              {label}
            </Button>
          ))}
          <Input
            size="sm"
            maxW="220px"
            borderRadius="md"
            placeholder="بحث برقم"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
          />
        </Flex>
      )}
      <Box overflowX="auto" mt={4}>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>الصف</Th>
              <Th>الرقم في الملف</Th>
              <Th>الرقم الموحد</Th>
              <Th>الحالة</Th>
              <Th>ملاحظة</Th>
            </Tr>
          </Thead>
          <Tbody>
            {page.map((r) => (
              <Tr key={r.row}>
                <Td color="gray.500">{r.row}</Td>
                <Td>
                  <bdi dir="ltr">{r.raw}</bdi>
                </Td>
                <Td>
                  <Phone value={r.phone} />
                </Td>
                <Td>
                  <StatusBadge status={r.status} map={IMPORT_STATUS} />
                </Td>
                <Td fontSize="xs" color="gray.500">
                  {r.reason || ""}
                </Td>
              </Tr>
            ))}
            {!page.length && (
              <Tr>
                <Td colSpan={5} textAlign="center" py={6} color="gray.500">
                  لا توجد أرقام
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      </Box>
      <Pager offset={offset} limit={LIMIT} total={analysis ? rows.length : saved.total} onChange={setOffset} />
    </WaCard>
  );
}
