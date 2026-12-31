import { useRef } from "react";
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Image,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaWhatsapp } from "react-icons/fa";
import { MdCheck } from "react-icons/md";
import { CAMPAIGN_STATUS, fmtNum } from "./campaignUtils";

export function StatusBadge({ status, map = CAMPAIGN_STATUS }) {
  const meta = map[status] || { label: status, color: "gray" };
  return (
    <Badge colorScheme={meta.color} borderRadius="full" px={2.5} py={0.5} fontSize="xs" whiteSpace="nowrap">
      {meta.label}
    </Badge>
  );
}

export function Phone({ value, ...rest }) {
  return (
    <Text as="span" dir="ltr" whiteSpace="nowrap" sx={{ unicodeBidi: "isolate" }} {...rest}>
      {value ? `+${String(value).replace(/^\+/, "")}` : "—"}
    </Text>
  );
}

export function Pager({ offset, limit, total, onChange }) {
  if (total <= limit) return null;
  return (
    <Flex justify="space-between" align="center" mt={4} gap={2} wrap="wrap">
      <Text fontSize="sm" color="gray.500">
        {fmtNum(offset + 1)}–{fmtNum(Math.min(offset + limit, total))} من {fmtNum(total)}
      </Text>
      <HStack>
        <Button size="sm" variant="outline" isDisabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          السابق
        </Button>
        <Button size="sm" variant="outline" isDisabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>
          التالي
        </Button>
      </HStack>
    </Flex>
  );
}

export function ConfirmDialog({ isOpen, title, children, confirmLabel, colorScheme = "red", isLoading, onConfirm, onClose }) {
  const cancelRef = useRef();
  return (
    <AlertDialog isOpen={isOpen} leastDestructiveRef={cancelRef} onClose={onClose} isCentered>
      <AlertDialogOverlay>
        <AlertDialogContent dir="rtl" mx={4}>
          <AlertDialogHeader fontSize="lg">{title}</AlertDialogHeader>
          <AlertDialogBody>{children}</AlertDialogBody>
          <AlertDialogFooter gap={2}>
            <Button ref={cancelRef} onClick={onClose} isDisabled={isLoading}>
              رجوع
            </Button>
            <Button colorScheme={colorScheme} onClick={onConfirm} isLoading={isLoading}>
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogOverlay>
    </AlertDialog>
  );
}

export const WIZARD_STEPS = [
  "إنشاء الحملة",
  "رفع الملف",
  "مراجعة الأرقام",
  "الرسالة",
  "المراجعة",
  "بدء الإرسال",
  "متابعة النتائج",
];

export function CampaignStepper({ current, onSelect }) {
  const idle = useColorModeValue("gray.200", "gray.600");
  const muted = useColorModeValue("gray.500", "gray.400");
  return (
    <Box overflowX="auto" pb={1}>
      <Flex as="ol" listStyleType="none" minW="760px" align="flex-start">
        {WIZARD_STEPS.map((label, i) => {
          const done = i < current;
          const active = i === current;
          const clickable = done && onSelect;
          return (
            <Flex as="li" key={label} flex={1} direction="column" align="center" position="relative">
              {i > 0 && (
                <Box position="absolute" top="15px" insetInlineEnd="50%" w="100%" h="2px" bg={i <= current ? "green.400" : idle} />
              )}
              <Flex
                as={clickable ? "button" : "div"}
                type={clickable ? "button" : undefined}
                aria-label={clickable ? `العودة إلى ${label}` : undefined}
                aria-current={active ? "step" : undefined}
                onClick={clickable ? () => onSelect(i) : undefined}
                zIndex={1}
                w="32px"
                h="32px"
                borderRadius="full"
                align="center"
                justify="center"
                fontSize="sm"
                fontWeight="700"
                bg={done || active ? "green.500" : idle}
                color={done || active ? "white" : muted}
                boxShadow={active ? "0 0 0 4px rgba(72,187,120,.25)" : undefined}
              >
                {done ? <MdCheck size={18} /> : i + 1}
              </Flex>
              <Text mt={2} fontSize="xs" textAlign="center" fontWeight={active ? "700" : "500"} color={active ? undefined : muted}>
                {label}
              </Text>
            </Flex>
          );
        })}
      </Flex>
    </Box>
  );
}

const FORMAT_RE = /(```[\s\S]+?```|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;

function formatWhatsApp(text) {
  return text.split(FORMAT_RE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("```")) return <code key={i}>{part.slice(3, -3)}</code>;
    const inner = part.slice(1, -1);
    if (part[0] === "*") return <b key={i}>{inner}</b>;
    if (part[0] === "_") return <i key={i}>{inner}</i>;
    return <s key={i}>{inner}</s>;
  });
}

export function WhatsAppPreview({ type, body, imageUrl, sender }) {
  const chatBg = useColorModeValue("#efeae2", "#0b141a");
  const bubble = useColorModeValue("white", "#202c33");
  const textColor = useColorModeValue("#111b21", "#e9edef");
  const showImage = type !== "text";
  const showText = type !== "image";
  const text = showText ? (body || "").trim() : "";
  const empty = !text && !(showImage && imageUrl);
  const time = new Date().toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });

  return (
    <Box maxW="360px" w="100%" mx="auto" borderRadius="2xl" overflow="hidden" border="1px solid" borderColor="blackAlpha.200" shadow="md">
      <HStack bg="#075e54" color="white" px={4} py={3} spacing={3}>
        <Flex w={9} h={9} borderRadius="full" bg="whiteAlpha.300" align="center" justify="center">
          <FaWhatsapp size={20} />
        </Flex>
        <Box minW={0}>
          <Text fontWeight="700" fontSize="sm" noOfLines={1}>
            {sender || "حساب واتساب"}
          </Text>
          <Text fontSize="xs" opacity={0.8}>
            معاينة كما يراها العميل
          </Text>
        </Box>
      </HStack>
      <Box bg={chatBg} p={4} minH="280px" maxH="520px" overflowY="auto">
        {empty ? (
          <Text textAlign="center" color="gray.500" fontSize="sm" mt={20}>
            سيظهر محتوى الرسالة هنا
          </Text>
        ) : (
          <Box bg={bubble} color={textColor} borderRadius="lg" borderStartStartRadius={0} p={1.5} maxW="92%" w={showImage && imageUrl ? "92%" : "fit-content"} shadow="sm">
            {showImage && imageUrl && <Image src={imageUrl} alt="صورة الحملة" borderRadius="md" w="100%" maxH="320px" objectFit="cover" />}
            {text && (
              <Text px={1.5} pt={1} fontSize="sm" whiteSpace="pre-wrap" wordBreak="break-word" dir="auto" lineHeight="1.6">
                {formatWhatsApp(text)}
              </Text>
            )}
            <HStack justify="flex-end" spacing={1} px={1.5} color="gray.500" fontSize="11px">
              <span>{time}</span>
            </HStack>
          </Box>
        )}
      </Box>
    </Box>
  );
}
