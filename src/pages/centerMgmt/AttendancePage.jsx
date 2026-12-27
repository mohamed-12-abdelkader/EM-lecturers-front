import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Switch,
  Text,
  useColorModeValue,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  FaCheckDouble,
  FaExclamationTriangle,
  FaLayerGroup,
  FaQrcode,
  FaRedo,
  FaSave,
  FaUndo,
  FaUsers,
} from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import {
  attendanceRows,
  useAttendance,
  useAttendanceCache,
  useAttendanceMutations,
  useCenterSettings,
  useGroupStudents,
  useGroups,
} from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { apiErrorMessage } from "../../api/centerMgmtApi";
import {
  ACCENT,
  ATTENDANCE_LABELS,
  BRAND_ORANGE,
  field,
  formatDate,
  todayISO,
} from "./centerMgmtUtils";
import { EmptyState, LoadingBlock, PageHeader, PrimaryButton, Surface } from "./components/UiBits";
import { SIDEBAR_W } from "./components/CenterLayout";
import AttendanceScanner from "./attendance/AttendanceScanner";
import StudentList from "./attendance/StudentList";
import { warmUpQrDecoder } from "./attendance/qrDecoder";
import { primeScanAudio, scanFeedback } from "./attendance/scanFeedback";
import { buildRosterIndex, isScheduledDay, resolveInput } from "./attendance/scanLogic";
import { buildSession, filterItems, isAttended, UNRECORDED } from "./attendance/sessionModel";
import { useScanQueue } from "./attendance/useScanQueue";

const EMPTY = [];
const NO_EDITS = {};
const GROUP_KEY = "center-attendance-group";
const SCANNER_REFRESH_MS = 60_000;

const TILES = [
  { key: "all", label: "الكل", color: "blue.500" },
  { key: "present", label: "حاضر", color: "green.500" },
  { key: "late", label: "متأخر", color: "orange.500" },
  { key: "absent", label: "غائب", color: "red.500" },
  { key: "excused", label: "بعذر", color: "purple.500" },
  { key: UNRECORDED, label: "لم يُسجَّل", color: "gray.400" },
];

const readSavedGroup = () => {
  try {
    return sessionStorage.getItem(GROUP_KEY) || "";
  } catch {
    return "";
  }
};

const saveGroup = (id) => {
  try {
    sessionStorage.setItem(GROUP_KEY, id);
  } catch {
    /* ignore */
  }
};

const without = (edits, studentId) =>
  Object.fromEntries(Object.entries(edits).filter(([id]) => Number(id) !== studentId));

const timeOf = (value) =>
  value
    ? new Date(value).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })
    : "";

function StatusTile({ tile, value, active, onClick }) {
  const border = useColorModeValue("gray.200", "gray.700");
  const bg = useColorModeValue("white", "gray.800");
  const activeBg = useColorModeValue("blue.50", "whiteAlpha.200");
  const muted = useColorModeValue("gray.600", "gray.400");
  return (
    <Box
      as="button"
      type="button"
      aria-pressed={active}
      onClick={onClick}
      textAlign="start"
      px={3.5}
      py={2.5}
      borderRadius="xl"
      borderWidth="1px"
      borderColor={active ? ACCENT : border}
      bg={active ? activeBg : bg}
      _focusVisible={{ boxShadow: "outline" }}
      data-tile={tile.key}
    >
      <HStack spacing={2}>
        <Box w="8px" h="8px" borderRadius="full" bg={tile.color} flexShrink={0} />
        <Text fontSize="xs" color={muted} noOfLines={1}>
          {tile.label}
        </Text>
      </HStack>
      <Text fontSize="2xl" fontWeight="black" lineHeight="1.3">
        {value}
      </Text>
    </Box>
  );
}

