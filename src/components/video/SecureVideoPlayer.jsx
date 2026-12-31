import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { Box, Text, Button, VStack, HStack, Badge, Icon, Center, Spinner } from "@chakra-ui/react";
import { FaPlay } from "react-icons/fa";
import Plyr from "plyr";
import "plyr/dist/plyr.css";
import plyrSprite from "plyr/dist/plyr.svg?raw";
import { getYouTubeVideoId, YOUTUBE_PLYR_OPTIONS } from "../../utils/youtubeEmbed";
import { isSlowConnection, loadYouTubeApi } from "../../utils/videoPreload";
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

/** أيقونات Plyr مضمّنة مع الكود بدل جلبها من cdn.plyr.io */
function ensurePlyrSprite() {
  if (document.getElementById("sprite-plyr")) return;
  const holder = document.createElement("div");
  holder.id = "sprite-plyr";
  holder.setAttribute("hidden", "");
  holder.innerHTML = plyrSprite;
  document.body.prepend(holder);
}

/** onStatus("ready" | "error") عبر ref حتى لا يُعاد بناء المشغل */
function useStatusReporter(onStatus) {
  const ref = useRef(onStatus);
  ref.current = onStatus;
  return useCallback((status) => ref.current?.(status), []);
}

function useReadyOnMount(report, enabled) {
  useEffect(() => {
    if (enabled) report("ready");
  }, [report, enabled]);
}

function BufferingIndicator({ visible, label = "جاري التحميل..." }) {
  if (!visible) return null;
  return (
    <Center position="absolute" inset={0} zIndex={4} pointerEvents="none" role="status">
      <VStack spacing={3} px={6} py={6} borderRadius="xl" bg="#0f172a">
        <Spinner size="lg" color="blue.300" thickness="3px" emptyColor="whiteAlpha.300" />
        <Text color="white" fontSize="sm" fontWeight="bold">
          {label}
        </Text>
      </VStack>
    </Center>
  );
}

/** تأخير بسيط حتى لا يومض المؤشر مع كل تقطيع قصير */
function createBufferingTracker(setVisible) {
  let timer = null;
  const stop = () => {
    window.clearTimeout(timer);
    timer = null;
    setVisible(false);
  };
  const start = () => {
    if (timer == null) timer = window.setTimeout(() => setVisible(true), 700);
  };
  return { start, stop, dispose: () => window.clearTimeout(timer) };
}

function watchNativeVideo(video, report, setBuffering, { waitForData = false } = {}) {
  let settled = false;
  const buffering = createBufferingTracker(setBuffering);
  const settle = (status) => {
    if (settled) return;
    settled = true;
    report(status);
  };
  const onReady = () => settle("ready");
  const onError = () => {
    buffering.stop();
    settle("error");
  };
  const onWaiting = () => {
    if (!video.paused) buffering.start();
  };
  const listeners = {
    [waitForData ? "loadeddata" : "loadedmetadata"]: onReady,
    canplay: onReady,
    playing: () => {
      onReady();
      buffering.stop();
    },
    waiting: onWaiting,
    pause: buffering.stop,
    error: onError,
  };
  Object.entries(listeners).forEach(([name, fn]) => video.addEventListener(name, fn));

  // بعض المتصفحات (iOS) لا تحمّل أي بيانات قبل ضغط التشغيل
  const idleTimer = waitForData
    ? null
    : window.setInterval(() => {
        if (settled) window.clearInterval(idleTimer);
        else if (video.readyState >= 1 || video.networkState === HTMLMediaElement.NETWORK_IDLE) onReady();
      }, 2500);

  return () => {
    window.clearInterval(idleTimer);
    buffering.dispose();
    Object.entries(listeners).forEach(([name, fn]) => video.removeEventListener(name, fn));
  };
}

