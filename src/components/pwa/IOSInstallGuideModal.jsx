/**
 * دليل آيفون المختصر — آبل لا توفّر تثبيت أوتوماتيك من الموقع.
 * نوجّه المستخدم مباشرة لزر المشاركة في سفاري بخطوة واحدة مرئية.
 */

import { useEffect } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Portal,
  Text,
  VStack,
  Alert,
  AlertIcon,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaShareAlt, FaPlus, FaChevronDown } from "react-icons/fa";
import { keyframes } from "@emotion/react";
import { isIosSafari } from "../../Hooks/pwa/usePWAInstall";

const bounce = keyframes`
  0%, 100% { transform: translateY(0); opacity: 0.85; }
  50% { transform: translateY(8px); opacity: 1; }
`;

export default function IOSInstallGuideModal({
  isOpen,
  onClose,
  appName = "المنصة",
  onCompleted,
}) {
  const cardBg = useColorModeValue("white", "gray.800");
  const muted = useColorModeValue("gray.600", "gray.400");
  const chipBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const chipBorder = useColorModeValue("blue.100", "whiteAlpha.200");
  const inSafari = typeof window !== "undefined" ? isIosSafari() : true;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onVis = () => {
      // المستخدم فتح قائمة المشاركة غالباً — اعتبره أكمل التوجيه
      if (document.hidden) onCompleted?.();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [isOpen, onCompleted]);

  if (!isOpen) return null;

  const handleDone = () => {
    onCompleted?.();
    onClose?.();
  };

  return (
    <Portal>
      <Box
        position="fixed"
        inset={0}
        zIndex={1400}
        bg="blackAlpha.650"
        onClick={onClose}
        dir="rtl"
      />

      <Flex
        position="fixed"
        left={0}
        right={0}
        bottom={0}
        zIndex={1401}
        direction="column"
        align="center"
        pointerEvents="none"
        pb="max(12px, env(safe-area-inset-bottom))"
        px={3}
      >
        {/* سهم يشير لشريط سفاري (زر المشاركة في المنتصف تقريباً) */}
        {inSafari ? (
          <Box
            mb={2}
            color="white"
            animation={`${bounce} 1.2s ease-in-out infinite`}
            aria-hidden
          >
            <Icon as={FaChevronDown} boxSize={7} filter="drop-shadow(0 2px 6px rgba(0,0,0,.45))" />
          </Box>
        ) : null}

        <Box
          w="full"
          maxW="420px"
          bg={cardBg}
          borderRadius="2xl"
          boxShadow="2xl"
          p={4}
          pointerEvents="auto"
          onClick={(e) => e.stopPropagation()}
        >
          <VStack align="stretch" spacing={3}>
            <Text fontWeight="800" fontSize="md" textAlign="center">
              ثبّت «{appName}» بضغطة من سفاري
            </Text>

            {!inSafari ? (
              <Alert status="warning" borderRadius="xl" fontSize="sm">
                <AlertIcon />
                افتح الرابط من Safari ثم اضغط تثبيت مرة أخرى.
              </Alert>
            ) : (
              <>
                <Text fontSize="sm" color={muted} textAlign="center" lineHeight="1.7">
                  من الشريط تحت: اضغط{" "}
                  <Text as="span" fontWeight="800" color="blue.500">
                    مشاركة
                  </Text>{" "}
                  ثم{" "}
                  <Text as="span" fontWeight="800" color="orange.500">
                    إضافة إلى الشاشة الرئيسية
                  </Text>
                  .
                </Text>

                <HStack
                  justify="center"
                  spacing={2}
                  flexWrap="wrap"
                  p={3}
                  bg={chipBg}
                  border="1px solid"
                  borderColor={chipBorder}
                  borderRadius="xl"
                >
                  <HStack
                    spacing={1.5}
                    px={3}
                    py={1.5}
                    bg="blue.500"
                    color="white"
                    borderRadius="lg"
                    fontSize="sm"
                    fontWeight="700"
                  >
                    <Icon as={FaShareAlt} boxSize={3.5} />
                    <Text>مشاركة</Text>
                  </HStack>
                  <Text fontWeight="800" color={muted}>
                    ←
                  </Text>
                  <HStack
                    spacing={1.5}
                    px={3}
                    py={1.5}
                    bg="orange.500"
                    color="white"
                    borderRadius="lg"
                    fontSize="sm"
                    fontWeight="700"
                  >
                    <Icon as={FaPlus} boxSize={3.5} />
                    <Text>الشاشة الرئيسية</Text>
                  </HStack>
                </HStack>
              </>
            )}

            <Button
              colorScheme="blue"
              borderRadius="xl"
              w="full"
              onClick={handleDone}
              fontWeight="700"
            >
              فهمت
            </Button>
          </VStack>
        </Box>
      </Flex>
    </Portal>
  );
}
