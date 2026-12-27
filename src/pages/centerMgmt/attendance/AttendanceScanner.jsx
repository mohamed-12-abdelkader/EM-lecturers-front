import { useCallback, useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  Modal,
  ModalContent,
  ModalOverlay,
  Spinner,
  Switch,
  Text,
  useColorModeValue,
  VStack,
} from "@chakra-ui/react";
import {
  FaBolt,
  FaCamera,
  FaCheckCircle,
  FaExclamationTriangle,
  FaRedo,
  FaSyncAlt,
  FaTimes,
  FaWifi,
} from "react-icons/fa";
import { ATTENDANCE_LABELS } from "../centerMgmtUtils";
import { useQrCamera } from "./useQrCamera";
import { createSeenTracker } from "./scanLogic";

const STRIP = {
  idle: { bg: "gray.700", icon: FaCamera },
  pending: { bg: "blue.600", icon: null },
  ok: { bg: "green.600", icon: FaCheckCircle },
  already: { bg: "orange.500", icon: FaCheckCircle },
  error: { bg: "red.600", icon: FaExclamationTriangle },
};

const FRAME_COLOR = {
  ok: "#48BB78",
  already: "#F6AD55",
  error: "#FC8181",
  pending: "#63B3ED",
};

const ENTRY_META = {
  saving: { label: "جارٍ الحفظ", color: "gray.400" },
  waiting: { label: "في انتظار الإنترنت", color: "orange.400" },
  saved: { label: "تم", color: "green.400" },
  already: { label: "مسجّل بالفعل", color: "orange.300" },
  failed: { label: "لم يُسجَّل", color: "red.400" },
};

const timeLabel = (at) =>
  new Date(at).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });

/** زوايا مربع التوجيه، ولونها يومض بنتيجة آخر كارت. */
function GuideFrame({ color }) {
  const corner = { position: "absolute", w: "34px", h: "34px", borderColor: color };
  return (
    <Box
      position="absolute"
      top="50%"
      left="50%"
      transform="translate(-50%, -50%)"
      h="72%"
      sx={{ aspectRatio: "1", maxWidth: "80%" }}
      pointerEvents="none"
      transition="opacity .15s"
      aria-hidden
    >
      <Box {...corner} top={0} left={0} borderTopWidth="4px" borderLeftWidth="4px" borderTopLeftRadius="14px" />
      <Box {...corner} top={0} right={0} borderTopWidth="4px" borderRightWidth="4px" borderTopRightRadius="14px" />
      <Box {...corner} bottom={0} left={0} borderBottomWidth="4px" borderLeftWidth="4px" borderBottomLeftRadius="14px" />
      <Box {...corner} bottom={0} right={0} borderBottomWidth="4px" borderRightWidth="4px" borderBottomRightRadius="14px" />
    </Box>
  );
}

function CameraView({ active, onCodes, resultKind }) {
  const camera = useQrCamera({ active, onCodes });
  const overlayButton = {
    size: "md",
    isRound: true,
    bg: "blackAlpha.600",
    color: "white",
    _hover: { bg: "blackAlpha.700" },
    _active: { bg: "blackAlpha.800" },
  };

  return (
    <Box position="relative" bg="black" h={{ base: "40dvh", md: "340px" }} flexShrink={0} overflow="hidden">
      <Box
        as="video"
        ref={camera.videoRef}
        muted
        playsInline
        autoPlay
        w="full"
        h="full"
        objectFit="cover"
        data-camera-state={camera.state}
      />
      {camera.state === "running" ? (
        <GuideFrame color={FRAME_COLOR[resultKind] || "rgba(255,255,255,.85)"} />
      ) : null}

      {camera.state === "starting" ? (
        <VStack position="absolute" inset={0} justify="center" color="white" spacing={3}>
          <Spinner thickness="3px" />
          <Text fontSize="sm">جارٍ تشغيل الكاميرا</Text>
        </VStack>
      ) : null}

      {camera.state === "error" ? (
        <VStack position="absolute" inset={0} justify="center" color="white" spacing={4} px={6} textAlign="center">
          <Text fontSize="sm" lineHeight="1.8" maxW="320px">
            {camera.error}
          </Text>
          <Button size="sm" leftIcon={<FaRedo />} onClick={camera.restart} colorScheme="blue">
            إعادة المحاولة
          </Button>
        </VStack>
      ) : null}

      <HStack position="absolute" bottom={3} insetInlineStart={3} spacing={2}>
        {camera.torch.supported ? (
          <IconButton
            {...overlayButton}
            aria-label={camera.torch.on ? "إطفاء الفلاش" : "تشغيل الفلاش"}
            aria-pressed={camera.torch.on}
            icon={<FaBolt />}
            color={camera.torch.on ? "yellow.300" : "white"}
            onClick={camera.toggleTorch}
          />
        ) : null}
        {camera.canSwitch ? (
          <IconButton
            {...overlayButton}
            aria-label="تبديل الكاميرا"
            icon={<FaSyncAlt />}
            onClick={camera.switchCamera}
          />
        ) : null}
      </HStack>
    </Box>
  );
}

