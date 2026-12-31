import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  HStack,
  Icon,
  IconButton,
  Image,
  List,
  ListIcon,
  ListItem,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalOverlay,
  SimpleGrid,
  Spinner,
  Text,
  Tooltip,
  useColorModeValue,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FiAlertTriangle,
  FiCamera,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiImage,
  FiInfo,
  FiMaximize2,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiUploadCloud,
} from "react-icons/fi";
import SahhliCameraModal from "./SahhliCameraModal";
import { hashDistance, prepareSheetImage } from "./imageQuality";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const isTouchDevice = () =>
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;

/** Files ready to upload, in page order. */
export function readyFiles(items) {
  return items.filter((it) => it.status === "ok").map((it) => it.file);
}

export function pickerSummary(items) {
  return {
    total: items.length,
    ok: items.filter((it) => it.status === "ok").length,
    checking: items.filter((it) => it.status === "checking").length,
    rejected: items.filter((it) => it.status === "rejected").length,
  };
}

/** Marks the pages the server refused (indexes refer to the uploaded "ok" pages). */
export function applyServerRejections(items, rejected) {
  if (!Array.isArray(rejected) || !rejected.length) return items;
  const okIds = items.filter((it) => it.status === "ok").map((it) => it.id);
  const byId = new Map(rejected.map((r) => [okIds[r.index], r.reasons || []]));
  return items.map((it) => (byId.has(it.id) ? { ...it, status: "rejected", reasons: byId.get(it.id) } : it));
}

const DUP_PREFIX = "الصورة مكررة";

/** Re-evaluates duplicate pages from scratch so labels follow deletes and reordering. */
function markDuplicates(items) {
  const base = items.map((it) =>
    it.duplicate ? { ...it, duplicate: false, status: "ok", reasons: [] } : it,
  );
  return base.map((it, i) => {
    if (it.status !== "ok" || !it.hash) return it;
    const dupIndex = base.findIndex(
      (other, j) => j < i && other.status === "ok" && hashDistance(other.hash, it.hash) <= 6,
    );
    if (dupIndex < 0) return it;
    return {
      ...it,
      duplicate: true,
      status: "rejected",
      reasons: [`${DUP_PREFIX} (نفس الصفحة رقم ${dupIndex + 1})`],
    };
  });
}

const TIPS = [
  "صوّر في مكان منوّر بدون ظل على الورقة",
  "خلي الورقة كاملة داخل الصورة ومفرودة",
  "ثبّت الموبايل وخليه موازي للورقة",
  "بلاش فلاش لو بيعمل لمعة على الكتابة",
  "كل صفحة في صورة لوحدها وبالترتيب",
];

