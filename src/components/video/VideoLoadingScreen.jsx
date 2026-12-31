import { useEffect, useState } from "react";
import { Box, Button, Flex, Icon, Spinner, Text, VStack } from "@chakra-ui/react";
import { FaArrowRight, FaExclamationTriangle, FaRedoAlt, FaWifi } from "react-icons/fa";
import { isBrowserOnline } from "../../utils/network";
import { isSlowConnection } from "../../utils/videoPreload";

const SLOW_AFTER_MS = 6000;
const SLOW_AFTER_WEAK_MS = 3000;
const STUCK_AFTER_MS = 20000;

const secondaryBtn = {
  variant: "outline",
  color: "white",
  borderColor: "whiteAlpha.400",
  _hover: { bg: "whiteAlpha.200" },
  borderRadius: "xl",
};

/**
 * شاشة تحميل تغطي صفحة المشغل بالكامل حتى يجهز الفيديو داخل الإطار.
 * stage: "fetch" جلب البيانات | "player" تجهيز المشغل
 */
export default function VideoLoadingScreen({ stage, failed, onRetry, onReveal, onBack, backLabel }) {
  const [phase, setPhase] = useState("normal");
  const [online, setOnline] = useState(isBrowserOnline);

  useEffect(() => {
    const slow = window.setTimeout(() => setPhase("slow"), isSlowConnection() ? SLOW_AFTER_WEAK_MS : SLOW_AFTER_MS);
    const stuck = window.setTimeout(() => setPhase("stuck"), STUCK_AFTER_MS);
    const update = () => setOnline(isBrowserOnline());
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.clearTimeout(slow);
      window.clearTimeout(stuck);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // عودة الاتصال بعد فشل التحميل → إعادة المحاولة تلقائياً
  useEffect(() => {
    if (!failed) return undefined;
    window.addEventListener("online", onRetry);
    return () => window.removeEventListener("online", onRetry);
  }, [failed, onRetry]);

  let title = stage === "fetch" ? "جاري تحميل الفيديو..." : "جاري تجهيز الفيديو...";
  let hint = "لحظات ويظهر الفيديو.";
  if (!online) {
    title = "لا يوجد اتصال بالإنترنت";
    hint = "سنكمل تحميل الفيديو تلقائياً عند عودة الاتصال.";
  } else if (failed) {
    title = "تعذر تحميل الفيديو";
    hint = "قد يكون الاتصال بالإنترنت ضعيفاً أو متقطعاً. تأكد من اتصالك ثم أعد المحاولة.";
  } else if (phase === "stuck") {
    title = "التحميل يستغرق وقتاً أطول من المعتاد";
    hint = "يبدو أن الاتصال بالإنترنت ضعيف. يمكنك الانتظار قليلاً أو إعادة المحاولة.";
  } else if (phase === "slow") {
    hint = "يبدو أن الاتصال بالإنترنت بطيء، انتظر قليلاً وسيظهر الفيديو.";
  }

  const showActions = failed || phase === "stuck";

  return (
    <Flex
      position="fixed"
      inset={0}
      zIndex={20}
      align="center"
      justify="center"
      px={6}
      dir="rtl"
      textAlign="center"
      bg="#020617"
      backgroundImage="radial-gradient(120% 80% at 50% 0%, #1e293b 0%, #0f172a 42%, #020617 100%)"
      role={failed ? "alert" : "status"}
      aria-live="polite"
      data-video-loader={failed ? "failed" : phase}
    >
      <VStack spacing={5} maxW="sm">
        {failed && online ? (
          <Flex w={16} h={16} align="center" justify="center" borderRadius="full" bg="whiteAlpha.100">
            <Icon as={FaExclamationTriangle} boxSize={7} color="orange.300" />
          </Flex>
        ) : !online ? (
          <Flex w={16} h={16} align="center" justify="center" borderRadius="full" bg="whiteAlpha.100">
            <Icon as={FaWifi} boxSize={7} color="orange.300" />
          </Flex>
        ) : (
          <Spinner w={14} h={14} color="blue.400" thickness="4px" speed="0.8s" emptyColor="whiteAlpha.200" />
        )}
        <Box>
          <Text color="white" fontWeight="bold" fontSize="lg">
            {title}
          </Text>
          <Text color="whiteAlpha.700" fontSize="sm" mt={2} lineHeight="1.8">
            {hint}
          </Text>
        </Box>
        {showActions ? (
          <Flex gap={3} wrap="wrap" justify="center">
            <Button colorScheme="blue" borderRadius="xl" leftIcon={<FaRedoAlt />} onClick={onRetry}>
              إعادة المحاولة
            </Button>
            {onReveal && !failed ? (
              <Button {...secondaryBtn} onClick={onReveal}>
                عرض المشغل الآن
              </Button>
            ) : null}
            <Button {...secondaryBtn} leftIcon={<FaArrowRight />} onClick={onBack}>
              {backLabel}
            </Button>
          </Flex>
        ) : null}
      </VStack>
    </Flex>
  );
}