function buildPlyrOptions() {
  ensurePlyrSprite();
  return {
    iconUrl: "",
    loadSprite: false,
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
  onStatus,
}) {
  const containerRef = useRef(null);
  const playerId = useMemo(() => `secure-hls-${Math.random().toString(36).slice(2)}`, []);
  const report = useStatusReporter(onStatus);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !manifestUrl) return undefined;

    const video = document.createElement("video");
    video.id = playerId;
    video.playsInline = true;
    video.preload = "auto";
    video.className = "w-full h-full";
    container.appendChild(video);

    let player;
    let hls;
    let unwatch;
    let disposed = false;
    const plyrOpts = buildPlyrOptions();

    // hls.js مكتبة ثقيلة، تُحمَّل فقط عند الحاجة
    import("hls.js")
      .then(({ default: Hls }) => {
        if (disposed) return;
        if (Hls.isSupported()) {
          unwatch = watchNativeVideo(video, report, setBuffering, { waitForData: true });
          hls = new Hls({
            enableWorker: true,
            capLevelToPlayerSize: true,
            ...(isSlowConnection() ? { startLevel: 0, abrEwmaDefaultEstimate: 300000 } : {}),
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
            if (data?.fatal) {
              onEvent?.("stream_error", { details: data.details });
              if (video.readyState < 2) report("error");
            }
          });
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
          unwatch = watchNativeVideo(video, report, setBuffering);
          video.src = manifestUrl;
          player = new Plyr(video, plyrOpts);
          onPlayerReady?.(player, video);
        } else {
          report("error");
        }
      })
      .catch(() => {
        if (!disposed) report("error");
      });

    video.addEventListener("play", () => onEvent?.("play", {}));
    video.addEventListener("pause", () => onEvent?.("pause", {}));
    video.addEventListener("seeking", () => onEvent?.("seek", { time: video.currentTime }));
    video.addEventListener("ratechange", () =>
      onEvent?.("speed_change", { rate: video.playbackRate }),
    );

    return () => {
      disposed = true;
      unwatch?.();
      try {
        player?.destroy();
      } catch {
        /* ignore */
      }
      hls?.destroy();
      container.replaceChildren();
    };
  }, [manifestUrl, authToken, sessionId, segmentToken, resumePosition, playerId, onPlayerReady, onEvent, report]);

  return (
    <>
      <Box
        ref={containerRef}
        w="full"
        sx={{
          ...PLAYER_SX,
          video: { maxHeight: "70vh" },
        }}
      />
      <BufferingIndicator visible={buffering} />
    </>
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

function loadPoster(src, minWidth = 0) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth > minWidth ? resolve(src) : reject(new Error("no poster")));
    img.onerror = reject;
    img.src = src;
  });
}

