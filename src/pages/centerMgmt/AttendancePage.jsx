import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Textarea,
  Th,
  Thead,
  Tr,
  useColorModeValue,
  useDisclosure,
  useToast,
  VStack,
  Wrap,
  WrapItem,
  Progress,
  Circle,
} from "@chakra-ui/react";
import {
  FaCalendarAlt,
  FaCheck,
  FaCheckCircle,
  FaCheckDouble,
  FaClock,
  FaLayerGroup,
  FaQrcode,
  FaSave,
  FaTimes,
  FaTimesCircle,
  FaUserCheck,
  FaUserInjured,
  FaUsers,
} from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import { Html5Qrcode } from "html5-qrcode";
import {
  useAttendance,
  useAttendanceMutations,
  useCenterSettings,
  useGroupStudents,
  useGroups,
} from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { apiErrorMessage } from "../../api/centerMgmtApi";
import {
  ACCENT,
  ATTENDANCE_LABELS,
  ATTENDANCE_MODE_LABELS,
  BRAND_ORANGE,
  field,
  formatDate,
  parseQrScan,
  studentCode,
  studentName,
  todayISO,
} from "./centerMgmtUtils";
import {
  DesktopOnly,
  EmptyState,
  ListCard,
  LoadingBlock,
  MobileOnly,
  PageHeader,
  PrimaryButton,
  StatusBadge,
  Surface,
} from "./components/UiBits";

const STATUS_KEYS = ["present", "absent", "late", "excused"];
const EMPTY_STUDENTS = [];

function buildRosterMap(students, todayData) {
  const existing = Array.isArray(todayData)
    ? todayData
    : todayData?.items || todayData?.records || todayData?.attendance || [];
  const byStudent = {};
  existing.forEach((r) => {
    const sid = field(r, "student_id", "studentId");
    if (sid != null) byStudent[String(sid)] = field(r, "status") || "absent";
  });
  const map = {};
  students.forEach((s) => {
    map[String(s.id)] = byStudent[String(s.id)] || "absent";
  });
  return map;
}

const STATUS_BTNS = {
  present: { icon: FaCheck, label: "ح", title: "حاضر", active: "green.500", soft: "green.50" },
  absent: { icon: FaTimes, label: "غ", title: "غائب", active: "red.500", soft: "red.50" },
  late: { icon: FaClock, label: "ت", title: "متأخر", active: "orange.500", soft: "orange.50" },
  excused: { icon: FaUserInjured, label: "ع", title: "بعذر", active: "purple.500", soft: "purple.50" },
};

function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "؟";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

function playScanTone(ok) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = ok ? 880 : 240;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (ok ? 0.16 : 0.32));
    osc.start(now);
    osc.stop(now + (ok ? 0.18 : 0.34));
    setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    /* ignore */
  }
}

function vibrateScan(ok) {
  try {
    if (navigator.vibrate) navigator.vibrate(ok ? [40, 30, 40] : [120, 60, 120]);
  } catch {
    /* ignore */
  }
}

function StatusPicker({ value, onChange, size = "md" }) {
  const idleBg = useColorModeValue("gray.100", "whiteAlpha.100");
  const idleColor = useColorModeValue("gray.600", "gray.300");
  const btnSize = size === "sm" ? "34px" : "38px";

  return (
    <HStack spacing={1.5} flexShrink={0}>
      {STATUS_KEYS.map((key) => {
        const cfg = STATUS_BTNS[key];
        const active = value === key;
        return (
          <Button
            key={key}
            type="button"
            title={cfg.title}
            aria-label={cfg.title}
            minW={btnSize}
            h={btnSize}
            px={0}
            borderRadius="xl"
            fontWeight="black"
            fontSize="xs"
            borderWidth="1.5px"
            borderColor={active ? cfg.active : "transparent"}
            bg={active ? cfg.active : idleBg}
            color={active ? "white" : idleColor}
            boxShadow={active ? "sm" : "none"}
            transition="all 0.15s ease"
            _hover={{ bg: active ? cfg.active : cfg.soft, transform: "translateY(-1px)" }}
            onClick={() => onChange(key)}
          >
            {cfg.label}
          </Button>
        );
      })}
    </HStack>
  );
}

