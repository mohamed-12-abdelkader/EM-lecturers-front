import { useState, useEffect, useRef, useCallback } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  VStack,
  Icon,
  useColorModeValue,
  Button,
  HStack,
  IconButton,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Tooltip,
} from "@chakra-ui/react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { FaExclamationTriangle, FaArrowRight, FaExpand, FaCompress, FaPlay } from "react-icons/fa";
import { motion } from "framer-motion";

import ScrollToTop from "../../components/scollToTop/ScrollToTop";
import SecureVideoPlayer from "../../components/video/SecureVideoPlayer";
import VideoLoadingScreen from "../../components/video/VideoLoadingScreen";
import { isNetworkError } from "../../utils/network";
import { rememberStreamType, warmUpVideoPlayer } from "../../utils/videoPreload";
import {
  buildPlaybackFromMediaUrl,
  fetchSecurePlayback,
  sendPlaybackHeartbeat,
} from "../../api/videoSecurityApi";
import useCriticalActivity from "../../Hooks/activity/useCriticalActivity";
import { ACTIVITY_TYPES } from "../../utils/applicationActivityManager";

const MotionBox = motion(Box);
const HEARTBEAT_MS = 30000;

const STAGE_BG =
  "radial-gradient(120% 80% at 50% 0%, #1e293b 0%, #0f172a 42%, #020617 100%)";

/** في التطوير أو على localhost / *.localhost يُسمح بـ HTTP للتجربة */
function isPlaybackContextAllowed() {
  if (typeof window === "undefined") return true;
  if (window.location.protocol === "https:") return true;
  if (import.meta.env.DEV) return true;

  const host = window.location.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
  if (host.endsWith(".localhost")) return true;

  return false;
}

