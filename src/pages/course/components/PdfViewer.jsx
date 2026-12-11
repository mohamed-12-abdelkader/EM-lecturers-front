import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Center, Flex, Spinner, Text, useColorModeValue } from "@chakra-ui/react";
import {
  courseFilesApiError,
  getCourseFilePreviewMeta,
  getCourseFilePreviewPageBlobUrl,
} from "../../../api/courseFilesApi";
import FileScrollPanel from "./FileScrollPanel";
import PdfViewerToolbar from "./PdfViewerToolbar";

/**
 * صفحات PDF مرسومة بـ MuPDF على الباك (عربي سليم).
 * مهم: الحاوية LTR + بدون stretch flex حتى لا تُضغط الصفحة أو يُقص اليمين.
 */
function LazyPreviewPage({ fileId, pageNumber, scale, rootRef }) {
  const hostRef = useRef(null);
  const objectUrlRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = hostRef.current;
    const root = rootRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { root, rootMargin: "1000px 0px", threshold: 0.01 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootRef]);

  useEffect(() => {
    if (!visible || !fileId) return undefined;

    let cancelled = false;
    (async () => {
      try {
        const url = await getCourseFilePreviewPageBlobUrl(fileId, pageNumber);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = url;
        setSrc(url);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, fileId, pageNumber]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const widthPercent = Math.min(100, Math.max(50, Math.round(scale * 100)));

  return (
    <Box
      ref={hostRef}
      mb={{ base: 4, md: 5 }}
      w="full"
      display="flex"
      justifyContent="center"
      alignItems="flex-start"
      flexShrink={0}
    >
      {src ? (
        <img
          src={src}
          alt={`صفحة ${pageNumber}`}
          draggable={false}
          loading="lazy"
          decoding="async"
          style={{
            width: `${widthPercent}%`,
            maxWidth: "100%",
            height: "auto",
            objectFit: "contain",
            objectPosition: "center top",
            display: "block",
            flexShrink: 0,
            background: "#fff",
            borderRadius: 10,
            boxShadow: "0 10px 30px -18px rgba(15,23,42,0.45)",
            touchAction: "pan-y pinch-zoom",
          }}
        />
      ) : (
        <Center
          w={`${widthPercent}%`}
          maxW="100%"
          minH="260px"
          bg="white"
          borderRadius="lg"
          boxShadow="sm"
        >
          {failed ? (
            <Text fontSize="sm" color="red.500">
              تعذّر تحميل الصفحة {pageNumber}
            </Text>
          ) : (
            <Spinner size="md" color="orange.400" />
          )}
        </Center>
      )}
    </Box>
  );
}

export default function PdfViewer({ fileId, fileName, onRetry }) {
  const [reloadToken, setReloadToken] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [scale, setScale] = useState(1);
  const [fitScale] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);
  const scrollRef = useRef(null);
  const pageRefs = useRef([]);
  const scrollRaf = useRef(null);

  const bg = useColorModeValue("gray.100", "gray.950");
  const muted = useColorModeValue("gray.500", "gray.400");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!fileId) {
        setNumPages(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(null);
      setNumPages(0);

      try {
        const meta = await getCourseFilePreviewMeta(fileId);
        if (cancelled) return;
        if (!meta.pageCount) {
          throw new Error("الملف لا يحتوي صفحات للعرض");
        }
        setNumPages(meta.pageCount);
        setPage(1);
        setPageInput("1");
        setScale(1);
      } catch (err) {
        if (!cancelled) {
          setLoadError(courseFilesApiError(err, err?.message || "تعذّر عرض ملف PDF"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fileId, reloadToken]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const scrollToPage = useCallback(
    (target) => {
      const clamped = Math.min(Math.max(1, target), numPages || 1);
      setPage(clamped);
      setPageInput(String(clamped));
      pageRefs.current[clamped - 1]?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [numPages],
  );

  const commitPageInput = useCallback(() => {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) scrollToPage(parsed);
    else setPageInput(String(page));
  }, [page, pageInput, scrollToPage]);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current || numPages === 0) return;
    if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
    scrollRaf.current = requestAnimationFrame(() => {
      const root = scrollRef.current;
      if (!root) return;
      const rootTop = root.getBoundingClientRect().top;
      let closest = 1;
      let minDistance = Infinity;
      pageRefs.current.forEach((el, index) => {
        if (!el) return;
        const distance = Math.abs(el.getBoundingClientRect().top - rootTop - 12);
        if (distance < minDistance) {
          minDistance = distance;
          closest = index + 1;
        }
      });
      setPage(closest);
      setPageInput(String(closest));
    });
  }, [numPages]);

  const toggleFullscreen = useCallback(async () => {
    const node = containerRef.current;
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

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target?.tagName === "INPUT" || event.target?.tagName === "TEXTAREA") return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollToPage(page + 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollToPage(page - 1);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setScale((s) => Math.min(2.5, +(s + 0.1).toFixed(2)));
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        setScale((s) => Math.max(0.55, +(s - 0.1).toFixed(2)));
      } else if (event.key === "Escape" && document.fullscreenElement) {
        document.exitFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, scrollToPage]);

  if (loading) {
    return (
      <Center flex={1} minH={0} bg={bg}>
        <Flex direction="column" align="center" gap={3}>
          <Spinner size="lg" color="orange.500" thickness="3px" />
          <Text fontSize="sm" color={muted}>
            جاري تحميل {fileName || "الملف"}...
          </Text>
        </Flex>
      </Center>
    );
  }

  if (loadError || !numPages) {
    return (
      <Center flex={1} minH={0} bg={bg} px={6}>
        <Flex direction="column" align="center" gap={3} textAlign="center">
          <Text color="red.500" role="alert">
            {loadError || "تعذّر عرض الملف"}
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderRadius="xl"
            onClick={() => {
              onRetry?.();
              setLoadError(null);
              setReloadToken((n) => n + 1);
            }}
          >
            إعادة المحاولة
          </Button>
        </Flex>
      </Center>
    );
  }

  return (
    <Flex
      ref={containerRef}
      direction="column"
      flex={1}
      minH={0}
      bg={bg}
      overflow="hidden"
    >
      <PdfViewerToolbar
        page={page}
        pageInput={pageInput}
        numPages={numPages}
        scale={scale}
        fitScale={fitScale}
        isFullscreen={isFullscreen}
        onPrev={() => scrollToPage(page - 1)}
        onNext={() => scrollToPage(page + 1)}
        onPageInputChange={setPageInput}
        onPageInputCommit={commitPageInput}
        onZoomIn={() => setScale((s) => Math.min(2.5, +(s + 0.1).toFixed(2)))}
        onZoomOut={() => setScale((s) => Math.max(0.55, +(s - 0.1).toFixed(2)))}
        onFitWidth={() => setScale(1)}
        onToggleFullscreen={toggleFullscreen}
      />

      {/* LTR يمنع قصّ يمين الصفحة داخل صفحات RTL */}
      <FileScrollPanel
        scrollRef={scrollRef}
        px={{ base: 2, md: 4 }}
        py={4}
        onScroll={handleScroll}
        onWheel={(event) => event.stopPropagation()}
        overflowX="auto"
        dir="ltr"
      >
        <Box w="full" maxW={{ base: "100%", lg: "1200px" }} mx="auto">
          {Array.from({ length: numPages }, (_, index) => {
            const pageNumber = index + 1;
            return (
              <Box
                key={`${fileId}-${pageNumber}-${reloadToken}`}
                ref={(el) => {
                  pageRefs.current[index] = el;
                }}
              >
                <LazyPreviewPage
                  fileId={fileId}
                  pageNumber={pageNumber}
                  scale={scale}
                  rootRef={scrollRef}
                />
              </Box>
            );
          })}
        </Box>
      </FileScrollPanel>
    </Flex>
  );
}
