import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { Box, Text, Button, VStack, HStack, Badge, Icon, Center } from "@chakra-ui/react";
import { FaPlay } from "react-icons/fa";
import Plyr from "plyr";
import Hls from "hls.js";
import "plyr/dist/plyr.css";
import { getYouTubeVideoId, YOUTUBE_PLYR_OPTIONS } from "../../utils/youtubeEmbed";
import {
  getGoogleDrivePreviewUrl,
  getGoogleDriveThumbnailUrl,
} from "../../utils/googleDriveEmbed";

const PLYR_I18N = {
  restart: "إعادة التشغيل",
  rewind: "تأخير 10 ثواني",
  play: "تشغيل",
  pause: "إيقاف مؤقت",
  fastForward: "تقديم 10 ثواني",
  seek: "بحث",
  seekLabel: "{currentTime} من {duration}",
  played: "تم التشغيل",
  buffered: "تم التحميل",
  currentTime: "الوقت الحالي",
  duration: "المدة الإجمالية",
  volume: "مستوى الصوت",
  mute: "كتم الصوت",
  unmute: "إلغاء كتم الصوت",
  enterFullscreen: "ملء الشاشة",
  exitFullscreen: "الخروج من ملء الشاشة",
  settings: "الإعدادات",
  speed: "سرعة التشغيل",
  normal: "عادي",
  quality: "الجودة",
};

const PLAYER_SX = {
  ".plyr": { fontFamily: "'Cairo', 'Tajawal', sans-serif" },
  ".plyr__control--overlaid": { bg: "blue.500" },
  ".plyr__menu__container": { direction: "rtl", textAlign: "right" },
};

function getBunnyEmbed(url) {
  const match = url?.match(/embed\/([^/]+)\/([^/?]+)/);
  if (!match) return null;
  return `https://iframe.mediadelivery.net/embed/${match[1]}/${match[2]}?autoplay=false&preload=true`;
}

function buildPlyrOptions() {
  return {
    disableContextMenu: false,
    controls: [
      "play-large",
      "rewind",
      "play",
      "fast-forward",
      "progress",
      "current-time",
      "duration",
      "mute",
      "volume",
      "settings",
      "fullscreen",
    ],
    settings: ["speed"],
    speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 2, 3] },
    seekTime: 10,
    i18n: PLYR_I18N,
    ratio: "16:9",
  };
}

function SecureHlsPlayer({
  manifestUrl,
  authToken,
  sessionId,
  segmentToken,
  resumePosition,
  onPlayerReady,
  onEvent,
}) {
  const containerRef = useRef(null);
  const playerId = useMemo(() => `secure-hls-${Math.random().toString(36).slice(2)}`, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !manifestUrl) return undefined;

    const video = document.createElement("video");
    video.id = playerId;
    video.playsInline = true;
    video.className = "w-full h-full";
    container.appendChild(video);

    let player;
    let hls;
    const plyrOpts = buildPlyrOptions();

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        xhrSetup(xhr) {
          if (authToken) xhr.setRequestHeader("Authorization", `Bearer ${authToken}`);
          if (sessionId) xhr.setRequestHeader("X-Playback-Session", sessionId);
          if (segmentToken) xhr.setRequestHeader("X-Playback-Token", segmentToken);
        },
      });
      hls.loadSource(manifestUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        player = new Plyr(video, plyrOpts);
        onPlayerReady?.(player, video);
        if (resumePosition > 0) video.currentTime = resumePosition;
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data?.fatal) onEvent?.("stream_error", { details: data.details });
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = manifestUrl;
      player = new Plyr(video, plyrOpts);
      onPlayerReady?.(player, video);
    }

    video.addEventListener("play", () => onEvent?.("play", {}));
    video.addEventListener("pause", () => onEvent?.("pause", {}));
    video.addEventListener("seeking", () => onEvent?.("seek", { time: video.currentTime }));
    video.addEventListener("ratechange", () =>
      onEvent?.("speed_change", { rate: video.playbackRate }),
    );

    return () => {
      try {
        player?.destroy();
      } catch {
        /* ignore */
      }
      hls?.destroy();
      if (container.contains(video)) container.removeChild(video);
    };
  }, [manifestUrl, authToken, sessionId, segmentToken, resumePosition, playerId, onPlayerReady, onEvent]);

  return (
    <Box
      ref={containerRef}
      w="full"
      sx={{
        ...PLAYER_SX,
        video: { maxHeight: "70vh" },
      }}
    />
  );
}