export default function SahhliImagePicker({ items, onChange, label, hint, maxFiles = 20 }) {
  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const replaceInput = useRef(null);
  const replaceTarget = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null);
  const tips = useDisclosure();
  const camera = useDisclosure();

  const zoneBg = useColorModeValue("orange.50", "whiteAlpha.50");
  const zoneBorder = useColorModeValue("orange.300", "orange.400");
  const cardBg = useColorModeValue("white", "gray.800");
  const muted = useColorModeValue("gray.600", "gray.400");

  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(
    () => () => itemsRef.current.forEach((it) => it.previewUrl && URL.revokeObjectURL(it.previewUrl)),
    [],
  );

  const runCheck = useCallback(
    async (id, file, precomputed) => {
      const result = precomputed || (await prepareSheetImage(file));
      onChange((prev) =>
        markDuplicates(
          prev.map((it) =>
            it.id === id
              ? {
                  ...it,
                  file: result.file,
                  metrics: result.metrics,
                  hash: result.hash,
                  reasons: result.reasons,
                  status: result.reasons.length ? "rejected" : "ok",
                }
              : it,
          ),
        ),
      );
    },
    [onChange],
  );

  const addFiles = useCallback(
    (fileList, precomputed) => {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      const room = Math.max(0, maxFiles - itemsRef.current.length);
      const accepted = files.slice(0, room);
      const fresh = accepted.map((file) => ({
        id: newId(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "checking",
        reasons: [],
      }));
      const overflow = files.length - accepted.length;
      onChange((prev) => [...prev, ...fresh]);
      if (overflow > 0) {
        // eslint-disable-next-line no-alert
        window.alert(`الحد الأقصى ${maxFiles} صورة، تم تجاهل ${overflow} صورة`);
      }
      fresh.forEach((it) => runCheck(it.id, it.file, precomputed));
    },
    [maxFiles, onChange, runCheck],
  );

  const replaceItem = (file) => {
    const id = replaceTarget.current;
    replaceTarget.current = null;
    if (!id || !file) return;
    const previewUrl = URL.createObjectURL(file);
    onChange((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
        return {
          ...it,
          file,
          previewUrl,
          status: "checking",
          reasons: [],
          metrics: null,
          hash: null,
          duplicate: false,
        };
      }),
    );
    runCheck(id, file);
  };

  const remove = (id) =>
    onChange((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return markDuplicates(prev.filter((it) => it.id !== id));
    });

  const move = (index, delta) =>
    onChange((prev) => {
      const next = [...prev];
      const to = index + delta;
      if (to < 0 || to >= next.length) return prev;
      [next[index], next[to]] = [next[to], next[index]];
      return markDuplicates(next);
    });

  const openCamera = () => {
    if (isTouchDevice()) cameraInput.current?.click();
    else camera.onOpen();
  };

  useEffect(() => {
    const onPaste = (e) => {
      const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        addFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  const summary = pickerSummary(items);

  return (
    <Box>
      {label && (
        <Flex justify="space-between" align="center" mb={2} gap={2} wrap="wrap">
          <Text fontWeight="bold">{label}</Text>
          <Button size="xs" variant="ghost" leftIcon={<FiInfo />} onClick={tips.onToggle}>
            نصائح لصورة واضحة
          </Button>
        </Flex>
      )}
      <Collapse in={tips.isOpen} animateOpacity>
        <List spacing={1} mb={3} p={3} borderRadius="md" bg={zoneBg} fontSize="sm">
          {TIPS.map((t) => (
            <ListItem key={t}>
              <ListIcon as={FiCheck} color="green.500" />
              {t}
            </ListItem>
          ))}
        </List>
      </Collapse>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          replaceItem(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <Box
        border="2px dashed"
        borderColor={dragging ? "orange.500" : zoneBorder}
        bg={dragging ? "orange.100" : zoneBg}
        borderRadius="xl"
        p={{ base: 4, md: 6 }}
        textAlign="center"
        transition="all .15s"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <Icon as={FiUploadCloud} boxSize={9} color="orange.400" mb={2} />
        <Text fontWeight="semibold">اختار الصور أو صوّر الصفحات</Text>
        <Text fontSize="sm" color={muted} mb={4}>
          {hint || "تقدر تضيف أكتر من صفحة، واسحب الصور هنا أو الصقها مباشرة"}
        </Text>
        <HStack justify="center" spacing={3} flexWrap="wrap">
          <Button leftIcon={<FiImage />} colorScheme="orange" onClick={() => fileInput.current?.click()}>
            اختيار صور
          </Button>
          <Button leftIcon={<FiCamera />} variant="outline" colorScheme="orange" onClick={openCamera}>
            تصوير بالكاميرا
          </Button>
        </HStack>
      </Box>

      {items.length > 0 && (
        <>
          <HStack mt={4} mb={2} spacing={2} flexWrap="wrap">
            <Badge colorScheme="green" variant="subtle" px={2} py={1} borderRadius="md">
              {summary.ok} صفحة جاهزة
            </Badge>
            {summary.checking > 0 && (
              <Badge colorScheme="blue" variant="subtle" px={2} py={1} borderRadius="md">
                جاري فحص {summary.checking}
              </Badge>
            )}
            {summary.rejected > 0 && (
              <Badge colorScheme="red" variant="subtle" px={2} py={1} borderRadius="md">
                {summary.rejected} مرفوضة، استبدلها أو احذفها
              </Badge>
            )}
          </HStack>

          <SimpleGrid columns={{ base: 2, sm: 3, md: 4 }} spacing={3}>
            {items.map((it, index) => {
              const rejected = it.status === "rejected";
              return (
                <Box
                  key={it.id}
                  bg={cardBg}
                  borderRadius="lg"
                  border="2px solid"
                  borderColor={rejected ? "red.400" : it.status === "ok" ? "green.300" : "gray.200"}
                  overflow="hidden"
                  boxShadow="sm"
                >
                  <Box position="relative" cursor="zoom-in" onClick={() => setPreview(it)}>
                    <Image
                      src={it.previewUrl}
                      alt={`صفحة ${index + 1}`}
                      w="100%"
                      h={{ base: "150px", md: "170px" }}
                      objectFit="cover"
                      filter={rejected ? "grayscale(60%)" : undefined}
                    />
                    <Badge position="absolute" top={2} right={2} colorScheme="blackAlpha" variant="solid">
                      صفحة {index + 1}
                    </Badge>
                    <Flex
                      position="absolute"
                      top={2}
                      left={2}
                      boxSize="26px"
                      borderRadius="full"
                      align="center"
                      justify="center"
                      color="white"
                      bg={rejected ? "red.500" : it.status === "ok" ? "green.500" : "blue.500"}
                    >
                      {it.status === "checking" ? (
                        <Spinner size="xs" />
                      ) : (
                        <Icon as={rejected ? FiAlertTriangle : FiCheck} />
                      )}
                    </Flex>
                    <Icon
                      as={FiMaximize2}
                      position="absolute"
                      bottom={2}
                      left={2}
                      color="white"
                      filter="drop-shadow(0 1px 2px rgba(0,0,0,.7))"
                    />
                  </Box>
                  {rejected && (
                    <Box px={2} pt={2}>
                      {it.reasons.map((r) => (
                        <Text key={r} fontSize="xs" color="red.500" lineHeight="short" mb={1}>
                          {r}
                        </Text>
                      ))}
                    </Box>
                  )}
                  {it.status === "checking" && (
                    <Text fontSize="xs" color={muted} px={2} pt={2}>
                      جاري فحص وضوح الصورة...
                    </Text>
                  )}
                  <HStack justify="space-between" p={1}>
                    <HStack spacing={0}>
                      <Tooltip label="تقديم الصفحة">
                        <IconButton
                          size="sm"
                          variant="ghost"
                          icon={<FiChevronRight />}
                          aria-label="تقديم الصفحة"
                          isDisabled={index === 0}
                          onClick={() => move(index, -1)}
                        />
                      </Tooltip>
                      <Tooltip label="تأخير الصفحة">
                        <IconButton
                          size="sm"
                          variant="ghost"
                          icon={<FiChevronLeft />}
                          aria-label="تأخير الصفحة"
                          isDisabled={index === items.length - 1}
                          onClick={() => move(index, 1)}
                        />
                      </Tooltip>
                    </HStack>
                    <HStack spacing={0}>
                      <Tooltip label="استبدال الصورة">
                        <IconButton
                          size="sm"
                          variant="ghost"
                          colorScheme={rejected ? "orange" : "gray"}
                          icon={<FiRefreshCw />}
                          aria-label="استبدال الصورة"
                          onClick={() => {
                            replaceTarget.current = it.id;
                            replaceInput.current?.click();
                          }}
                        />
                      </Tooltip>
                      <Tooltip label="حذف">
                        <IconButton
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          icon={<FiTrash2 />}
                          aria-label="حذف الصورة"
                          onClick={() => remove(it.id)}
                        />
                      </Tooltip>
                    </HStack>
                  </HStack>
                </Box>
              );
            })}
            {items.length < maxFiles && (
              <Flex
                as="button"
                type="button"
                direction="column"
                align="center"
                justify="center"
                gap={2}
                minH="150px"
                border="2px dashed"
                borderColor={zoneBorder}
                borderRadius="lg"
                color="orange.500"
                _hover={{ bg: zoneBg }}
                onClick={() => fileInput.current?.click()}
              >
                <Icon as={FiPlus} boxSize={6} />
                <Text fontSize="sm" fontWeight="semibold">
                  إضافة صفحة
                </Text>
              </Flex>
            )}
          </SimpleGrid>
        </>
      )}

      <SahhliCameraModal
        isOpen={camera.isOpen}
        onClose={camera.onClose}
        onCapture={(file, prepared) => addFiles([file], prepared)}
      />

      <Modal isOpen={Boolean(preview)} onClose={() => setPreview(null)} size="4xl" isCentered>
        <ModalOverlay />
        <ModalContent dir="rtl" bg="transparent" boxShadow="none">
          <ModalCloseButton color="white" left={3} right="auto" />
          <ModalBody p={2}>
            {preview && (
              <Image src={preview.previewUrl} alt="" maxH="85vh" mx="auto" borderRadius="md" bg="white" />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}