function SecureYoutubePlayer({ youtubeUrl, onPlayerReady, onStatus }) {
  const youtubeId = getYouTubeVideoId(youtubeUrl);
  const hostRef = useRef(null);
  const report = useStatusReporter(onStatus);
  const [buffering, setBuffering] = useState(false);
  useReadyOnMount(report, !youtubeId);

  useEffect(() => {
    const root = hostRef.current;
    if (!youtubeId || !root) return undefined;

    let disposed = false;
    let player = null;
    let observer = null;
    let graceTimer = null;
    const tracker = createBufferingTracker(setBuffering);

    // صورة مصغرة خفيفة تُحمَّل بالتوازي حتى لا يظهر إطار أسود
    const lightPoster = `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`;
    const posterReady = loadPoster(lightPoster).catch(() => null);

    const mount = () => {
      if (disposed) return;
      const target = document.createElement("div");
      target.setAttribute("data-plyr-provider", "youtube");
      target.setAttribute("data-plyr-embed-id", youtubeId);
      target.setAttribute("data-poster", lightPoster);
      target.style.width = "100%";
      target.style.height = "100%";
      root.appendChild(target);

      player = new Plyr(target, {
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
      if (!player.supported?.ui) {
        report("ready");
        return;
      }
      bindYouTubeCaptionGuard(player);

      // تأكيد: iframe يوتيوب بدون نقر (العنوان / اللوجو / Watch on YouTube)
      const lockIframe = () => {
        root.querySelectorAll("iframe").forEach((frame) => {
          frame.style.pointerEvents = "none";
          frame.setAttribute("data-yt-locked", "1");
          frame.classList.remove("secure-video-iframe");
        });
      };
      const reveal = () => {
        window.clearTimeout(graceTimer);
        if (!disposed) report("ready");
      };
      player.on("ready", () => {
        lockIframe();
        graceTimer = window.setTimeout(reveal, 1200);
        posterReady.then(() => window.setTimeout(reveal, 50));
        if (!isSlowConnection()) {
          loadPoster(`https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`, 120)
            .then((src) => {
              if (!disposed) player.poster = src;
            })
            .catch(() => {});
        }
      });
      // أخطاء يوتيوب (فيديو خاص أو محذوف) يعرضها المشغل نفسه
      player.on("error", reveal);
      player.on("statechange", (event) => {
        if (event.detail?.code === 3) tracker.start();
        else tracker.stop();
      });
      player.on("pause", tracker.stop);

      observer = new MutationObserver(lockIframe);
      observer.observe(root, { childList: true, subtree: true });
      lockIframe();

      onPlayerReady?.(player);
    };

    loadYouTubeApi().then(mount, () => {
      if (!disposed) report("error");
    });

    return () => {
      disposed = true;
      window.clearTimeout(graceTimer);
      tracker.dispose();
      observer?.disconnect();
      try {
        // Plyr يتجاهل destroy قبل الجاهزية
        if (player?.ready) player.destroy();
        else player?.embed?.destroy?.();
      } catch {
        /* ignore */
      }
      root.replaceChildren();
    };
  }, [youtubeId, onPlayerReady, report]);

  if (!youtubeId) {
    return (
      <Box p={8} textAlign="center">
        <Text color="white">رابط فيديو YouTube غير صالح</Text>
      </Box>
    );
  }

  return (
    <>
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
      />
      <BufferingIndicator visible={buffering} />
    </>
  );
}

function SecureBunnyPlayer({ embedUrl, onStatus }) {
  const src = getBunnyEmbed(embedUrl) || embedUrl;
  const report = useStatusReporter(onStatus);
  return (
    <Box className="aspect-video w-full overflow-hidden rounded-xl bg-black">
      <iframe
        src={src}
        onLoad={() => report("ready")}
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
function SecureDrivePlayer({ driveUrl, onStatus }) {
  const previewUrl = getGoogleDrivePreviewUrl(driveUrl);
  const autoplayUrl = getGoogleDrivePreviewUrl(driveUrl, { autoplay: true });
  const thumbUrl = getGoogleDriveThumbnailUrl(driveUrl);
  const [started, setStarted] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  useReadyOnMount(useStatusReporter(onStatus), true);

  const startInPage = useCallback(() => {
    setStarted(true);
    setIframeLoaded(false);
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
          <>
            <iframe
              key={iframeKey}
              src={autoplayUrl || previewUrl}
              onLoad={() => setIframeLoaded(true)}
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
            <BufferingIndicator visible={!iframeLoaded} label="جاري تحميل الفيديو..." />
          </>
        )}
      </Box>

      <Text fontSize="xs" color="whiteAlpha.700" textAlign="center">
        التشغيل داخل الصفحة عبر مشغّل Drive. إذا لم يبدأ تلقائياً اضغط زر التشغيل داخل الإطار.
      </Text>
    </VStack>
  );
}

function SecureProgressivePlayer({ url, authToken, sessionId, onPlayerReady, onEvent, onStatus }) {
  const containerRef = useRef(null);
  const playerId = useMemo(() => `secure-mp4-${Math.random().toString(36).slice(2)}`, []);
  const report = useStatusReporter(onStatus);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !url) return undefined;

    const video = document.createElement("video");
    video.id = playerId;
    video.playsInline = true;
    video.preload = "metadata";
    container.appendChild(video);

    const unwatch = watchNativeVideo(video, report, setBuffering);
    video.src = url;
    const player = new Plyr(video, buildPlyrOptions());
    onPlayerReady?.(player, video);

    video.addEventListener("play", () => onEvent?.("play", {}));
    video.addEventListener("pause", () => onEvent?.("pause", {}));

    return () => {
      unwatch();
      try {
        player.destroy();
      } catch {
        /* ignore */
      }
      container.replaceChildren();
    };
  }, [url, authToken, sessionId, playerId, onPlayerReady, onEvent, report]);

  return (
    <>
      <Box ref={containerRef} w="full" />
      <BufferingIndicator visible={buffering} />
    </>
  );
}

export default function SecureVideoPlayer({ playback, authToken, onPlayerReady, onEvent, onStatus }) {
  const report = useStatusReporter(onStatus);
  const type = playback?.streamType;
  const hasSource =
    ["youtube", "drive", "bunny"].includes(type) ||
    Boolean(type === "hls" ? playback.manifestUrl : type === "progressive" ? playback.progressiveUrl : playback?.manifestUrl || playback?.progressiveUrl);
  useReadyOnMount(report, Boolean(playback) && !hasSource);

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
          onStatus={onStatus}
        />
      );
    case "youtube":
      return <SecureYoutubePlayer youtubeUrl={playback.youtubeUrl} onPlayerReady={onPlayerReady} onStatus={onStatus} />;
    case "drive":
      return <SecureDrivePlayer driveUrl={playback.driveUrl} onStatus={onStatus} />;
    case "bunny":
      return <SecureBunnyPlayer embedUrl={playback.embedUrl} onStatus={onStatus} />;
    case "progressive":
      return (
        <SecureProgressivePlayer
          url={playback.progressiveUrl}
          authToken={authToken}
          sessionId={playback.sessionId}
          onPlayerReady={onPlayerReady}
          onEvent={onEvent}
          onStatus={onStatus}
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
          onStatus={onStatus}
        />
      );
  }
}
