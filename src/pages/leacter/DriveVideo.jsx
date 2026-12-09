import { useState, useEffect, useCallback } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  Spinner,
  VStack,
  HStack,
  Icon,
  useColorModeValue,
  Container,
  Button,
  Badge,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Center,
} from "@chakra-ui/react";
import { useParams, useNavigate } from "react-router-dom";
import { FaExclamationTriangle, FaArrowRight, FaPlay } from "react-icons/fa";
import { motion } from "framer-motion";

import ScrollToTop from "../../components/scollToTop/ScrollToTop";
import {
  fetchSecurePlayback,
  sendPlaybackHeartbeat,
} from "../../api/videoSecurityApi";
import {
  getGoogleDrivePreviewUrl,
  getGoogleDriveThumbnailUrl,
  isGoogleDriveUrl,
} from "../../utils/googleDriveEmbed";
import useCriticalActivity from "../../Hooks/activity/useCriticalActivity";
import { ACTIVITY_TYPES } from "../../utils/applicationActivityManager";

const MotionBox = motion(Box);
const HEARTBEAT_MS = 30000;

function isPlaybackContextAllowed() {
  if (typeof window === "undefined") return true;
  if (window.location.protocol === "https:") return true;
  if (import.meta.env.DEV) return true;
  const host = window.location.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
  if (host.endsWith(".localhost")) return true;
  return false;
}

/** مشغّل Drive داخل الصفحة — فريم معاينة رسمي بدون مغادرة الموقع */
function DriveInPagePlayer({ driveUrl, title }) {
  const previewUrl = getGoogleDrivePreviewUrl(driveUrl);
  const autoplayUrl = getGoogleDrivePreviewUrl(driveUrl, { autoplay: true });
  const thumbUrl = getGoogleDriveThumbnailUrl(driveUrl);
  const [started, setStarted] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const start = useCallback(() => {
    setStarted(true);
    setIframeKey((k) => k + 1);
  }, []);

  if (!previewUrl) {
    return (
      <Center minH="280px" p={8}>
        <Text color="white">رابط فيديو Google Drive غير صالح</Text>
      </Center>
    );
  }

  return (
    <VStack spacing={4} align="stretch" w="full">
      <HStack justify="space-between" px={{ base: 3, md: 1 }} flexWrap="wrap" gap={2}>
        <HStack spacing={2}>
          <Badge colorScheme="green" borderRadius="md" px={2} py={1}>
            Google Drive
          </Badge>
          {title ? (
            <Text color="whiteAlpha.900" fontWeight="bold" fontSize="sm" noOfLines={1}>
              {title}
            </Text>
          ) : null}
        </HStack>
        <Button size="sm" colorScheme="green" leftIcon={<FaPlay />} onClick={start}>
          {started ? "إعادة التشغيل" : "تشغيل"}
        </Button>
      </HStack>

      <Box
        position="relative"
        w="full"
        pt={{ base: "62%", md: "56.25%" }}
        bg="black"
        borderRadius={{ base: "none", md: "2xl" }}
        overflow="hidden"
        borderWidth="1px"
        borderColor="whiteAlpha.200"
      >
        {!started ? (
          <Center
            position="absolute"
            inset={0}
            bgImage={thumbUrl ? `url(${thumbUrl})` : undefined}
            bgSize="cover"
            bgPos="center"
            cursor="pointer"
            onClick={start}
            role="button"
            aria-label="تشغيل فيديو Drive داخل الموقع"
            _before={{
              content: '""',
              position: "absolute",
              inset: 0,
              bg: "blackAlpha.60",
            }}
          >
            <VStack spacing={3} position="relative" zIndex={1}>
              <Center w="80px" h="80px" borderRadius="full" bg="green.500" boxShadow="xl">
                <Icon as={FaPlay} color="white" boxSize={8} ml={1} />
              </Center>
              <Text color="white" fontWeight="extrabold" fontSize="lg">
                اضغط للتشغيل داخل الموقع
              </Text>
            </VStack>
          </Center>
        ) : (
          <iframe
            key={iframeKey}
            src={autoplayUrl || previewUrl}
            title={title || "مشغل Google Drive"}
            className="secure-video-iframe"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
            allowFullScreen
            style={{
              border: 0,
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "auto",
            }}
          />
        )}
      </Box>

      <Text fontSize="xs" color="whiteAlpha.700" textAlign="center" px={3}>
        هذه صفحة مخصصة لفيديوهات Google Drive. إن لم يبدأ التشغيل تلقائياً، استخدم زر التشغيل داخل الإطار.
      </Text>
    </VStack>
  );
}