function ResultStrip({ result }) {
  const kind = result?.kind || "idle";
  const meta = STRIP[kind];
  return (
    <Flex
      key={result?.at || "idle"}
      align="center"
      gap={3}
      px={4}
      h="76px"
      flexShrink={0}
      bg={meta.bg}
      color="white"
      role="status"
      aria-live="polite"
      data-scan-result={kind}
      sx={{
        "@keyframes scanPop": { from: { filter: "brightness(1.5)" }, to: { filter: "none" } },
        animation: result ? "scanPop .35s ease-out" : undefined,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }}
    >
      {meta.icon ? <Icon as={meta.icon} boxSize={7} flexShrink={0} /> : <Spinner flexShrink={0} label="" />}
      <Box minW={0}>
        <Text fontWeight="black" fontSize="lg" lineHeight="1.35" noOfLines={1}>
          {result?.title || "وجّه الكاميرا لكارت الطالب"}
        </Text>
        <Text fontSize="sm" opacity={0.95} noOfLines={2} lineHeight="1.35">
          {result?.detail || "التسجيل تلقائي، والكاميرا شغالة على طول"}
        </Text>
      </Box>
    </Flex>
  );
}

function RecentRow({ entry, onRetry }) {
  const meta = ENTRY_META[entry.state];
  return (
    <Flex align="center" gap={3} px={4} py={2.5} borderBottomWidth="1px">
      <Box w="8px" h="8px" borderRadius="full" bg={meta.color} flexShrink={0} />
      <Box minW={0} flex={1}>
        <Text fontWeight="bold" fontSize="sm" noOfLines={1}>
          {entry.name || "كارت غير معروف"}
        </Text>
        <Text fontSize="xs" color="gray.500" noOfLines={2}>
          {entry.state === "failed"
            ? entry.message
            : [
                entry.code,
                entry.guest ? "من مجموعة أخرى" : null,
                entry.state === "saved" ? ATTENDANCE_LABELS[entry.status]?.label : meta.label,
              ]
                .filter(Boolean)
                .join(" · ")}
        </Text>
      </Box>
      {entry.state === "failed" && entry.canRetry ? (
        <Button size="sm" variant="outline" colorScheme="red" onClick={() => onRetry(entry)}>
          إعادة
        </Button>
      ) : entry.state === "waiting" ? (
        <Icon as={FaWifi} color="orange.400" aria-label={meta.label} />
      ) : (
        <Text fontSize="xs" color="gray.500" flexShrink={0}>
          {timeLabel(entry.at)}
        </Text>
      )}
    </Flex>
  );
}

/**
 * نافذة المسح المستمر. لا شيء هنا ينتظر السيرفر: النتيجة تظهر في الشريط تحت الكاميرا
 * والكاميرا تكمّل للكارت التالي مباشرة.
 */