const Video = () => {
  const { videoId, token: urlToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const externalSrc = (searchParams.get("src") || "").trim();
  const isExternalWatch = Boolean(externalSrc) || videoId === "watch";
  const pageTitle =
    (searchParams.get("title") || "").trim() ||
    (isExternalWatch ? "تسجيل المحاضرة" : "مشغل الدرس");

  useCriticalActivity(ACTIVITY_TYPES.LECTURE, {
    enabled: Boolean(externalSrc || videoId),
    id: externalSrc
      ? `recording:${externalSrc.slice(-48)}`
      : videoId
        ? `video:${videoId}`
        : "video",
  });

  const [playback, setPlayback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isFrameFullscreen, setIsFrameFullscreen] = useState(false);
  const [canRetryFetch, setCanRetryFetch] = useState(false);
  const [fetchAttempt, setFetchAttempt] = useState(0);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [playerState, setPlayerState] = useState({ playback: null, attempt: 0, status: "loading" });
  const videoElRef = useRef(null);
  const frameRef = useRef(null);

  const mainBg = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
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

    // تسجيل البث المباشر: تشغيل من الرابط مباشرة على نفس صفحة المشغّل
    if (externalSrc) {
      const data = buildPlaybackFromMediaUrl(externalSrc);
      if (!data) {
        setError("رابط التسجيل غير صالح أو غير مدعوم.");
        setPlayback(null);
      } else {
        setPlayback(data);
        setError("");
      }
      setLoading(false);
      return;
    }

    if (videoId === "watch") {
      setError("رابط التسجيل غير موجود.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError("");
        setCanRetryFetch(false);
        if (!authToken) {
          setError("لم يتم العثور على رمز الوصول. يرجى تسجيل الدخول.");
          return;
        }
        warmUpVideoPlayer();
        const data = await fetchSecurePlayback(videoId, authToken);
        if (cancelled) return;
        rememberStreamType(data?.streamType);
        setPlayback(data);
        setError("");
      } catch (err) {
        if (cancelled) return;
        console.error("خطأ في جلب التشغيل:", err);
        const networkFailure = isNetworkError(err) && err.isAxiosError;
        setCanRetryFetch(networkFailure || err?.response?.status >= 500);
        setError(
          err?.response?.data?.message ||
            (networkFailure
              ? "تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم أعد المحاولة."
              : "حدث خطأ في تحميل الفيديو"),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (videoId) load();
    return () => {
      cancelled = true;
    };
  }, [videoId, authToken, externalSrc, fetchAttempt]);

  const playerStatus =
    playerState.playback === playback && playerState.attempt === playerAttempt ? playerState.status : "loading";
  const playerReady = playerStatus === "ready";

  const onPlayerStatus = useCallback(
    (status) => {
      setPlayerState((prev) =>
        prev.playback === playback && prev.attempt === playerAttempt && prev.status === "ready"
          ? prev
          : { playback, attempt: playerAttempt, status },
      );
    },
    [playback, playerAttempt],
  );

  const retryFetch = useCallback(() => setFetchAttempt((n) => n + 1), []);
  const retryPlayer = useCallback(() => setPlayerAttempt((n) => n + 1), []);
  const goBack = useCallback(() => navigate(-1), [navigate]);

  useEffect(() => {
    if (!canRetryFetch) return undefined;
    window.addEventListener("online", retryFetch);
    return () => window.removeEventListener("online", retryFetch);
  }, [canRetryFetch, retryFetch]);

  useEffect(() => {
    // نؤجل أول نبض حتى يجهز الفيديو حتى لا يزاحمه على الشبكة
    if (!playerReady || externalSrc || !playback?.sessionId || !videoId || videoId === "watch") {
      return undefined;
    }

    const tick = () => {
      const video = videoElRef.current;
      sendPlaybackHeartbeat(videoId, playback.sessionId, authToken, {
        current_time: video?.currentTime ?? 0,
        paused: video?.paused ?? true,
      });
    };

    tick();
    const id = window.setInterval(tick, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [playerReady, playback?.sessionId, videoId, authToken, externalSrc]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFrameFullscreen(document.fullscreenElement === frameRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const onPlayerReady = useCallback((_player, videoEl) => {
    if (videoEl) videoElRef.current = videoEl;
  }, []);

  const toggleFrameFullscreen = useCallback(async () => {
    const node = frameRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await node.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked
    }
  }, []);

  if (!loading && error) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg={mainBg} pt={{ base: "80px", md: "100px" }} px={4}>
        <VStack spacing={6} bg={cardBg} p={10} borderRadius="2xl" shadow={shadow} border="1px dashed" borderColor="red.200" maxW="md" textAlign="center">
          <Icon as={FaExclamationTriangle} boxSize={12} color="red.400" />
          <VStack spacing={2}>
            <Heading size="md" color="red.500">تعذر تشغيل الفيديو</Heading>
            <Text color="gray.500">{error}</Text>
          </VStack>
          <Flex gap={3} wrap="wrap" justify="center">
            {canRetryFetch ? (
              <Button colorScheme="blue" onClick={retryFetch} borderRadius="xl">
                إعادة المحاولة
              </Button>
            ) : null}
            <Button colorScheme="red" onClick={() => navigate(-1)} rightIcon={<FaArrowRight />} borderRadius="xl">
              العودة
            </Button>
          </Flex>
        </VStack>
      </Flex>
    );
  }

  const showLoader = loading || (Boolean(playback) && !playerReady);

  return (
    <Box
      minH="100vh"
      h={showLoader ? "100vh" : undefined}
      bg="#020617"
      backgroundImage={STAGE_BG}
      pt={{ base: "64px", md: "72px" }}
      display="flex"
      flexDirection="column"
      position="relative"
      overflow="hidden"
    >
      {showLoader ? (
        <VideoLoadingScreen
          key={`${fetchAttempt}-${playerAttempt}`}
          stage={loading ? "fetch" : "player"}
          failed={!loading && playerStatus === "error"}
          onRetry={loading ? retryFetch : retryPlayer}
          onReveal={!loading && playback?.streamType !== "youtube" ? () => onPlayerStatus("ready") : undefined}
          onBack={goBack}
          backLabel={isExternalWatch ? "العودة" : "العودة للدرس"}
        />
      ) : null}

      {loading ? null : (
        <>
          {/* soft stage glow */}
          <Box
            aria-hidden
            pointerEvents="none"
            position="absolute"
            insetX={0}
            top="20%"
            h="50%"
            bg="radial-gradient(ellipse at center, rgba(37,99,235,0.14) 0%, transparent 70%)"
            zIndex={0}
          />

          <Flex
            position="relative"
            zIndex={2}
            mx={{ base: 3, md: 5 }}
            mt={3}
            mb={2}
            px={{ base: 3, md: 4 }}
            py={2.5}
            align="center"
            justify="space-between"
            flexWrap="wrap"
            gap={3}
            borderRadius="2xl"
            border="1px solid"
            borderColor="whiteAlpha.200"
            bg="blackAlpha.500"
            backdropFilter="blur(14px)"
            boxShadow="0 8px 32px rgba(0,0,0,0.35)"
            flexShrink={0}
          >
            <HStack spacing={3}>
              <Flex
                align="center"
                justify="center"
                w={9}
                h={9}
                borderRadius="xl"
                bg="blue.500"
                color="white"
                boxShadow="0 0 0 4px rgba(37,99,235,0.2)"
              >
                <Icon as={FaPlay} boxSize={3.5} ml="2px" />
              </Flex>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="white" letterSpacing="tight" noOfLines={1}>
                  {pageTitle}
                </Text>
                <Text fontSize="xs" color="whiteAlpha.600">
                  {isExternalWatch ? "تسجيل المحاضرة المباشرة" : "مشاهدة آمنة داخل المنصة"}
                </Text>
              </Box>
            </HStack>

            <HStack spacing={2}>
              <Tooltip label={isFrameFullscreen ? "تصغير الإطار" : "تكبير الإطار"} hasArrow>
                <IconButton
                  aria-label={isFrameFullscreen ? "تصغير الإطار" : "تكبير الإطار"}
                  icon={<Icon as={isFrameFullscreen ? FaCompress : FaExpand} />}
                  size="md"
                  variant="ghost"
                  color="whiteAlpha.900"
                  borderRadius="xl"
                  border="1px solid"
                  borderColor="whiteAlpha.300"
                  _hover={{ bg: "whiteAlpha.200" }}
                  onClick={toggleFrameFullscreen}
                />
              </Tooltip>
              <Button
                size="md"
                bg="white"
                color="slate.800"
                _hover={{ bg: "whiteAlpha.900" }}
                onClick={() => navigate(-1)}
                rightIcon={<FaArrowRight />}
                borderRadius="xl"
                fontWeight="bold"
              >
                {isExternalWatch ? "العودة" : "العودة للدرس"}
              </Button>
            </HStack>
          </Flex>

          {!playback ? (
            <Box px={{ base: 4, md: 8 }} py={8} flex={1} position="relative" zIndex={2}>
              <Alert status="warning" borderRadius="xl">
                <AlertIcon />
                <AlertTitle fontSize="md">لا توجد بيانات تشغيل</AlertTitle>
                <AlertDescription fontSize="sm">أعد تحميل الصفحة أو حاول لاحقاً.</AlertDescription>
              </Alert>
            </Box>
          ) : (
            <Flex
              flex={1}
              minH={0}
              w="100%"
              align="center"
              justify="center"
              px={{ base: 2, md: 4 }}
              pb={{ base: 4, md: 5 }}
              position="relative"
              zIndex={1}
            >
              <MotionBox
                ref={frameRef}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                position="relative"
                w={isFrameFullscreen ? "100vw" : "90vw"}
                h={isFrameFullscreen ? "100vh" : "90vh"}
                maxW={isFrameFullscreen ? "100vw" : "90vw"}
                maxH={isFrameFullscreen ? "100vh" : "90vh"}
                bg="#000"
                borderRadius={isFrameFullscreen ? 0 : { base: "xl", md: "2xl" }}
                overflow="hidden"
                border={isFrameFullscreen ? "none" : "1px solid"}
                borderColor="whiteAlpha.200"
                boxShadow={
                  isFrameFullscreen
                    ? "none"
                    : "0 25px 80px -20px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.04), inset 0 1px 0 rgba(255,255,255,0.06)"
                }
                sx={{
                  ".plyr, .plyr__video-wrapper, .plyr__video-embed, iframe": {
                    width: "100% !important",
                    height: "100% !important",
                  },
                  ".plyr": {
                    height: "100%",
                    width: "100%",
                  },
                  ".plyr__video-embed > div": {
                    paddingBottom: "0 !important",
                    height: "100% !important",
                    position: "absolute",
                    inset: 0,
                  },
                }}
              >
                {/* subtle top sheen */}
                {!isFrameFullscreen && (
                  <Box
                    aria-hidden
                    pointerEvents="none"
                    position="absolute"
                    insetX={0}
                    top={0}
                    h="28%"
                    zIndex={1}
                    bg="linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 100%)"
                  />
                )}

                <SecureVideoPlayer
                  key={playerAttempt}
                  playback={playback}
                  authToken={authToken}
                  onPlayerReady={onPlayerReady}
                  onStatus={onPlayerStatus}
                />

                <Tooltip
                  label={isFrameFullscreen ? "تصغير الإطار" : "تكبير لملء الشاشة"}
                  hasArrow
                  placement="left"
                >
                  <IconButton
                    aria-label={isFrameFullscreen ? "تصغير الإطار" : "تكبير الإطار لملء الشاشة"}
                    icon={<Icon as={isFrameFullscreen ? FaCompress : FaExpand} boxSize={3.5} />}
                    size="sm"
                    position="absolute"
                    top={3}
                    left={3}
                    zIndex={6}
                    borderRadius="full"
                    bg="blackAlpha.700"
                    color="white"
                    border="1px solid"
                    borderColor="whiteAlpha.300"
                    backdropFilter="blur(8px)"
                    _hover={{ bg: "blue.500", borderColor: "blue.300" }}
                    onClick={toggleFrameFullscreen}
                  />
                </Tooltip>
              </MotionBox>
            </Flex>
          )}
          <ScrollToTop />
        </>
      )}
    </Box>
  );
};

export default Video;
