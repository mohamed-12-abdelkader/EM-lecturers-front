import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Center,
  Flex,
  Icon,
  IconButton,
  Spinner,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { FiMaximize, FiMinimize, FiRefreshCw } from "react-icons/fi";
import {
  buildCourseFileInlineViewUrl,
  courseFilesApiError,
} from "../../../api/courseFilesApi";

/**
 * عرض PDF الأصلي داخل iframe عبر رابط مصادق (access_token).
 * يطابق شكل الملف الحقيقي بدون قص/ضغط، ويتجنب مشاكل Blob عبر البروكسي.
 */
export default function PdfViewer({ fileId, fileName, onRetry }) {
  const [reloadToken, setReloadToken] = useState(0);
  const [frameLoading, setFrameLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef(null);

  const bg = useColorModeValue("gray.100", "gray.950");
  const toolbarBg = useColorModeValue("white", "gray.900");
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");

  const viewSrc = useMemo(() => {
    if (!fileId) return null;
    const base = buildCourseFileInlineViewUrl(fileId);
    // FitH: ملء عرض الإطار بدون قصّ حواف الصفحة
    return `${base}#toolbar=1&navpanes=0&scrollbar=1&view=FitH&zoom=page-width&r=${reloadToken}`;
  }, [fileId, reloadToken]);

  useEffect(() => {
    setFrameLoading(true);
    setLoadError(null);
  }, [viewSrc]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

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

  const handleReload = useCallback(() => {
    onRetry?.();
    setLoadError(null);
    setFrameLoading(true);
    setReloadToken((n) => n + 1);
  }, [onRetry]);

  if (!fileId) {
    return (
      <Center flex={1} minH={0} bg={bg}>
        <Text color="red.500">معرف الملف غير صالح</Text>
      </Center>
    );
  }

  if (loadError) {
    return (
      <Center flex={1} minH={0} bg={bg} px={6}>
        <Flex direction="column" align="center" gap={3} textAlign="center">
          <Text color="red.500" role="alert">
            {courseFilesApiError({ message: loadError }, loadError)}
          </Text>
          <Button size="sm" variant="outline" borderRadius="xl" onClick={handleReload}>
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
      dir="ltr"
    >
      <Flex
        as="nav"
        aria-label="أدوات عرض PDF"
        align="center"
        gap={2}
        px={{ base: 2, md: 4 }}
        py={2}
        bg={toolbarBg}
        borderBottom="1px solid"
        borderColor={border}
        flexShrink={0}
        dir="rtl"
      >
        <Text fontSize="xs" color={muted} noOfLines={1} flex={1} minW={0}>
          {fileName || "عرض الملف الأصلي"}
        </Text>
        <IconButton
          aria-label="إعادة تحميل الملف"
          icon={<Icon as={FiRefreshCw} />}
          size="sm"
          variant="ghost"
          onClick={handleReload}
          borderRadius="lg"
        />
        <IconButton
          aria-label={isFullscreen ? "الخروج من ملء الشاشة" : "ملء الشاشة"}
          icon={<Icon as={isFullscreen ? FiMinimize : FiMaximize} />}
          size="sm"
          variant="ghost"
          onClick={toggleFullscreen}
          borderRadius="lg"
        />
      </Flex>

      <Box flex={1} minH={0} w="100%" bg="gray.200" position="relative" overflow="hidden">
        {frameLoading && (
          <Center position="absolute" inset={0} zIndex={1} bg={bg}>
            <Flex direction="column" align="center" gap={3}>
              <Spinner size="lg" color="orange.500" thickness="3px" />
              <Text fontSize="sm" color={muted}>
                جاري فتح {fileName || "الملف"}...
              </Text>
            </Flex>
          </Center>
        )}
        <Box
          as="iframe"
          key={viewSrc}
          title={fileName || "معاينة PDF"}
          src={viewSrc}
          className="secure-video-iframe course-pdf-frame"
          w="100%"
          h="100%"
          border="0"
          bg="white"
          display="block"
          onLoad={() => setFrameLoading(false)}
          onError={() => {
            setFrameLoading(false);
            setLoadError("تعذّر عرض الملف داخل المنصة");
          }}
          style={{
            pointerEvents: "auto",
            touchAction: "pan-x pan-y pinch-zoom",
          }}
        />
      </Box>
    </Flex>
  );
}