function SummaryStat({ label, value, scheme, icon, total }) {
  const bg = useColorModeValue(`${scheme}.50`, "whiteAlpha.100");
  const border = useColorModeValue(`${scheme}.100`, "whiteAlpha.200");
  const valueColor = useColorModeValue("gray.900", "white");
  const trackBg = useColorModeValue("blackAlpha.100", "whiteAlpha.200");
  const pct = total > 0 ? Math.round((Number(value) / total) * 100) : 0;

  return (
    <Box
      p={{ base: 3, md: 3.5 }}
      borderRadius="2xl"
      bg={bg}
      borderWidth="1px"
      borderColor={border}
      minW={0}
    >
      <Flex justify="space-between" align="flex-start" mb={2} gap={2}>
        <Box minW={0}>
          <Text fontSize="10px" fontWeight="bold" color={`${scheme}.600`} mb={0.5}>
            {label}
          </Text>
          <Text fontSize={{ base: "xl", md: "2xl" }} fontWeight="black" color={valueColor} lineHeight="1">
            {value}
          </Text>
        </Box>
        <Flex
          w={8}
          h={8}
          borderRadius="lg"
          bg="white"
          _dark={{ bg: "blackAlpha.400" }}
          align="center"
          justify="center"
          flexShrink={0}
        >
          <Icon as={icon} color={`${scheme}.500`} boxSize={3.5} />
        </Flex>
      </Flex>
      <Progress
        value={pct}
        size="xs"
        borderRadius="full"
        colorScheme={scheme}
        bg={trackBg}
      />
      <Text fontSize="10px" color="gray.500" mt={1.5} fontWeight="semibold">
        {pct}% من المجموعة
      </Text>
    </Box>
  );
}

function StudentRow({ student, index, status, isDirty, onChange }) {
  const meta = ATTENDANCE_LABELS[status] || ATTENDANCE_LABELS.absent;
  const muted = useColorModeValue("gray.500", "gray.400");
  const avatarBg = useColorModeValue(`${meta.scheme}.100`, "whiteAlpha.200");
  const name = studentName(student);

  return (
    <ListCard p={3.5}>
      <Flex align="center" gap={3}>
        <Circle size="40px" bg={avatarBg} color={`${meta.scheme}.700`} fontWeight="black" fontSize="xs" flexShrink={0}>
          {initials(name)}
        </Circle>
        <Box flex={1} minW={0}>
          <HStack spacing={2} mb={0.5}>
            <Text fontSize="10px" color={muted} fontWeight="bold">
              #{index + 1}
            </Text>
            {isDirty ? (
              <Badge colorScheme="orange" borderRadius="full" fontSize="9px">
                معدّل
              </Badge>
            ) : (
              <StatusBadge scheme={meta.scheme}>{meta.label}</StatusBadge>
            )}
          </HStack>
          <Text fontWeight="bold" fontSize="sm" noOfLines={1}>
            {name}
          </Text>
          <Text fontSize="10px" fontFamily="mono" color={muted}>
            {studentCode(student)}
          </Text>
        </Box>
        <StatusPicker value={status} onChange={(v) => onChange(student.id, v)} size="sm" />
      </Flex>
    </ListCard>
  );
}