const DriveVideo = () => {
  const { videoId, token: urlToken } = useParams();
  const navigate = useNavigate();
  useCriticalActivity(ACTIVITY_TYPES.LECTURE, {
    enabled: Boolean(videoId),
    id: videoId ? `drive-video:${videoId}` : "drive-video",
  });

  const [playback, setPlayback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mainBg = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const shadow = useColorModeValue("xl", "dark-lg");

  const getToken = useCallback(() => {
    if (urlToken) return decodeURIComponent(urlToken);
    return localStorage.getItem("token") || "";
  }, [urlToken]);

  const authToken = getToken();

  useEffect(() => {
    if (!isPlaybackContextAllowed()) {
      setError("يجب فتح الفيديو عبر HTTPS لأسباب أمنية.");
      setLoading(false);
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        if (!authToken) {
          setError("لم يتم العثور على رمز الوصول. يرجى تسجيل الدخول.");
          return;
        }
        const data = await fetchSecurePlayback(videoId, authToken);

        // لو مش Drive رجّع للمشغّل العادي
        if (data?.streamType && data.streamType !== "drive") {
          navigate(`/video/${videoId}${urlToken ? `/${encodeURIComponent(urlToken)}` : ""}`, {
            replace: true,
          });
          return;
        }

        const driveUrl = data?.driveUrl || data?.progressiveUrl || data?.youtubeUrl || "";
        if (!isGoogleDriveUrl(driveUrl) && data?.streamType !== "drive") {
          navigate(`/video/${videoId}${urlToken ? `/${encodeURIComponent(urlToken)}` : ""}`, {
            replace: true,
          });
          return;
        }

        setPlayback(data);
        setError("");
      } catch (err) {
        console.error("خطأ في جلب فيديو Drive:", err);
        setError(err?.response?.data?.message || "حدث خطأ في تحميل فيديو Drive");
      } finally {
        setLoading(false);
      }
    };

    if (videoId) load();
  }, [videoId, authToken, navigate, urlToken]);

  useEffect(() => {
    if (!playback?.sessionId || !videoId) return undefined;

    const tick = () => {
      sendPlaybackHeartbeat(videoId, playback.sessionId, authToken, {
        current_time: 0,
        paused: false,
      });
    };

    tick();
    const id = window.setInterval(tick, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [playback?.sessionId, videoId, authToken]);

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg={mainBg} pt={{ base: "80px", md: "100px" }}>
        <VStack spacing={6}>
          <Spinner size="xl" color="green.500" thickness="4px" speed="0.65s" emptyColor="gray.200" />
          <Text fontWeight="bold" color="green.600" fontSize="lg">
            جاري تحميل فيديو Drive...
          </Text>
        </VStack>
      </Flex>
    );
  }

  if (error) {
    return (
      <Flex
        minH="100vh"
        align="center"
        justify="center"
        bg={mainBg}
        pt={{ base: "80px", md: "100px" }}
        px={4}
      >
        <VStack
          spacing={6}
          bg={cardBg}
          p={10}
          borderRadius="2xl"
          shadow={shadow}
          border="1px dashed"
          borderColor="red.200"
          maxW="md"
          textAlign="center"
        >
          <Icon as={FaExclamationTriangle} boxSize={12} color="red.400" />
          <VStack spacing={2}>
            <Heading size="md" color="red.500">
              تعذر تشغيل فيديو Drive
            </Heading>
            <Text color="gray.500">{error}</Text>
          </VStack>
          <Button colorScheme="red" onClick={() => navigate(-1)} rightIcon={<FaArrowRight />} borderRadius="xl">
            العودة
          </Button>
        </VStack>
      </Flex>
    );
  }

  const driveUrl = playback?.driveUrl;

  return (
    <Box
      minH="100vh"
      bg={mainBg}
      pt={{ base: "100px", md: "120px" }}
      pb="40px"
      px={{ base: 4, md: 8 }}
    >
      <Container maxW="container.xl" p={0}>
        <MotionBox
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          bg={cardBg}
          borderRadius={{ base: "xl", md: "3xl" }}
          shadow={shadow}
          overflow="visible"
          borderWidth="1px"
          borderColor={borderColor}
        >
          <Flex
            px={{ base: 4, md: 8 }}
            py={4}
            align="center"
            justify="space-between"
            flexWrap="wrap"
            gap={3}
          >
            <HStack spacing={3}>
              <Badge colorScheme="green" fontSize="sm" px={3} py={1} borderRadius="full">
                مشغّل Google Drive
              </Badge>
              <Text fontSize="sm" color="gray.500" display={{ base: "none", md: "block" }}>
                صفحة مخصصة لفيديوهات Drive
              </Text>
            </HStack>
            <Button size="md" colorScheme="blue" onClick={() => navigate(-1)} rightIcon={<FaArrowRight />}>
              العودة للدرس
            </Button>
          </Flex>

          {!driveUrl ? (
            <Box px={{ base: 4, md: 8 }} pb={8}>
              <Alert status="warning" borderRadius="xl">
                <AlertIcon />
                <AlertTitle fontSize="md">لا يوجد رابط Drive</AlertTitle>
                <AlertDescription fontSize="sm">أعد تحميل الصفحة أو تأكد من رابط الفيديو.</AlertDescription>
              </Alert>
            </Box>
          ) : (
            <Box position="relative" p={{ base: 0, md: 6 }} bg="black">
              <Box position="relative" maxW="1100px" mx="auto">
                <DriveInPagePlayer driveUrl={driveUrl} />
              </Box>
            </Box>
          )}
        </MotionBox>
      </Container>
      <ScrollToTop />
    </Box>
  );
};

export default DriveVideo;