export default function AttendancePage() {
  const toast = useToast();
  const { data: groupsData, isLoading: loadingGroups } = useGroups({ limit: 100, status: "active" });
  const groups = groupsData?.items || EMPTY;
  const { data: settings } = useCenterSettings();

  const [chosenGroup, setChosenGroup] = useState(readSavedGroup);
  const [date, setDate] = useState(todayISO);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanStatus, setScanStatus] = useState("present");
  const [scanResult, setScanResult] = useState(null);
  // كل حصة (مجموعة + تاريخ) لها تعديلاتها، فالتنقل بين المجموعات لا يضيّعها
  const [editsBySession, setEditsBySession] = useState({});
  const [exceptions, setExceptions] = useState({});

  const muted = useColorModeValue("gray.600", "gray.400");
  const border = useColorModeValue("gray.200", "gray.700");
  const barBg = useColorModeValue("white", "gray.900");
  const warnBg = useColorModeValue("orange.50", "rgba(221,107,32,.16)");
  const errorBg = useColorModeValue("red.50", "rgba(229,62,62,.16)");

  // المحفوظة، ثم المجموعة الوحيدة، ثم المجموعة الوحيدة اللي ميعادها النهارده
  const groupId = useMemo(() => {
    if (!groups.length) return "";
    if (groups.some((g) => String(g.id) === String(chosenGroup))) return String(chosenGroup);
    if (groups.length === 1) return String(groups[0].id);
    const today = groups.filter((g) => isScheduledDay(g.days, todayISO()));
    return today.length === 1 ? String(today[0].id) : "";
  }, [groups, chosenGroup]);

  const group = groups.find((g) => String(g.id) === groupId);
  const session = `${groupId}|${date}`;
  const edits = editsBySession[session] || NO_EDITS;
  const allowException = Boolean(exceptions[session]);

  const params = useMemo(() => ({ group_id: groupId || undefined, date: date || undefined }), [groupId, date]);
  const attendance = useAttendance(params, {
    refetchInterval: scannerOpen ? SCANNER_REFRESH_MS : false,
  });
  const roster = useGroupStudents(groupId);
  const students = roster.data ?? EMPTY;
  const rows = useMemo(() => attendanceRows(attendance.data), [attendance.data]);
  const { bulk } = useAttendanceMutations();
  const { patchRows, refreshAll } = useAttendanceCache();

  const scannerOpenRef = useRef(false);
  scannerOpenRef.current = scannerOpen;

  const setEdits = useCallback((key, update) => {
    setEditsBySession((all) => {
      const next = update(all[key] || NO_EDITS);
      const copy = { ...all };
      if (Object.keys(next).length) copy[key] = next;
      else delete copy[key];
      return copy;
    });
  }, []);

  const dropEdit = useCallback(
    (key, studentId) =>
      setEdits(key, (current) =>
        current[studentId] ? without(current, studentId) : current,
      ),
    [setEdits],
  );

  const handleSettled = useCallback(
    async (entry, result) => {
      const [entryGroup, entryDate] = entry.session.split("|");
      if (result?.attendance) {
        await patchRows({ group_id: entryGroup, date: entryDate }, [
          {
            ...result.attendance,
            student_name: result.student?.full_name || entry.name,
            student_code: result.student?.student_code || entry.code,
          },
        ]);
      }
      if (!scannerOpenRef.current && result) refreshAll();

      if (entry.state === "failed") {
        scanFeedback("error");
        setScanResult({
          kind: "error",
          title: entry.name || "لم يُسجَّل",
          detail: entry.message,
          at: Date.now(),
        });
        return;
      }
      if (entry.known) return; // النتيجة ظهرت بالفعل لحظة المسح
      const already = entry.state === "already";
      scanFeedback(already ? "already" : "ok");
      setScanResult((current) =>
        current?.key && current.key !== entry.key
          ? current
          : {
              kind: already ? "already" : "ok",
              title: entry.name,
              detail: [
                already ? "مسجّل بالفعل" : ATTENDANCE_LABELS[entry.status].label,
                entry.guest ? "من مجموعة أخرى" : null,
              ]
                .filter(Boolean)
                .join(" · "),
              key: entry.key,
              at: Date.now(),
            },
      );
    },
    [patchRows, refreshAll],
  );

  const { entries, enqueue, busy } = useScanQueue({ onSettled: handleSettled });
  const sessionEntries = useMemo(() => entries.filter((e) => e.session === session), [entries, session]);
  const failedCount = sessionEntries.filter((e) => e.state === "failed" && e.canRetry).length;

  const pending = useMemo(() => {
    const map = new Map();
    sessionEntries.forEach((e) => {
      if (e.studentId && (e.state === "saving" || e.state === "waiting")) {
        map.set(Number(e.studentId), { status: e.status, at: e.at });
      }
    });
    return map;
  }, [sessionEntries]);

  const model = useMemo(
    () => buildSession({ students, rows, pending, edits, date }),
    [students, rows, pending, edits, date],
  );
  const index = useMemo(() => buildRosterIndex(students), [students]);
  const numericCodes = useMemo(
    () => students.every((s) => /^\d*$/.test(String(s.student_code ?? ""))),
    [students],
  );

  const ready = Boolean(groupId) && Boolean(date) && attendance.isSuccess && roster.isSuccess;
  const scheduleBlocked =
    Boolean(group) &&
    Boolean(date) &&
    settings?.attendance_mode === "group_schedule" &&
    !isScheduledDay(group.days, date);

  useEffect(() => {
    warmUpQrDecoder();
  }, []);

  // الخروج من الصفحة والكاميرا مفتوحة: باقي الصفحات تعرض الأرقام الجديدة
  useEffect(
    () => () => {
      if (!scannerOpenRef.current) return;
      scannerOpenRef.current = false;
      refreshAll();
    },
    [refreshAll],
  );

  const unsaved = busy || Object.keys(editsBySession).length > 0;
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  /* ------------------------------------------------------------------ المسح */

  const liveRef = useRef(null);
  liveRef.current = { model, index, session, groupId, date, scanStatus, allowException, scheduleBlocked };

  const showResult = (kind, title, detail, key) => {
    if (kind !== "pending") scanFeedback(kind);
    setScanResult({ kind, title, detail, key, at: Date.now() });
  };

  const submit = useCallback(
    (text, fromCamera) => {
      const live = liveRef.current;
      const input = resolveInput(text, live.index);
      if (!input) return;

      if (input.code && !input.student && fromCamera && !/^[\w-]{1,24}$/.test(input.code)) {
        showResult("error", "هذا ليس كارت طالب", "وجّه الكاميرا لكود الكارت");
        return;
      }
      if (input.ambiguous) {
        showResult("error", `الكود ${input.code} لأكثر من طالب`, "امسح الكارت أو سجّله من القائمة بالاسم");
        return;
      }
      if (live.scheduleBlocked && !live.allowException) {
        showResult("error", "اليوم ليس من مواعيد المجموعة", "فعّل الاستثناء تحت الكاميرا ثم امسح مرة أخرى");
        return;
      }

      const student = input.student;
      const known = student && live.model.roster.find((item) => item.id === Number(student.id));
      if (known && isAttended(known.recorded)) {
        dropEdit(live.session, known.id);
        const time = timeOf(known.checkedInAt);
        showResult(
          "already",
          known.name,
          `مسجّل بالفعل: ${ATTENDANCE_LABELS[known.recorded].label}${time ? ` ${time}` : ""}`,
        );
        return;
      }

      const key = `${live.session}|${known?.id ?? input.token ?? input.code}`;
      if (known) {
        dropEdit(live.session, known.id);
        showResult("ok", known.name, `${ATTENDANCE_LABELS[live.scanStatus].label} · كود ${known.code}`, key);
      } else {
        showResult("pending", "جارٍ التحقق من الكارت", "الطالب ليس في قائمة المجموعة", key);
      }

      enqueue({
        key,
        session: live.session,
        known: Boolean(known),
        studentId: known?.id ?? null,
        name: known?.name || "",
        code: known?.code || input.code || "",
        status: live.scanStatus,
        payload: {
          group_id: Number(live.groupId),
          attendance_date: live.date,
          status: live.scanStatus,
          allow_exception: live.allowException || undefined,
          ...(input.token ? { qr_token: input.token } : { student_code: input.code }),
        },
      });
    },
    [dropEdit, enqueue],
  );

  const handleCameraCode = useCallback((text) => submit(text, true), [submit]);
  const handleManualCode = useCallback((text) => submit(text, false), [submit]);
  const handleRetry = useCallback(
    (entry) =>
      enqueue({
        ...entry,
        payload: {
          ...entry.payload,
          allow_exception: liveRef.current.allowException || entry.payload.allow_exception,
        },
      }),
    [enqueue],
  );

  const openScanner = () => {
    primeScanAudio();
    setScanResult(null);
    setScannerOpen(true);
  };
  const closeScanner = () => {
    setScannerOpen(false);
    refreshAll();
  };

  /* --------------------------------------------------------------- اليدوي */

  const recordedRef = useRef(new Map());
  recordedRef.current = useMemo(
    () => new Map([...model.roster, ...model.guests].map((item) => [item.id, item.recorded])),
    [model],
  );

  const setStatus = useCallback(
    (studentId, status) =>
      setEdits(session, (current) => {
        // الضغط مرة ثانية على نفس التعديل، أو الرجوع للحالة المسجّلة، يلغي التعديل
        if (current[studentId] === status || recordedRef.current.get(studentId) === status) {
          return without(current, studentId);
        }
        return { ...current, [studentId]: status };
      }),
    [session, setEdits],
  );

  const markAll = (status, only) =>
    setEdits(session, (current) => {
      const next = { ...current };
      model.roster.filter(only).forEach((item) => {
        if (item.recorded === status) delete next[item.id];
        else next[item.id] = status;
      });
      return next;
    });

  const save = async () => {
    const autoAbsent = model.missing;
    const records = [
      ...model.dirty.map((item) => ({ student_id: item.id, status: item.status })),
      ...autoAbsent.map((item) => ({ student_id: item.id, status: "absent", only_if_missing: true })),
    ];
    if (!records.length) return;
    try {
      const result = await bulk.mutateAsync({
        group_id: Number(groupId),
        attendance_date: date,
        allow_exception: allowException || undefined,
        records,
      });
      const skipped = new Map((result?.skipped || []).map((s) => [Number(s.student_id), s.reason]));
      const names = new Map([...model.roster, ...model.guests].map((item) => [item.id, item]));
      await patchRows(
        params,
        (result?.records || []).map((row) => ({
          ...row,
          student_name: names.get(Number(row.student_id))?.name,
          student_code: names.get(Number(row.student_id))?.code,
        })),
      );
      // ما تخطّاه السيرفر يبقى ظاهراً كتعديل غير محفوظ، وما عُدّل أثناء الحفظ لا يضيع
      const sent = new Map(records.map((r) => [r.student_id, r.status]));
      setEdits(session, (current) =>
        Object.fromEntries(
          Object.entries(current).filter(
            ([id, status]) => skipped.has(Number(id)) || sent.get(Number(id)) !== status,
          ),
        ),
      );
      refreshAll();
      toast(
        skipped.size
          ? {
              title: `لم يُحفظ ${skipped.size} من ${records.length}`,
              description: [...new Set(skipped.values())].join(" · "),
              status: "warning",
              duration: 7000,
              isClosable: true,
            }
          : { title: "تم حفظ الحضور", status: "success", duration: 2000 },
      );
    } catch (err) {
      toast({
        title: "لم يُحفظ الحضور",
        description: apiErrorMessage(err),
        status: "error",
        duration: 6000,
        isClosable: true,
      });
    }
  };

  /* --------------------------------------------------------------- العرض */

  const visible = useMemo(() => filterItems(model.roster, { search, status: filter }), [model, search, filter]);
  const visibleGuests = useMemo(
    () => filterItems(model.guests, { search, status: filter }),
    [model, search, filter],
  );
  const tileValue = (key) => (key === "all" ? model.roster.length : model.counts[key]);
  const missingCount = model.missing.length;
  const canSave = ready && model.started && (model.dirty.length > 0 || missingCount > 0);
  const loadError = attendance.error || roster.error;

  const barText = !model.started
    ? "امسح الكروت أو علّم الحضور من القائمة"
    : model.dirty.length && missingCount
      ? `${model.dirty.length} تعديل، و${missingCount} لم يُسجَّلوا سيُحفظون غياب`
      : model.dirty.length
        ? `${model.dirty.length} تعديل غير محفوظ`
        : missingCount
          ? `${missingCount} لم يُسجَّلوا. عند انتهاء الحصة سجّلهم غياب`
          : model.counts[UNRECORDED]
            ? `الحضور محفوظ. ${model.counts[UNRECORDED]} انضموا للمجموعة بعد تاريخ الحصة`
            : "كل الحضور محفوظ";

  return (
    <Box pb={ready && students.length ? "150px" : 4}>
      <PageHeader title="تسجيل الحضور" description="امسح كروت الطلاب، أو علّم الحضور من القائمة ثم احفظ" />

      <Surface mb={4}>
        <Flex gap={3} align="flex-end" direction={{ base: "column", md: "row" }}>
          <FormControl flex={2}>
            <FormLabel fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
              المجموعة
            </FormLabel>
            <Select
              placeholder={loadingGroups ? "جارٍ تحميل المجموعات" : "اختر المجموعة"}
              value={groupId}
              onChange={(e) => {
                setChosenGroup(e.target.value);
                saveGroup(e.target.value);
                setSearch("");
                setFilter("all");
              }}
              borderRadius="xl"
              h="48px"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {field(g, "name")}
                  {isScheduledDay(g.days, date) ? " (ميعادها اليوم ده)" : ""}
                </option>
              ))}
            </Select>
          </FormControl>
          <FormControl flex={1}>
            <FormLabel fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
              تاريخ الحصة
            </FormLabel>
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setFilter("all");
              }}
              borderRadius="xl"
              h="48px"
            />
          </FormControl>
          <Button
            leftIcon={<FaQrcode />}
            onClick={openScanner}
            isDisabled={!ready || !students.length}
            h="48px"
            px={8}
            w={{ base: "full", md: "auto" }}
            borderRadius="xl"
            bg={BRAND_ORANGE}
            color="white"
            fontWeight="black"
            flexShrink={0}
            _hover={{ bg: "#C05621", _disabled: { bg: BRAND_ORANGE } }}
          >
            مسح الكروت
          </Button>
        </Flex>

        {scheduleBlocked ? (
          <Flex as="label" align="center" gap={3} mt={3} px={4} py={3} borderRadius="xl" bg={warnBg} cursor="pointer">
            <Switch
              colorScheme="orange"
              isChecked={allowException}
              onChange={(e) => {
                const { checked } = e.target;
                setExceptions((all) => ({ ...all, [session]: checked }));
              }}
            />
            <Text fontSize="sm">
              هذا اليوم ليس من مواعيد المجموعة ({(group.days || []).join("، ") || "بدون مواعيد"}). فعّل
              الاستثناء لتسجيل الحضور.
            </Text>
          </Flex>
        ) : null}

        {failedCount && !scannerOpen ? (
          <Flex align="center" gap={3} mt={3} px={4} py={3} borderRadius="xl" bg={errorBg}>
            <Box as={FaExclamationTriangle} color="red.500" flexShrink={0} />
            <Text fontSize="sm" flex={1}>
              {failedCount} كارت لم يُسجَّل
            </Text>
            <Button size="sm" colorScheme="red" variant="outline" onClick={openScanner}>
              عرض
            </Button>
          </Flex>
        ) : null}
      </Surface>

      {!groupId ? (
        loadingGroups ? (
          <LoadingBlock label="جارٍ تحميل المجموعات" />
        ) : (
          <EmptyState
            icon={FaLayerGroup}
            title={groups.length ? "اختر المجموعة" : "لا توجد مجموعات"}
            description={groups.length ? "اختر المجموعة من الأعلى لبدء الحضور" : "أضف مجموعة أولاً من صفحة المجموعات"}
          />
        )
      ) : !date ? (
        <EmptyState icon={FaLayerGroup} title="اختر تاريخ الحصة" />
      ) : loadError && !ready ? (
        <EmptyState
          icon={FaExclamationTriangle}
          title="تعذر تحميل الحضور"
          description={apiErrorMessage(loadError)}
          action={
            <Button
              leftIcon={<FaRedo />}
              isLoading={attendance.isFetching || roster.isFetching}
              onClick={() => {
                attendance.refetch();
                roster.refetch();
              }}
            >
              إعادة المحاولة
            </Button>
          }
        />
      ) : !ready ? (
        <LoadingBlock label="جارٍ تحميل قائمة الطلاب" />
      ) : !students.length && !model.guests.length ? (
        <EmptyState
          icon={FaUsers}
          title="لا يوجد طلاب في هذه المجموعة"
          description="أضف طلاباً للمجموعة أولاً ثم ارجع لتسجيل الحضور"
        />
      ) : (
        <VStack align="stretch" spacing={4}>
          <SimpleGrid columns={{ base: 3, lg: 6 }} spacing={{ base: 2, md: 3 }}>
            {TILES.map((tile) => (
              <StatusTile
                key={tile.key}
                tile={tile}
                value={tileValue(tile.key)}
                active={filter === tile.key}
                onClick={() => setFilter(filter === tile.key ? "all" : tile.key)}
              />
            ))}
          </SimpleGrid>

          <Surface>
            <Flex gap={3} mb={4} direction={{ base: "column", md: "row" }} align={{ md: "center" }}>
              <InputGroup flex={1} maxW={{ md: "360px" }}>
                <InputLeftElement pointerEvents="none" h="44px">
                  <FiSearch color="gray" />
                </InputLeftElement>
                <Input
                  placeholder="بحث بالاسم أو الكود أو التليفون"
                  aria-label="بحث في الطلاب"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  borderRadius="xl"
                  h="44px"
                />
              </InputGroup>
              <Text fontSize="sm" color={muted} flex={1} data-testid="session-rate">
                {model.rate == null ? "" : `نسبة الحضور ${model.rate}%`}
                {model.guests.length ? ` · ${model.guests.length} من مجموعات أخرى` : ""}
              </Text>
              <HStack spacing={2}>
                <Button
                  size="sm"
                  h="40px"
                  flex={{ base: 1, md: "none" }}
                  leftIcon={<FaCheckDouble />}
                  colorScheme="green"
                  variant="outline"
                  borderRadius="xl"
                  onClick={() => markAll("present", (i) => !["late", "excused"].includes(i.status))}
                >
                  الكل حاضر
                </Button>
                {model.counts[UNRECORDED] ? (
                  <Button
                    size="sm"
                    h="40px"
                    flex={{ base: 1, md: "none" }}
                    colorScheme="red"
                    variant="outline"
                    borderRadius="xl"
                    onClick={() => markAll("absent", (i) => i.status === UNRECORDED)}
                  >
                    {model.started ? "الباقي غائب" : "الكل غائب"}
                  </Button>
                ) : null}
              </HStack>
            </Flex>

            {visible.length || visibleGuests.length ? (
              <VStack align="stretch" spacing={5}>
                <StudentList items={visible} onChange={setStatus} />
                <StudentList title="من مجموعات أخرى" items={visibleGuests} onChange={setStatus} />
              </VStack>
            ) : (
              <EmptyState
                title="لا يوجد طلاب هنا"
                description="غيّر البحث أو الحالة المختارة"
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setFilter("all");
                    }}
                  >
                    عرض كل الطلاب
                  </Button>
                }
              />
            )}
          </Surface>
        </VStack>
      )}

      {ready && (students.length || model.guests.length) ? (
        <Box
          position="fixed"
          bottom={0}
          insetInlineStart={{ base: 0, md: SIDEBAR_W }}
          insetInlineEnd={0}
          zIndex={25}
          bg={barBg}
          borderTopWidth="1px"
          borderColor={border}
          px={{ base: 4, md: 6 }}
          pt={3}
          pb="calc(12px + env(safe-area-inset-bottom))"
        >
          <Flex
            maxW="7xl"
            mx="auto"
            gap={{ base: 2, md: 4 }}
            align={{ base: "stretch", md: "center" }}
            direction={{ base: "column", md: "row" }}
          >
            <Text fontSize="sm" flex={1} data-testid="save-hint">
              {barText}
            </Text>
            <HStack spacing={2}>
              {model.dirty.length ? (
                <Button
                  leftIcon={<FaUndo />}
                  variant="outline"
                  h="46px"
                  borderRadius="xl"
                  onClick={() => setEdits(session, () => NO_EDITS)}
                  isDisabled={bulk.isPending}
                >
                  تراجع
                </Button>
              ) : null}
              <PrimaryButton
                leftIcon={<FaSave />}
                onClick={save}
                isLoading={bulk.isPending}
                isDisabled={!canSave}
                h="46px"
                px={8}
                flex={{ base: 1, md: "none" }}
              >
                {model.dirty.length || !missingCount || !model.started
                  ? "حفظ الحضور"
                  : `تسجيل ${missingCount} غياب`}
              </PrimaryButton>
            </HStack>
          </Flex>
        </Box>
      ) : null}

      <AttendanceScanner
        isOpen={scannerOpen}
        onClose={closeScanner}
        title={field(group, "name") || ""}
        subtitle={`${formatDate(date)}${date === todayISO() ? "" : " (ليس تاريخ اليوم)"}`}
        attendedCount={model.attended}
        totalCount={model.roster.length}
        guestCount={model.guests.filter((g) => isAttended(g.recorded)).length}
        numericCodes={numericCodes}
        scanStatus={scanStatus}
        onScanStatusChange={setScanStatus}
        exception={
          scheduleBlocked
            ? {
                checked: allowException,
                onChange: (checked) => setExceptions((all) => ({ ...all, [session]: checked })),
                label: "استثناء: اليوم ليس من مواعيد المجموعة",
              }
            : null
        }
        result={scanResult}
        entries={sessionEntries}
        onCode={handleCameraCode}
        onManual={handleManualCode}
        onRetry={handleRetry}
      />
    </Box>
  );
}