function disableYouTubeCaptions(ytPlayer) {
  if (!ytPlayer) return;
  try {
    ytPlayer.unloadModule("captions");
  } catch {
    /* module may not be loaded yet */
  }
  try {
    ytPlayer.unloadModule("cc");
  } catch {
    /* ignore */
  }
  try {
    ytPlayer.setOption("captions", "track", {});
  } catch {
    /* ignore */
  }
}

function bindYouTubeCaptionGuard(player) {
  const apply = () => disableYouTubeCaptions(player.embed);

  player.on("ready", () => {
    player.toggleCaptions(false);
    apply();
    player.embed?.addEventListener?.("onApiChange", apply);
  });

  player.on("captionsenabled", () => {
    player.toggleCaptions(false);
    apply();
  });

  player.on("statechange", apply);
}

function SecureYoutubePlayer({ youtubeUrl, onPlayerReady }) {
  const youtubeId = getYouTubeVideoId(youtubeUrl);
  const playerId = useMemo(() => `secure-yt-${youtubeId}`, [youtubeId]);
  const hostRef = useRef(null);

  useEffect(() => {
    if (!youtubeId) return undefined;
    const player = new Plyr(`#${playerId}`, {
      ...buildPlyrOptions(),
      // نملأ الحاوية بدل نسبة ثابتة تضغط الفريم
      ratio: null,
      captions: { active: false, update: false },
      youtube: {
        noCookie: true,
        iv_load_policy: 3,
        modestbranding: 1,
        disablekb: 0,
        fs: 1,
        ...YOUTUBE_PLYR_OPTIONS,
      },
    });
    bindYouTubeCaptionGuard(player);

    // تأكيد: iframe يوتيوب بدون نقر (العنوان / اللوجو / Watch on YouTube)
    const lockIframe = () => {
      const root = hostRef.current;
      if (!root) return;
      root.querySelectorAll("iframe").forEach((frame) => {
        frame.style.pointerEvents = "none";
        frame.setAttribute("data-yt-locked", "1");
        frame.classList.remove("secure-video-iframe");
      });
    };
    player.on("ready", lockIframe);
    const observer = new MutationObserver(lockIframe);
    if (hostRef.current) {
      observer.observe(hostRef.current, { childList: true, subtree: true });
    }
    lockIframe();

    onPlayerReady?.(player);
    return () => {
      observer.disconnect();
      try {
        player.destroy();
      } catch {
        /* ignore */
      }
    };
  }, [youtubeId, playerId, onPlayerReady]);

  if (!youtubeId) {
    return (
      <Box p={8} textAlign="center">
        <Text color="white">رابط فيديو YouTube غير صالح</Text>
      </Box>
    );
  }

  return (
    <Box
      ref={hostRef}
      w="full"
      h="full"
      minH={{ base: "50vh", md: "60vh" }}
      position="relative"
      sx={{
        ...PLAYER_SX,
        height: "100%",
        ".plyr": { height: "100%", width: "100%" },
        ".plyr__video-wrapper, .plyr__video-embed": {
          height: "100%",
          width: "100%",
        },
      }}
    >
      <div
        id={playerId}
        data-plyr-provider="youtube"
        data-plyr-embed-id={youtubeId}
        style={{ width: "100%", height: "100%" }}
      />
    </Box>
  );
}

function SecureBunnyPlayer({ embedUrl }) {
  const src = getBunnyEmbed(embedUrl) || embedUrl;
  return (
    <Box className="aspect-video w-full overflow-hidden rounded-xl bg-black">
      <iframe
        src={src}
        title="محتوى محمي"
        className="secure-video-iframe h-full w-full border-0"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ pointerEvents: "auto" }}
      />
    </Box>
  );
}

/**
 * مشغّل Google Drive داخل الموقع فقط (بدون تحويل لتاب Drive).
 * الملف غالباً HEVC/QuickTime → بث <video> يظهر شاشة سوداء، لذلك نستخدم iframe Drive.
 */
