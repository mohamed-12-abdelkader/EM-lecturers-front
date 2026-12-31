import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Image,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Text,
} from "@chakra-ui/react";
import { FiAlertTriangle, FiCamera, FiCheck } from "react-icons/fi";
import { prepareSheetImage } from "./imageQuality";

/**
 * In-browser camera (webcam / laptop / tablet) that captures several pages in a row.
 * Each shot is checked immediately so the teacher can retake a bad page on the spot.
 */
export default function SahhliCameraModal({ isOpen, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [shots, setShots] = useState([]);
  const [flash, setFlash] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    setError("");
    setShots([]);
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("المتصفح لا يدعم فتح الكاميرا هنا، استخدم زر اختيار الصور");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch (e) {
        setError(
          e?.name === "NotAllowedError"
            ? "تم رفض إذن الكاميرا، اسمح للموقع باستخدام الكاميرا من إعدادات المتصفح"
            : "تعذر فتح الكاميرا، تأكد من توصيلها أو استخدم زر اختيار الصور",
        );
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, [isOpen, stop]);

  const capture = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    setFlash(true);
    setTimeout(() => setFlash(false), 120);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return;
    const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
    const id = `${Date.now()}-${Math.random()}`;
    const previewUrl = URL.createObjectURL(blob);
    setShots((prev) => [...prev, { id, previewUrl, status: "checking", reasons: [] }]);
    const prepared = await prepareSheetImage(file);
    const ok = prepared.reasons.length === 0;
    setShots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: ok ? "ok" : "rejected", reasons: prepared.reasons } : s)),
    );
    onCapture?.(file, prepared);
  };

  const close = () => {
    stop();
    shots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    onClose();
  };

  const okCount = shots.filter((s) => s.status === "ok").length;
  const last = shots[shots.length - 1];

  return (
    <Modal isOpen={isOpen} onClose={close} size="3xl" isCentered>
      <ModalOverlay />
      <ModalContent dir="rtl" mx={3}>
        <ModalHeader>تصوير الصفحات</ModalHeader>
        <ModalCloseButton left={3} right="auto" />
        <ModalBody>
          {error ? (
            <Flex direction="column" align="center" py={10} gap={3} textAlign="center">
              <Icon as={FiAlertTriangle} boxSize={10} color="orange.400" />
              <Text>{error}</Text>
            </Flex>
          ) : (
            <Box position="relative" bg="black" borderRadius="xl" overflow="hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                style={{ width: "100%", maxHeight: "60vh", objectFit: "contain", display: "block" }}
              />
              <Box
                position="absolute"
                inset="6%"
                border="2px dashed"
                borderColor="whiteAlpha.700"
                borderRadius="lg"
                pointerEvents="none"
              />
              <Text
                position="absolute"
                top={3}
                insetX={0}
                textAlign="center"
                color="white"
                fontSize="sm"
                textShadow="0 1px 3px rgba(0,0,0,.8)"
              >
                خلي الورقة كاملة داخل الإطار وثبّت الكاميرا
              </Text>
              {!ready && (
                <Flex position="absolute" inset={0} align="center" justify="center">
                  <Spinner color="white" size="lg" />
                </Flex>
              )}
              {flash && <Box position="absolute" inset={0} bg="white" opacity={0.7} />}
            </Box>
          )}

          {last?.status === "rejected" && (
            <Flex mt={3} p={3} gap={2} bg="red.50" color="red.700" borderRadius="md" align="flex-start">
              <Icon as={FiAlertTriangle} mt={1} />
              <Text fontSize="sm">آخر صورة مرفوضة: {last.reasons[0]}. صوّرها تاني.</Text>
            </Flex>
          )}

          {shots.length > 0 && (
            <HStack mt={3} spacing={2} overflowX="auto" pb={1}>
              {shots.map((s, i) => (
                <Box key={s.id} position="relative" flexShrink={0}>
                  <Image
                    src={s.previewUrl}
                    alt={`صورة ${i + 1}`}
                    boxSize="64px"
                    objectFit="cover"
                    borderRadius="md"
                    border="2px solid"
                    borderColor={s.status === "rejected" ? "red.400" : s.status === "ok" ? "green.400" : "gray.300"}
                  />
                  <Flex
                    position="absolute"
                    bottom={1}
                    left={1}
                    boxSize="20px"
                    borderRadius="full"
                    align="center"
                    justify="center"
                    bg={s.status === "rejected" ? "red.500" : s.status === "ok" ? "green.500" : "gray.500"}
                    color="white"
                  >
                    {s.status === "checking" ? (
                      <Spinner size="xs" />
                    ) : (
                      <Icon as={s.status === "ok" ? FiCheck : FiAlertTriangle} boxSize={3} />
                    )}
                  </Flex>
                </Box>
              ))}
            </HStack>
          )}
        </ModalBody>
        <ModalFooter gap={2} flexWrap="wrap">
          <Button
            leftIcon={<FiCamera />}
            colorScheme="orange"
            onClick={capture}
            isDisabled={!ready || Boolean(error)}
            size="lg"
          >
            التقاط صفحة
          </Button>
          <Button variant="outline" onClick={close} size="lg">
            تم{shots.length ? ` (${okCount} صالحة)` : ""}
          </Button>
          {shots.length > 0 && (
            <Badge colorScheme="gray" alignSelf="center">
              {shots.length} صورة
            </Badge>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