export default function AttendanceScanner({
  isOpen,
  onClose,
  title,
  subtitle,
  attendedCount,
  totalCount,
  guestCount = 0,
  numericCodes = true,
  scanStatus,
  onScanStatusChange,
  exception,
  result,
  entries,
  onCode,
  onManual,
  onRetry,
}) {
  const [manual, setManual] = useState("");
  const seenRef = useRef(createSeenTracker());
  const inputRef = useRef(null);
  const panelBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.700");
  const softBg = useColorModeValue("gray.100", "whiteAlpha.200");

  useEffect(() => {
    if (isOpen) {
      seenRef.current.reset();
      setManual("");
    }
  }, [isOpen]);

  const handleCodes = useCallback(
    (codes) => {
      codes.forEach((code) => {
        if (seenRef.current.isNew(code)) onCode(code);
      });
    },
    [onCode],
  );

  const submitManual = (event) => {
    event.preventDefault();
    const text = manual.trim();
    if (!text) return;
    onManual(text);
    setManual("");
    inputRef.current?.focus();
  };

  // قارئ الباركود الـ USB بيكتب في الحقل، فالتركيز عليه مفيد على الكمبيوتر فقط (الموبايل يفتح الكيبورد)
  const focusInput =
    typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size={{ base: "full", md: "lg" }}
      isCentered
      initialFocusRef={focusInput ? inputRef : undefined}
      closeOnOverlayClick={false}
      scrollBehavior="inside"
    >
      <ModalOverlay bg="blackAlpha.700" />
      <ModalContent
        dir="rtl"
        bg={panelBg}
        m={0}
        h={{ base: "100dvh", md: "min(760px, 94vh)" }}
        maxH={{ base: "100dvh", md: "94vh" }}
        borderRadius={{ base: 0, md: "2xl" }}
        overflow="hidden"
        display="flex"
        flexDirection="column"
      >
        <Flex align="center" gap={3} px={4} py={2.5} flexShrink={0}>
          <Box minW={0} flex={1}>
            <Text as="h2" fontWeight="black" noOfLines={1}>
              {title}
            </Text>
            <Text fontSize="xs" color="gray.500">
              {subtitle}
            </Text>
          </Box>
          <Box textAlign="center" flexShrink={0}>
            <Text fontWeight="black" fontSize="xl" lineHeight="1" data-testid="scan-counter">
              {attendedCount}
              <Text as="span" fontSize="sm" color="gray.500" fontWeight="bold">
                {" "}
                / {totalCount}
              </Text>
            </Text>
            <Text fontSize="xs" color="gray.500">
              حضروا{guestCount ? ` +${guestCount} ضيف` : ""}
            </Text>
          </Box>
          <IconButton aria-label="إغلاق" icon={<FaTimes />} variant="ghost" onClick={onClose} />
        </Flex>

        {isOpen ? <CameraView active onCodes={handleCodes} resultKind={result?.kind} /> : null}
        <ResultStrip result={result} />

        <Box px={4} py={3} borderBottomWidth="1px" borderColor={border} flexShrink={0}>
          <HStack spacing={3}>
            <HStack role="group" aria-label="حالة التسجيل" spacing={0} bg={softBg} borderRadius="xl" p="3px" flexShrink={0}>
              {["present", "late"].map((key) => {
                const active = scanStatus === key;
                return (
                  <Button
                    key={key}
                    size="sm"
                    h="38px"
                    px={4}
                    borderRadius="lg"
                    variant="ghost"
                    aria-pressed={active}
                    bg={active ? `${ATTENDANCE_LABELS[key].scheme}.500` : "transparent"}
                    color={active ? "white" : undefined}
                    _hover={active ? {} : undefined}
                    onClick={() => onScanStatusChange(key)}
                  >
                    {ATTENDANCE_LABELS[key].label}
                  </Button>
                );
              })}
            </HStack>
            <Box as="form" onSubmit={submitManual} flex={1} minW={0}>
              <HStack spacing={2}>
                <Input
                  ref={inputRef}
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  placeholder="كود الطالب"
                  aria-label="كود الطالب"
                  h="44px"
                  borderRadius="xl"
                  autoComplete="off"
                  enterKeyHint="done"
                  inputMode={numericCodes ? "numeric" : "text"}
                />
                <Button type="submit" h="44px" colorScheme="blue" borderRadius="xl" isDisabled={!manual.trim()}>
                  تسجيل
                </Button>
              </HStack>
            </Box>
          </HStack>
          {exception ? (
            <Flex as="label" align="center" gap={3} mt={3} cursor="pointer">
              <Switch isChecked={exception.checked} onChange={(e) => exception.onChange(e.target.checked)} />
              <Text fontSize="sm">{exception.label}</Text>
            </Flex>
          ) : null}
        </Box>

        <Box flex={1} minH={0} overflowY="auto" pb="env(safe-area-inset-bottom)">
          {entries.length ? (
            entries.map((entry) => <RecentRow key={entry.key} entry={entry} onRetry={onRetry} />)
          ) : (
            <Text px={4} py={6} fontSize="sm" color="gray.500" textAlign="center">
              آخر الكروت الممسوحة هتظهر هنا
            </Text>
          )}
        </Box>
      </ModalContent>
    </Modal>
  );
}