function SecureDrivePlayer({ driveUrl }) {
  const previewUrl = getGoogleDrivePreviewUrl(driveUrl);
  const autoplayUrl = getGoogleDrivePreviewUrl(driveUrl, { autoplay: true });
  const thumbUrl = getGoogleDriveThumbnailUrl(driveUrl);
  const [started, setStarted] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const startInPage = useCallback(() => {
    setStarted(true);
    setIframeKey((k) => k + 1);
  }, []);

  if (!previewUrl) {
    return (
      <Box p={8} textAlign="center">
        <Text color="white">رابط فيديو Google Drive غير صالح</Text>
      </Box>
    );
  }

  return (
    <VStack spacing={3} align="stretch" w="full">
      <HStack justify="space-between" px={1} flexWrap="wrap" gap={2}>
        <Badge colorScheme="green" borderRadius="md" px={2} py={1}>
          Google Drive
        </Badge>
        <Button size="sm" colorScheme="green" leftIcon={<FaPlay />} onClick={startInPage}>
          {started ? "إعادة التشغيل" : "تشغيل الفيديو"}
        </Button>
      </HStack>

      <Box
        position="relative"
        w="full"
        pt="56.25%"
        bg="black"
        borderRadius="xl"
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
            onClick={startInPage}
            role="button"
            aria-label="تشغيل الفيديو داخل الموقع"
            _before={{
              content: '""',
              position: "absolute",
              inset: 0,
              bg: "blackAlpha.55",
            }}
          >
            <VStack spacing={3} position="relative" zIndex={1}>
              <Center w="72px" h="72px" borderRadius="full" bg="green.500" boxShadow="lg">
                <Icon as={FaPlay} color="white" boxSize={7} ml={1} />
              </Center>
              <Text color="white" fontWeight="bold" fontSize="md">
                اضغط للتشغيل داخل الموقع
              </Text>
            </VStack>
          </Center>
        ) : (
          <iframe
            key={iframeKey}
            src={autoplayUrl || previewUrl}
            title="مشغل فيديو Google Drive"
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

      <Text fontSize="xs" color="whiteAlpha.700" textAlign="center">
        التشغيل داخل الصفحة عبر مشغّل Drive. إذا لم يبدأ تلقائياً اضغط زر التشغيل داخل الإطار.
      </Text>
    </VStack>
  );
}

function SecureProgressivePlayer({ url, authToken, sessionId, onPlayerReady, onEvent }) {
  const containerRef = useRef(null);
  const playerId = useMemo(() => `secure-mp4-${Math.random().toString(36).slice(2)}`, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !url) return undefined;

    const video = document.createElement("video");
    video.id = playerId;
    video.playsInline = true;
    container.appendChild(video);

    video.src = url;
    const player = new Plyr(video, buildPlyrOptions());
    onPlayerReady?.(player, video);

    video.addEventListener("play", () => onEvent?.("play", {}));
    video.addEventListener("pause", () => onEvent?.("pause", {}));

    return () => {
      try {
        player.destroy();
      } catch {
        /* ignore */
      }
      if (container.contains(video)) container.removeChild(video);
    };
  }, [url, authToken, sessionId, playerId, onPlayerReady, onEvent]);

  return <Box ref={containerRef} w="full" />;
}

export default function SecureVideoPlayer({ playback, authToken, onPlayerReady, onEvent }) {
  if (!playback) return null;

  switch (playback.streamType) {
    case "hls":
      return (
        <SecureHlsPlayer
          manifestUrl={playback.manifestUrl}
          authToken={authToken}
          sessionId={playback.sessionId}
          segmentToken={playback.segmentToken}
          resumePosition={playback.resumePosition}
          onPlayerReady={onPlayerReady}
          onEvent={onEvent}
        />
      );
    case "youtube":
      return <SecureYoutubePlayer youtubeUrl={playback.youtubeUrl} onPlayerReady={onPlayerReady} />;
    case "drive":
      return <SecureDrivePlayer driveUrl={playback.driveUrl} />;
    case "bunny":
      return <SecureBunnyPlayer embedUrl={playback.embedUrl} />;
    case "progressive":
      return (
        <SecureProgressivePlayer
          url={playback.progressiveUrl}
          authToken={authToken}
          sessionId={playback.sessionId}
          onPlayerReady={onPlayerReady}
          onEvent={onEvent}
        />
      );
    default:
      return (
        <SecureProgressivePlayer
          url={playback.manifestUrl || playback.progressiveUrl}
          authToken={authToken}
          sessionId={playback.sessionId}
          onPlayerReady={onPlayerReady}
          onEvent={onEvent}
        />
      );
  }
}