export default function AttendancePage() {
  const toast = useToast();
  const { data: groupsData } = useGroups({ limit: 100, status: "active" });
  const groups = groupsData?.items || [];

  const { isOpen: isQrOpen, onOpen: onQrOpen, onClose: onQrClose } = useDisclosure();

  const [groupId, setGroupId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [manualToken, setManualToken] = useState("");
  const [scanStatus, setScanStatus] = useState("present");
  const [scanning, setScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [allowException, setAllowException] = useState(false);
  const [bulkMap, setBulkMap] = useState({});
  const [baselineMap, setBaselineMap] = useState({});
  const scannerRef = useRef(null);
  const lastScanRef = useRef("");
  const scanBusyRef = useRef(false);
  const feedbackTimerRef = useRef(null);

  const stickyBg = useColorModeValue("white", "gray.900");
  const stickyBorder = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");
  const titleColor = useColorModeValue("gray.900", "white");
  const tableHeadBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const searchBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const chipIdle = useColorModeValue("gray.100", "whiteAlpha.100");
  const sessionBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const scannerFrame = useColorModeValue("gray.900", "black");
  const rowHover = useColorModeValue("gray.50", "whiteAlpha.50");
  const dirtyRowBg = useColorModeValue("orange.50", "orange.900");
  const dirtyBannerBg = useColorModeValue("orange.50", "orange.900");

  const selectedGroup = groups.find((g) => String(g.id) === String(groupId));

  const attendanceParams = useMemo(
    () => ({ group_id: groupId || undefined, date: date || undefined }),
    [groupId, date],
  );

  const { data: todayData, isLoading: loadingToday, refetch } = useAttendance(attendanceParams);
  const { data: studentsData, isLoading: loadingStudents } = useGroupStudents(groupId);
  const groupStudents = studentsData ?? EMPTY_STUDENTS;
  const { scan, bulk } = useAttendanceMutations();

  const serverMap = useMemo(
    () => buildRosterMap(groupStudents, todayData),
    [groupStudents, todayData],
  );

  const rosterSyncKey = useMemo(
    () => `${groupId}|${date}|${JSON.stringify(serverMap)}`,
    [groupId, date, serverMap],
  );

  const lastRosterSyncRef = useRef("");

  useEffect(() => {
    if (lastRosterSyncRef.current === rosterSyncKey) return;
    lastRosterSyncRef.current = rosterSyncKey;
    setBulkMap(serverMap);
    setBaselineMap(serverMap);
  }, [rosterSyncKey, serverMap]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const showScanFeedback = (feedback) => {
    setScanFeedback(feedback);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setScanFeedback(null);
    }, feedback?.ok ? 2200 : 3200);
  };

  const draftCounts = useMemo(() => {
    const acc = { present: 0, absent: 0, late: 0, excused: 0 };
    Object.values(bulkMap).forEach((st) => {
      if (acc[st] != null) acc[st] += 1;
    });
    return acc;
  }, [bulkMap]);

  const totalStudents = groupStudents.length;
  const attendanceRate =
    totalStudents > 0 ? Math.round((draftCounts.present / totalStudents) * 100) : 0;

  const isDirty = useMemo(() => {
    const ids = new Set([...Object.keys(bulkMap), ...Object.keys(baselineMap)]);
    for (const id of ids) {
      if ((bulkMap[id] || "absent") !== (baselineMap[id] || "absent")) return true;
    }
    return false;
  }, [bulkMap, baselineMap]);

  const dirtyCount = useMemo(() => {
    let n = 0;
    const ids = new Set([...Object.keys(bulkMap), ...Object.keys(baselineMap)]);
    for (const id of ids) {
      if ((bulkMap[id] || "absent") !== (baselineMap[id] || "absent")) n += 1;
    }
    return n;
  }, [bulkMap, baselineMap]);

  const filteredStudents = useMemo(() => {
    let list = groupStudents;
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => {
        const name = String(studentName(s)).toLowerCase();
        const code = String(studentCode(s)).toLowerCase();
        const phone = String(field(s, "phone") || "").toLowerCase();
        return name.includes(q) || code.includes(q) || phone.includes(q);
      });
    }
    if (statusFilter === "dirty") {
      list = list.filter(
        (s) =>
          (bulkMap[String(s.id)] || "absent") !== (baselineMap[String(s.id)] || "absent"),
      );
    } else if (statusFilter !== "all") {
      list = list.filter((s) => (bulkMap[String(s.id)] || "absent") === statusFilter);
    }
    return list;
  }, [groupStudents, search, statusFilter, bulkMap, baselineMap]);

  const setStatus = (studentId, status) => {
    setBulkMap((m) => ({ ...m, [String(studentId)]: status }));
  };

  const markAll = (status) => {
    const next = {};
    groupStudents.forEach((s) => {
      next[String(s.id)] = status;
    });
    setBulkMap(next);
  };

  const submitScan = async (raw) => {
    if (scanBusyRef.current) return;
    if (!groupId) {
      playScanTone(false);
      vibrateScan(false);
      showScanFeedback({
        ok: false,
        title: "اختر المجموعة أولاً",
        description: "حدّد المجموعة قبل مسح البطاقة",
      });
      toast({
        id: "scan-need-group",
        title: "اختر المجموعة أولاً",
        status: "warning",
        duration: 2800,
        isClosable: true,
        position: "top",
      });
      return;
    }
    const parsed = parseQrScan(raw);
    if (!parsed?.qr_token && !parsed?.qr_payload) {
      playScanTone(false);
      vibrateScan(false);
      showScanFeedback({
        ok: false,
        title: "رمز QR غير صالح",
        description: "قرّب البطاقة وثبّتها أمام الكاميرا",
      });
      toast({
        id: "scan-invalid",
        title: "رمز QR غير صالح",
        description: "تأكد أن الكود واضح على البطاقة",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top",
      });
      return;
    }

    scanBusyRef.current = true;
    setScanBusy(true);
    try {
      const payload = {
        group_id: Number(groupId),
        attendance_date: date,
        status: scanStatus,
        allow_exception: allowException || undefined,
      };
      if (parsed.qr_token) payload.qr_token = parsed.qr_token;
      if (parsed.qr_payload) payload.qr_payload = parsed.qr_payload;

      const result = await scan.mutateAsync(payload);
      const name = studentName(result?.student) || "طالب";
      const code = studentCode(result?.student);
      const statusMeta = ATTENDANCE_LABELS[scanStatus] || ATTENDANCE_LABELS.present;
      const sid = field(result?.student, "id") ?? field(result, "student_id", "studentId");
      if (sid != null) setBulkMap((m) => ({ ...m, [String(sid)]: scanStatus }));

      playScanTone(true);
      vibrateScan(true);
      showScanFeedback({
        ok: true,
        title: name,
        description: `${statusMeta.label}${code && code !== "—" ? ` · كود ${code}` : ""}`,
      });
      toast({
        id: `scan-ok-${sid || name}`,
        title: `تم تسجيل ${statusMeta.label}`,
        description: code && code !== "—" ? `${name} · كود ${code}` : name,
        status: "success",
        duration: 2600,
        isClosable: true,
        position: "top",
        variant: "solid",
      });
      setManualToken("");
      refetch();
    } catch (err) {
      const message = apiErrorMessage(err) || "تعذر تسجيل الحضور";
      playScanTone(false);
      vibrateScan(false);
      showScanFeedback({
        ok: false,
        title: "لم يتم التسجيل",
        description: message,
      });
      toast({
        id: "scan-fail",
        title: "لم يتم تسجيل الحضور",
        description: message,
        status: "error",
        duration: 4200,
        isClosable: true,
        position: "top",
        variant: "solid",
      });
    } finally {
      scanBusyRef.current = false;
      setScanBusy(false);
    }
  };

  const startScanner = async () => {
    if (!groupId || scannerRef.current) return;
    try {
      const scanner = new Html5Qrcode("teacher-center-qr-reader");
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 12,
          qrbox: (viewW, viewH) => {
            const edge = Math.floor(Math.min(viewW, viewH) * 0.72);
            return { width: edge, height: edge };
          },
          aspectRatio: 1,
          disableFlip: false,
        },
        async (decoded) => {
          if (!decoded || decoded === lastScanRef.current || scanBusyRef.current) return;
          lastScanRef.current = decoded;
          await submitScan(decoded);
          window.setTimeout(() => {
            lastScanRef.current = "";
          }, 2200);
        },
        () => {},
      );
    } catch (err) {
      setScanning(false);
      playScanTone(false);
      showScanFeedback({
        ok: false,
        title: "تعذر فتح الكاميرا",
        description: err?.message || "اسمح بالوصول للكاميرا ثم أعد المحاولة",
      });
      toast({
        id: "scan-camera",
        title: "تعذر فتح الكاميرا",
        description: err?.message,
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top",
      });
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        /* ignore */
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const handleQrClose = () => {
    stopScanner();
    setScanFeedback(null);
    setScanBusy(false);
    scanBusyRef.current = false;
    onQrClose();
  };

  const openQrModal = () => {
    if (!groupId) {
      toast({ title: "اختر المجموعة أولاً", status: "warning", duration: 2500 });
      return;
    }
    onQrOpen();
  };

  useEffect(() => {
    if (!isQrOpen || !groupId) return undefined;
    const timer = window.setTimeout(() => {
      startScanner();
    }, 350);
    return () => {
      window.clearTimeout(timer);
      stopScanner();
    };
  }, [isQrOpen, groupId]);

  const { data: centerSettings } = useCenterSettings();
  const attendanceMode = centerSettings?.attendance_mode || "group_schedule";

  const handleBulkSave = async () => {
    if (!groupId) return;
    const records = Object.entries(bulkMap).map(([student_id, status]) => ({
      student_id: Number(student_id),
      status,
    }));
    if (!records.length) return;
    try {
      const result = await bulk.mutateAsync({
        group_id: Number(groupId),
        attendance_date: date,
        allow_exception: allowException || undefined,
        records,
      });
      const skipped = result?.skipped?.length || 0;
      toast({
        title: "تم حفظ الحضور",
        description:
          skipped > 0
            ? `حاضر ${draftCounts.present} · غائب ${draftCounts.absent} · تم تخطي ${skipped}`
            : `حاضر ${draftCounts.present} · غائب ${draftCounts.absent}`,
        status: skipped > 0 ? "warning" : "success",
        duration: 2800,
      });
      setBaselineMap({ ...bulkMap });
      refetch();
    } catch (err) {
      toast({ title: apiErrorMessage(err), status: "error", duration: 3000 });
    }
  };

  const filterChips = [
    { key: "all", label: "الكل", count: totalStudents },
    { key: "dirty", label: "غير محفوظ", count: dirtyCount },
    ...STATUS_KEYS.map((k) => ({
      key: k,
      label: ATTENDANCE_LABELS[k].label,
      count: draftCounts[k],
    })),
  ];

  return (
    <Box pb={{ base: groupId ? "108px" : 4, md: groupId && isDirty ? "96px" : 4 }}>
      <PageHeader
        title="تسجيل الحضور"
        description={`جلسة سريعة: اختر المجموعة، امسح QR أو علّم يدوياً، ثم احفظ · النظام: ${ATTENDANCE_MODE_LABELS[attendanceMode] || attendanceMode}`}
        actions={
          groupId ? (
            <PrimaryButton
              leftIcon={<FaQrcode />}
              onClick={openQrModal}
              bg={BRAND_ORANGE}
              _hover={{ bg: "#C05621" }}
              display={{ base: "none", md: "inline-flex" }}
            >
              مسح QR
            </PrimaryButton>
          ) : null
        }
      />

      {/* Session setup */}
      <Surface p={0} overflow="hidden" mb={5}>
        <Box
          px={{ base: 4, md: 5 }}
          py={3.5}
          bg={sessionBg}
          borderBottomWidth="1px"
          borderColor={stickyBorder}
        >
          <HStack spacing={2} justify="space-between" flexWrap="wrap">
            <HStack spacing={2}>
              <Flex
                w={9}
                h={9}
                borderRadius="xl"
                bg="white"
                _dark={{ bg: "gray.800" }}
                align="center"
                justify="center"
                borderWidth="1px"
                borderColor={stickyBorder}
              >
                <Icon as={FaUserCheck} color={ACCENT} boxSize={4} />
              </Flex>
              <Box>
                <Text fontWeight="black" fontSize="sm" color={titleColor}>
                  جلسة الحضور
                </Text>
                <Text fontSize="xs" color={muted}>
                  {selectedGroup
                    ? `${field(selectedGroup, "name")} · ${formatDate(date)}`
                    : "حدّد المجموعة والتاريخ للبدء"}
                </Text>
              </Box>
            </HStack>
            {selectedGroup ? (
              <HStack spacing={2}>
                <Badge colorScheme="blue" borderRadius="full" px={2.5}>
                  <HStack spacing={1}>
                    <Icon as={FaUsers} boxSize={2.5} />
                    <Text>{totalStudents} طالب</Text>
                  </HStack>
                </Badge>
                {isDirty ? (
                  <Badge colorScheme="orange" borderRadius="full" px={2.5}>
                    {dirtyCount} تعديل
                  </Badge>
                ) : null}
              </HStack>
            ) : null}
          </HStack>
        </Box>

        <Box p={{ base: 4, md: 5 }}>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
            <FormControl isRequired>
              <FormLabel fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
                المجموعة
              </FormLabel>
              <Select
                placeholder="اختر المجموعة"
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setSearch("");
                  setStatusFilter("all");
                  if (isQrOpen) handleQrClose();
                }}
                borderRadius="xl"
                size="md"
                bg={searchBg}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {field(g, "name")}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
                تاريخ الحصة
              </FormLabel>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                borderRadius="xl"
                size="md"
                bg={searchBg}
              />
            </FormControl>
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
            <Button
              leftIcon={<FaQrcode />}
              onClick={openQrModal}
              isDisabled={!groupId}
              h="52px"
              borderRadius="2xl"
              bg={BRAND_ORANGE}
              color="white"
              fontWeight="black"
              _hover={{ bg: "#C05621" }}
              _disabled={{ opacity: 0.5, cursor: "not-allowed" }}
            >
              مسح QR بالكاميرا
            </Button>
            <Button
              leftIcon={<FaCheckDouble />}
              onClick={() => markAll("present")}
              isDisabled={!groupId || !totalStudents}
              h="52px"
              borderRadius="2xl"
              variant="outline"
              borderColor={stickyBorder}
              fontWeight="bold"
            >
              تعليم الكل حاضر
            </Button>
          </SimpleGrid>
        </Box>
      </Surface>

      {groupId ? (
        <Box mb={5}>
          <Flex justify="space-between" align="center" mb={3} gap={2}>
            <Text fontWeight="black" fontSize="sm" color={titleColor}>
              ملخص الجلسة
            </Text>
            <HStack spacing={2}>
              <Text fontSize="xs" color={muted}>
                نسبة الحضور
              </Text>
              <Badge
                colorScheme={attendanceRate >= 70 ? "green" : attendanceRate >= 40 ? "orange" : "red"}
                borderRadius="full"
                px={2.5}
              >
                {attendanceRate}%
              </Badge>
            </HStack>
          </Flex>
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
            <SummaryStat
              label="حاضر"
              value={draftCounts.present}
              scheme="green"
              icon={FaUserCheck}
              total={totalStudents}
            />
            <SummaryStat
              label="غائب"
              value={draftCounts.absent}
              scheme="red"
              icon={FaTimes}
              total={totalStudents}
            />
            <SummaryStat
              label="متأخر"
              value={draftCounts.late}
              scheme="orange"
              icon={FaClock}
              total={totalStudents}
            />
            <SummaryStat
              label="بعذر"
              value={draftCounts.excused}
              scheme="purple"
              icon={FaUserInjured}
              total={totalStudents}
            />
          </SimpleGrid>
        </Box>
      ) : null}

      <Surface>
        {!groupId ? (
          <EmptyState
            icon={FaLayerGroup}
            title="ابدأ باختيار مجموعة"
            description="اختر المجموعة وتاريخ الحصة من الأعلى، ثم سجّل الحضور يدوياً أو بمسح QR"
          />
        ) : loadingStudents ? (
          <LoadingBlock label="جاري تحميل قائمة الطلاب..." />
        ) : groupStudents.length === 0 ? (
          <EmptyState
            icon={FaUsers}
            title="لا يوجد طلاب في هذه المجموعة"
            description="أضف طلاباً للمجموعة أولاً ثم عد لتسجيل الحضور"
          />
        ) : (
          <VStack align="stretch" spacing={4}>
            <Flex
              direction={{ base: "column", lg: "row" }}
              gap={3}
              align={{ base: "stretch", lg: "center" }}
              justify="space-between"
            >
              <Box>
                <Text fontWeight="black" color={titleColor}>
                  قائمة الطلاب
                </Text>
                <Text fontSize="xs" color={muted} mt={0.5}>
                  ح = حاضر · غ = غائب · ت = متأخر · ع = بعذر
                </Text>
              </Box>
              <HStack spacing={2} flexWrap="wrap">
                <Button
                  size="sm"
                  leftIcon={<FaCheckDouble />}
                  colorScheme="green"
                  variant="outline"
                  borderRadius="xl"
                  onClick={() => markAll("present")}
                >
                  الكل حاضر
                </Button>
                <Button
                  size="sm"
                  leftIcon={<FaTimes />}
                  colorScheme="red"
                  variant="outline"
                  borderRadius="xl"
                  onClick={() => markAll("absent")}
                >
                  الكل غائب
                </Button>
              </HStack>
            </Flex>

            <InputGroup maxW={{ lg: "360px" }}>
              <InputLeftElement pointerEvents="none">
                <FiSearch color="gray" />
              </InputLeftElement>
              <Input
                placeholder="بحث بالاسم أو الكود..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                borderRadius="xl"
                bg={searchBg}
                size="md"
              />
            </InputGroup>

            <Wrap spacing={2}>
              {filterChips.map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <WrapItem key={chip.key}>
                    <Button
                      size="sm"
                      borderRadius="full"
                      px={3.5}
                      h="32px"
                      fontWeight="semibold"
                      bg={active ? ACCENT : chipIdle}
                      color={active ? "white" : muted}
                      onClick={() => setStatusFilter(chip.key)}
                      _hover={{ opacity: 0.92 }}
                    >
                      {chip.label}
                      <Badge
                        ml={2}
                        borderRadius="full"
                        bg={active ? "whiteAlpha.300" : "blackAlpha.100"}
                        color={active ? "white" : "gray.600"}
                        fontSize="10px"
                      >
                        {chip.count}
                      </Badge>
                    </Button>
                  </WrapItem>
                );
              })}
            </Wrap>

            {isDirty ? (
              <Flex
                align="center"
                gap={2}
                px={3.5}
                py={2.5}
                borderRadius="xl"
                bg={dirtyBannerBg}
                borderWidth="1px"
                borderColor="orange.200"
              >
                <Icon as={FaSave} color="orange.500" boxSize={3.5} />
                <Text fontSize="sm" color="orange.700" fontWeight="semibold">
                  لديك {dirtyCount} تعديل غير محفوظ — احفظ من الشريط السفلي
                </Text>
              </Flex>
            ) : null}

            {filteredStudents.length === 0 ? (
              <EmptyState title="لا نتائج" description="جرّب بحثاً أو فلتراً مختلفاً" />
            ) : (
              <>
                <MobileOnly>
                  <VStack spacing={2.5} align="stretch">
                    {filteredStudents.map((s, i) => {
                      const st = bulkMap[String(s.id)] || "absent";
                      const dirty =
                        (bulkMap[String(s.id)] || "absent") !==
                        (baselineMap[String(s.id)] || "absent");
                      return (
                        <StudentRow
                          key={s.id}
                          student={s}
                          index={i}
                          status={st}
                          isDirty={dirty}
                          onChange={setStatus}
                        />
                      );
                    })}
                  </VStack>
                </MobileOnly>

                <DesktopOnly>
                  <TableContainer
                    borderRadius="2xl"
                    borderWidth="1px"
                    borderColor={stickyBorder}
                    overflow="hidden"
                  >
                    <Table size="md">
                      <Thead bg={tableHeadBg}>
                        <Tr>
                          <Th w="56px">#</Th>
                          <Th>الطالب</Th>
                          <Th w="110px">الحالة</Th>
                          <Th w="220px" textAlign="center">
                            تسجيل سريع
                          </Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredStudents.map((s, i) => {
                          const st = bulkMap[String(s.id)] || "absent";
                          const meta = ATTENDANCE_LABELS[st] || ATTENDANCE_LABELS.absent;
                          const dirty =
                            (bulkMap[String(s.id)] || "absent") !==
                            (baselineMap[String(s.id)] || "absent");
                          const name = studentName(s);
                          return (
                            <Tr
                              key={s.id}
                              bg={dirty ? dirtyRowBg : undefined}
                              _hover={{ bg: dirty ? dirtyRowBg : rowHover }}
                            >
                              <Td color={muted} fontWeight="bold" fontSize="sm">
                                {i + 1}
                              </Td>
                              <Td>
                                <HStack spacing={3}>
                                  <Circle
                                    size="36px"
                                    bg={`${meta.scheme}.100`}
                                    color={`${meta.scheme}.700`}
                                    fontWeight="black"
                                    fontSize="xs"
                                  >
                                    {initials(name)}
                                  </Circle>
                                  <Box>
                                    <Text fontWeight="bold">{name}</Text>
                                    <Text fontSize="xs" fontFamily="mono" color={muted}>
                                      {studentCode(s)}
                                    </Text>
                                  </Box>
                                </HStack>
                              </Td>
                              <Td>
                                {dirty ? (
                                  <Badge colorScheme="orange" borderRadius="full" fontSize="10px">
                                    معدّل
                                  </Badge>
                                ) : (
                                  <StatusBadge scheme={meta.scheme}>{meta.label}</StatusBadge>
                                )}
                              </Td>
                              <Td>
                                <Flex justify="center">
                                  <StatusPicker
                                    value={st}
                                    onChange={(v) => setStatus(s.id, v)}
                                  />
                                </Flex>
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </DesktopOnly>
              </>
            )}
          </VStack>
        )}
      </Surface>

      {/* QR Modal */}
      <Modal
        isOpen={isQrOpen}
        onClose={handleQrClose}
        size={{ base: "full", md: "lg" }}
        isCentered
        closeOnOverlayClick
      >
        <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(8px)" />
        <ModalContent dir="rtl" borderRadius={{ base: "none", md: "3xl" }} m={0} overflow="hidden">
          <Box h="4px" bgGradient={`linear(to-l, ${ACCENT}, ${BRAND_ORANGE})`} />
          <ModalHeader pb={2} pt={5}>
            <HStack spacing={3}>
              <Flex
                w={10}
                h={10}
                borderRadius="xl"
                bg="orange.50"
                align="center"
                justify="center"
              >
                <Icon as={FaQrcode} color={BRAND_ORANGE} boxSize={5} />
              </Flex>
              <Box>
                <Text fontWeight="black">مسح بطاقة الطالب</Text>
                <Text fontSize="xs" color={muted} fontWeight="normal">
                  {selectedGroup ? field(selectedGroup, "name") : ""} · {formatDate(date)}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton top={4} />
          <ModalBody pb={6}>
            <VStack align="stretch" spacing={4}>
              <FormControl>
                <FormLabel fontSize="xs" fontWeight="bold" color={muted}>
                  الحالة عند المسح
                </FormLabel>
                <SimpleGrid columns={4} spacing={2}>
                  {STATUS_KEYS.map((key) => {
                    const meta = ATTENDANCE_LABELS[key];
                    const active = scanStatus === key;
                    return (
                      <Button
                        key={key}
                        size="sm"
                        borderRadius="xl"
                        h="40px"
                        fontWeight="bold"
                        variant={active ? "solid" : "outline"}
                        colorScheme={meta.scheme}
                        onClick={() => setScanStatus(key)}
                      >
                        {meta.label}
                      </Button>
                    );
                  })}
                </SimpleGrid>
              </FormControl>

              <Box
                position="relative"
                borderRadius="2xl"
                overflow="hidden"
                bg={scannerFrame}
                borderWidth="2px"
                borderColor={
                  scanFeedback
                    ? scanFeedback.ok
                      ? "green.400"
                      : "red.400"
                    : scanning
                      ? "green.400"
                      : "transparent"
                }
                transition="border-color 0.2s ease"
              >
                <Box id="teacher-center-qr-reader" minH="300px" w="full" />

                {scanFeedback ? (
                  <Flex
                    position="absolute"
                    inset={0}
                    align="center"
                    justify="center"
                    bg="blackAlpha.700"
                    backdropFilter="blur(2px)"
                    px={4}
                    zIndex={5}
                    pointerEvents="none"
                  >
                    <Box
                      w="100%"
                      maxW="340px"
                      bg={scanFeedback.ok ? "green.500" : "red.500"}
                      color="white"
                      borderRadius="2xl"
                      px={5}
                      py={4}
                      boxShadow="xl"
                      textAlign="center"
                    >
                      <Icon
                        as={scanFeedback.ok ? FaCheckCircle : FaTimesCircle}
                        boxSize={10}
                        mb={2}
                      />
                      <Text fontWeight="black" fontSize="lg" lineHeight="1.3">
                        {scanFeedback.title}
                      </Text>
                      {scanFeedback.description ? (
                        <Text fontSize="sm" opacity={0.95} mt={1}>
                          {scanFeedback.description}
                        </Text>
                      ) : null}
                    </Box>
                  </Flex>
                ) : null}

                <Flex
                  position="absolute"
                  bottom={3}
                  left={0}
                  right={0}
                  justify="center"
                  pointerEvents="none"
                  zIndex={2}
                >
                  <Badge
                    borderRadius="full"
                    px={3}
                    py={1}
                    bg="blackAlpha.700"
                    color="white"
                    fontSize="xs"
                  >
                    {scanBusy
                      ? "جاري التسجيل..."
                      : scanning
                        ? "الكاميرا تعمل — قرّب البطاقة وثبّتها"
                        : "جاري تشغيل الكاميرا..."}
                  </Badge>
                </Flex>
              </Box>

              <Box pt={1} borderTopWidth="1px" borderColor={stickyBorder}>
                <FormLabel fontSize="sm" fontWeight="bold" mt={3}>
                  أو الصق رمز QR يدوياً
                </FormLabel>
                <Textarea
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  borderRadius="xl"
                  rows={2}
                  placeholder="qr_token أو JSON من البطاقة"
                  mb={3}
                  bg={searchBg}
                />
                <PrimaryButton
                  onClick={() => submitScan(manualToken)}
                  isLoading={scan.isPending}
                  isDisabled={!manualToken.trim()}
                  w="full"
                  h="46px"
                  bg="teal.500"
                  _hover={{ bg: "teal.600" }}
                >
                  تسجيل الرمز يدوياً
                </PrimaryButton>
              </Box>
            </VStack>
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Sticky save bar */}
      {groupId && groupStudents.length > 0 ? (
        <Box
          position="fixed"
          bottom={0}
          left={0}
          right={0}
          zIndex={25}
          bg={stickyBg}
          borderTopWidth="1px"
          borderColor={stickyBorder}
          boxShadow="0 -10px 30px rgba(15,23,42,0.1)"
          px={4}
          py={3.5}
        >
          <Flex
            maxW="7xl"
            mx="auto"
            gap={3}
            align="center"
            justify="space-between"
            direction={{ base: "column", sm: "row" }}
          >
            <HStack spacing={2} fontSize="sm" flexWrap="wrap" justify={{ base: "center", sm: "flex-start" }}>
              <Badge colorScheme="green" borderRadius="full" px={2.5} py={1}>
                {draftCounts.present} حاضر
              </Badge>
              <Badge colorScheme="red" borderRadius="full" px={2.5} py={1}>
                {draftCounts.absent} غائب
              </Badge>
              <Badge colorScheme="orange" borderRadius="full" px={2.5} py={1}>
                {draftCounts.late} متأخر
              </Badge>
              {attendanceMode === "group_schedule" ? (
                <Checkbox
                  size="sm"
                  isChecked={allowException}
                  onChange={(e) => setAllowException(e.target.checked)}
                >
                  استثناء خارج الموعد
                </Checkbox>
              ) : null}
              {loadingToday ? null : (
                <HStack spacing={1} color={muted} fontSize="xs" px={1}>
                  <Icon as={FaCalendarAlt} boxSize={3} />
                  <Text>{formatDate(date)}</Text>
                </HStack>
              )}
            </HStack>
            <HStack spacing={2} w={{ base: "full", sm: "auto" }}>
              <Button
                leftIcon={<FaQrcode />}
                onClick={openQrModal}
                borderRadius="xl"
                variant="outline"
                display={{ base: "inline-flex", md: "none" }}
                flex={1}
              >
                QR
              </Button>
              <PrimaryButton
                leftIcon={<FaSave />}
                onClick={handleBulkSave}
                isLoading={bulk.isPending}
                isDisabled={!isDirty}
                flex={{ base: 2, sm: "unset" }}
                w={{ base: "auto", sm: "auto" }}
                h="48px"
                px={8}
                borderRadius="xl"
              >
                {isDirty ? `حفظ (${dirtyCount})` : "محفوظ"}
              </PrimaryButton>
            </HStack>
          </Flex>
        </Box>
      ) : null}
    </Box>
  );
}
