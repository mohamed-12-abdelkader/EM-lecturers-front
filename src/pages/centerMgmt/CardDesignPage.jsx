import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Icon,
  Image,
  Input,
  NumberInput,
  NumberInputField,
  Select,
  SimpleGrid,
  Spinner,
  Switch,
  Text,
  Textarea,
  useColorModeValue,
  useToast,
  VStack,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import {
  FaArrowDown,
  FaArrowUp,
  FaCloudUploadAlt,
  FaEye,
  FaEyeSlash,
  FaFilePdf,
  FaPlus,
  FaSave,
  FaTrash,
} from "react-icons/fa";
import CardCanvasField from "./components/CardCanvasField";
import {
  deleteCardDesign,
  fetchCardDesign,
  fetchStudents,
  saveCardDesign,
  apiErrorMessage,
} from "../../api/centerMgmtApi";
import { uploadCdnImage } from "../../api/ocrQuestionExtractionApi";
import {
  CARD_ASPECT,
  CARD_H_MM,
  CARD_W_MM,
  SAMPLE_STUDENTS,
  SUGGESTED_PX,
  checkAspectRatio,
  clampField,
  createDefaultLayout,
  FIELD_TYPES,
  uid,
} from "./utils/cardDesignDefaults";
import { exportDesignedStudentCardsPdf } from "./utils/exportDesignedStudentCardsPdf";
import { renderStudentCardCanvas } from "./utils/renderStudentCardCanvas";
import { studentCode, studentName } from "./centerMgmtUtils";

function token() {
  return localStorage.getItem("token") || "";
}

export default function CardDesignPage() {
  const toast = useToast();
  const fileRef = useRef(null);
  const stageRef = useRef(null);

  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.600", "gray.400");
  const panel = useColorModeValue("gray.50", "whiteAlpha.100");
  const stageBg = useColorModeValue("blackAlpha.50", "blackAlpha.400");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState({ current: 0, total: 0 });

  const [backgroundUrl, setBackgroundUrl] = useState("");
  const [bgMeta, setBgMeta] = useState({ w: SUGGESTED_PX.w, h: SUGGESTED_PX.h });
  const [aspectWarning, setAspectWarning] = useState(null);
  const [layout, setLayout] = useState(createDefaultLayout());
  const [cardsPerPage, setCardsPerPage] = useState(9);
  const [selectedId, setSelectedId] = useState(null);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [students, setStudents] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  /** { mode:'move'|'resize', id, startX, startY, origX, origY, origW, origH, stageW, stageH, ox?, oy? } */
  const [interact, setInteract] = useState(null);

  const selected = useMemo(
    () => layout.find((f) => f.id === selectedId) || null,
    [layout, selectedId],
  );

  const sampleStudent = SAMPLE_STUDENTS[sampleIndex % SAMPLE_STUDENTS.length];
  const activeLayout = useMemo(
    () => layout.filter((f) => f.enabled !== false),
    [layout],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [design, studentsRes] = await Promise.all([
        fetchCardDesign(),
        fetchStudents({ page: 1, limit: 1000 }).catch(() => ({ items: [] })),
      ]);
      if (design?.background_url) {
        setBackgroundUrl(design.background_url);
        setBgMeta({
          w: design.background_width_px || SUGGESTED_PX.w,
          h: design.background_height_px || SUGGESTED_PX.h,
        });
        setLayout(
          Array.isArray(design.layout_json) && design.layout_json.length
            ? design.layout_json.map((f) => {
                const next = clampField(f);
                // الباركود القديم بخلفية بيضاء كان يغطي التصميم ويختفي شكله
                if (
                  next.type === "barcode" &&
                  (!next.bgColor ||
                    String(next.bgColor).toLowerCase() === "#fff" ||
                    String(next.bgColor).toLowerCase() === "#ffffff")
                ) {
                  next.bgColor = null;
                }
                if (next.type === "barcode" && next.h < 10) next.h = 12;
                if (next.type === "barcode" && next.w < 20) next.w = 40;
                return next;
              })
            : createDefaultLayout(),
        );
        setCardsPerPage(design.cards_per_page || 9);
        setAspectWarning(null);
      }
      const items = studentsRes?.items || studentsRes?.students || [];
      setStudents(Array.isArray(items) ? items : []);
    } catch (err) {
      toast({
        title: "تعذر تحميل التصميم",
        description: apiErrorMessage(err),
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  // المعاينة = نفس محرك التصدير — أثناء السحب نؤجل إعادة الرسم لتقليل اللاج
  useEffect(() => {
    if (!backgroundUrl) {
      setPreviewUrl("");
      return undefined;
    }
    let cancelled = false;
    const delay = interact ? 120 : 0;
    const timer = window.setTimeout(async () => {
      try {
        const canvas = await renderStudentCardCanvas({
          design: {
            background_url: backgroundUrl,
            layout_json: layout,
          },
          student: sampleStudent,
          width: bgMeta.w || SUGGESTED_PX.w,
          height: bgMeta.h || SUGGESTED_PX.h,
        });
        if (!cancelled) setPreviewUrl(canvas.toDataURL("image/png"));
      } catch {
        if (!cancelled) setPreviewUrl(backgroundUrl);
      }
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [backgroundUrl, layout, sampleStudent, bgMeta, interact]);

  const updateField = (id, patch) => {
    setLayout((prev) =>
      prev.map((f) => (f.id === id ? clampField({ ...f, ...patch }) : f)),
    );
  };

  const addField = (type) => {
    const meta = FIELD_TYPES.find((f) => f.type === type);
    const next = clampField({
      id: uid(type),
      type,
      x: 10,
      y: 10,
      w: type === "qr" || type === "barcode" ? 28 : 50,
      h: type === "qr" ? 40 : type === "barcode" ? 14 : 12,
      fontSize: type === "code" ? 18 : 14,
      color: "#1A365D",
      align: "right",
      fontFamily: "Tahoma",
      fontWeight: type === "name" || type === "code" ? "bold" : "normal",
      bgColor: type === "qr" ? "#FFFFFF" : null,
      label: type === "label" ? meta?.label || "نص" : null,
      maxChars: 30,
      enabled: true,
    });
    setLayout((prev) => [...prev, next]);
    setSelectedId(next.id);
  };

  const removeField = (id) => {
    setLayout((prev) => prev.filter((f) => f.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const toggleFieldEnabled = (id) => {
    setLayout((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, enabled: f.enabled === false } : f,
      ),
    );
  };

  const moveField = (id, dir) => {
    setLayout((prev) => {
      const idx = prev.findIndex((f) => f.id === id);
      if (idx < 0) return prev;
      const next = [...prev];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const onPickFile = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      toast({ title: "الصيغة المسموحة PNG أو JPG", status: "warning" });
      return;
    }
    setUploading(true);
    try {
      const dims = await new Promise((resolve, reject) => {
        const img = new window.Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          resolve({ w: img.naturalWidth, h: img.naturalHeight, url });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("تعذر قراءة الصورة"));
        };
        img.src = url;
      });

      const check = checkAspectRatio(dims.w, dims.h);
      setAspectWarning(
        check.ok
          ? null
          : `نسبة الأبعاد الحالية ${check.ratio.toFixed(3)} بينما المطلوب ≈ ${CARD_ASPECT.toFixed(3)}. يمكنك المتابعة مع المعاينة أو تعديل الصورة.`,
      );

      const uploaded = await uploadCdnImage(file, token());
      URL.revokeObjectURL(dims.url);
      setBackgroundUrl(uploaded);
      setBgMeta({ w: dims.w, h: dims.h });
      if (!layout.length) setLayout(createDefaultLayout());
      toast({ title: "تم رفع التصميم", status: "success", duration: 2000 });
    } catch (err) {
      toast({
        title: "فشل رفع الصورة",
        description: apiErrorMessage(err, err?.message),
        status: "error",
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!backgroundUrl) {
      toast({ title: "ارفع صورة التصميم أولاً", status: "warning" });
      return;
    }
    setSaving(true);
    try {
      await saveCardDesign({
        background_url: backgroundUrl,
        background_width_px: bgMeta.w,
        background_height_px: bgMeta.h,
        aspect_ratio: bgMeta.w && bgMeta.h ? bgMeta.w / bgMeta.h : CARD_ASPECT,
        layout_json: layout.map(clampField),
        cards_per_page: cardsPerPage,
      });
      toast({ title: "تم حفظ واعتماد التصميم", status: "success" });
    } catch (err) {
      toast({
        title: "فشل الحفظ",
        description: apiErrorMessage(err),
        status: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDesign = async () => {
    try {
      await deleteCardDesign();
      setBackgroundUrl("");
      setLayout(createDefaultLayout());
      setPreviewUrl("");
      toast({ title: "تم حذف التصميم", status: "info" });
    } catch (err) {
      toast({
        title: "تعذر الحذف",
        description: apiErrorMessage(err),
        status: "error",
      });
    }
  };

  const studentsForExport = useMemo(() => {
    if (!selectedStudentIds.length) return students;
    const set = new Set(selectedStudentIds.map(String));
    return students.filter((s) => set.has(String(s.id)));
  }, [students, selectedStudentIds]);

  const handleExport = async (mode) => {
    if (!backgroundUrl) {
      toast({ title: "احفظ التصميم أولاً", status: "warning" });
      return;
    }
    let list = studentsForExport;
    if (mode === "all") list = students;
    if (mode === "selected") list = studentsForExport;
    if (!list.length) {
      toast({ title: "لا يوجد طلاب للتصدير", status: "warning" });
      return;
    }
    setExporting(true);
    setExportProgress({ current: 0, total: list.length });
    try {
      await exportDesignedStudentCardsPdf({
        design: {
          background_url: backgroundUrl,
          background_width_px: bgMeta.w,
          background_height_px: bgMeta.h,
          layout_json: layout,
          cards_per_page: cardsPerPage,
        },
        students: list,
        cardsPerPage,
        onProgress: (current, total) => setExportProgress({ current, total }),
        fileName: `كروت-سنتر-${list.length}`,
      });
      toast({
        title: "تم تنزيل PDF",
        description: `${list.length} كارت`,
        status: "success",
      });
    } catch (err) {
      toast({
        title: "فشل التصدير",
        description: err?.message || apiErrorMessage(err),
        status: "error",
      });
    } finally {
      setExporting(false);
      setExportProgress({ current: 0, total: 0 });
    }
  };

  const beginMove = (e, field) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    setInteract({
      mode: "move",
      id: field.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: field.x,
      origY: field.y,
      origW: field.w,
      origH: field.h,
      stageW: rect.width,
      stageH: rect.height,
    });
  };

  const beginResize = (e, field, handle) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    setInteract({
      mode: "resize",
      id: field.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: field.x,
      origY: field.y,
      origW: field.w,
      origH: field.h,
      stageW: rect.width,
      stageH: rect.height,
      ox: handle.ox,
      oy: handle.oy,
    });
  };

  useEffect(() => {
    if (!interact) return undefined;
    const onMove = (e) => {
      const dx = ((e.clientX - interact.startX) / interact.stageW) * 100;
      const dy = ((e.clientY - interact.startY) / interact.stageH) * 100;

      if (interact.mode === "move") {
        setLayout((prev) =>
          prev.map((f) =>
            f.id === interact.id
              ? clampField({
                  ...f,
                  x: interact.origX + dx,
                  y: interact.origY + dy,
                })
              : f,
          ),
        );
        return;
      }

      // resize — ox/oy: -1 يمسك الطرف الأيسر/الأعلى، 1 الطرف الأيمن/الأسفل
      let nextX = interact.origX;
      let nextY = interact.origY;
      let nextW = interact.origW;
      let nextH = interact.origH;

      if (interact.ox === 1) nextW = interact.origW + dx;
      if (interact.ox === -1) {
        nextX = interact.origX + dx;
        nextW = interact.origW - dx;
      }
      if (interact.oy === 1) nextH = interact.origH + dy;
      if (interact.oy === -1) {
        nextY = interact.origY + dy;
        nextH = interact.origH - dy;
      }

      setLayout((prev) =>
        prev.map((f) =>
          f.id === interact.id
            ? clampField({ ...f, x: nextX, y: nextY, w: nextW, h: nextH })
            : f,
        ),
      );
    };
    const onUp = () => setInteract(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [interact]);

  if (loading) {
    return (
      <Flex minH="50vh" align="center" justify="center">
        <Spinner size="lg" color="blue.500" />
      </Flex>
    );
  }

  return (
    <Box dir="rtl">
      <Flex
        justify="space-between"
        align={{ base: "stretch", md: "center" }}
        gap={3}
        mb={5}
        flexDir={{ base: "column", md: "row" }}
      >
        <Box>
          <Heading size="md">تصميم كارت السنتر</Heading>
          <Text fontSize="sm" color={muted} mt={1}>
            ارفع تصميمك (85.6×54 مم ≈ {SUGGESTED_PX.w}×{SUGGESTED_PX.h}px) ثم ضع بيانات
            الطالب بالسحب، واعتمد التصميم للتصدير.
          </Text>
        </Box>
        <HStack spacing={2} flexWrap="wrap">
          <Button
            leftIcon={<FaCloudUploadAlt />}
            variant="outline"
            onClick={() => fileRef.current?.click()}
            isLoading={uploading}
          >
            رفع التصميم
          </Button>
          <Input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            display="none"
            onChange={(e) => onPickFile(e.target.files?.[0])}
          />
          <Button
            leftIcon={<FaSave />}
            colorScheme="blue"
            onClick={handleSave}
            isLoading={saving}
            isDisabled={!backgroundUrl}
          >
            حفظ واعتماد
          </Button>
        </HStack>
      </Flex>

      <Alert status="info" borderRadius="xl" mb={4} fontSize="sm">
        <AlertIcon />
        الأبعاد المطلوبة: عرض {CARD_W_MM} مم × ارتفاع {CARD_H_MM} مم — نسبة ≈{" "}
        {CARD_ASPECT.toFixed(3)}:1 — دقة مقترحة {SUGGESTED_PX.w}×{SUGGESTED_PX.h}px @ 300DPI.
      </Alert>

      {aspectWarning ? (
        <Alert status="warning" borderRadius="xl" mb={4} fontSize="sm">
          <AlertIcon />
          {aspectWarning}
        </Alert>
      ) : null}

      <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={4}>
        <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="2xl" p={4}>
          <Flex justify="space-between" align="center" mb={3} gap={2} flexWrap="wrap">
            <Text fontWeight="800">محرر الكانفا</Text>
            <HStack spacing={2} flexWrap="wrap">
              <Button
                size="xs"
                variant="ghost"
                onClick={() =>
                  setSampleIndex((i) => (i + SAMPLE_STUDENTS.length - 1) % SAMPLE_STUDENTS.length)
                }
              >
                طالب سابق
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={() => setSampleIndex((i) => (i + 1) % SAMPLE_STUDENTS.length)}
              >
                طالب آخر
              </Button>
              <Badge colorScheme="green" borderRadius="md">
                المعاينة = التصدير ({activeLayout.length} عنصر)
              </Badge>
            </HStack>
          </Flex>

          <Box
            w="100%"
            maxW="720px"
            mx="auto"
            borderWidth="1px"
            borderColor={border}
            borderRadius="xl"
            overflow="visible"
            bg={stageBg}
          >
            <Box
              ref={stageRef}
              position="relative"
              w="100%"
              borderRadius="xl"
              overflow="visible"
              sx={{
                aspectRatio: `${
                  bgMeta.w && bgMeta.h ? bgMeta.w / bgMeta.h : CARD_ASPECT
                }`,
              }}
              onClick={() => setSelectedId(null)}
            >
              <Box
                position="absolute"
                inset={0}
                borderRadius="xl"
                overflow="hidden"
                pointerEvents="none"
              >
                {backgroundUrl ? (
                  <Image
                    src={previewUrl || backgroundUrl}
                    alt="معاينة الكارت"
                    w="100%"
                    h="100%"
                    objectFit="fill"
                    userSelect="none"
                    draggable={false}
                  />
                ) : (
                  <Flex h="100%" minH="220px" align="center" justify="center" p={6}>
                    <VStack spacing={2} color={muted}>
                      <Icon as={FaCloudUploadAlt} boxSize={8} />
                      <Text fontSize="sm" textAlign="center">
                        ارفع صورة تصميم الكارت للبدء
                      </Text>
                    </VStack>
                  </Flex>
                )}
              </Box>

              {backgroundUrl
                ? layout.map((f) => (
                    <CardCanvasField
                      key={f.id}
                      field={f}
                      selected={selectedId === f.id}
                      onSelect={setSelectedId}
                      onMoveStart={beginMove}
                      onResizeStart={beginResize}
                      onDelete={removeField}
                      onToggleEnabled={toggleFieldEnabled}
                    />
                  ))
                : null}
            </Box>
          </Box>

          <Text fontSize="xs" color={muted} mt={3} textAlign="center">
            اللي بتتشافه هنا هو نفس نتيجة التصدير. اسحب للتحريك · المربعات للحجم · إظهار/إخفاء أو
            حذف من شريط العنصر.
          </Text>
        </Box>

        <VStack align="stretch" spacing={4}>
          <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="2xl" p={4}>
            <Text fontWeight="800" mb={3}>
              الحقول
            </Text>
            <Wrap mb={3}>
              {FIELD_TYPES.map((t) => (
                <WrapItem key={t.type}>
                  <Button
                    size="sm"
                    leftIcon={<FaPlus />}
                    variant="outline"
                    onClick={() => addField(t.type)}
                    isDisabled={!backgroundUrl}
                  >
                    {t.label}
                  </Button>
                </WrapItem>
              ))}
            </Wrap>

            <VStack align="stretch" spacing={2} maxH="260px" overflowY="auto">
              {layout.map((f, index) => {
                const enabled = f.enabled !== false;
                return (
                  <Flex
                    key={f.id}
                    align="center"
                    gap={2}
                    p={2}
                    bg={selectedId === f.id ? panel : "transparent"}
                    borderRadius="lg"
                    borderWidth="1px"
                    borderColor={selectedId === f.id ? "orange.300" : border}
                    cursor="pointer"
                    opacity={enabled ? 1 : 0.55}
                    onClick={() => setSelectedId(f.id)}
                  >
                    <Badge colorScheme={enabled ? "blue" : "gray"}>{index + 1}</Badge>
                    <Box flex="1" minW={0}>
                      <Text fontSize="sm" fontWeight="700" noOfLines={1}>
                        {FIELD_TYPES.find((t) => t.type === f.type)?.label || f.type}
                      </Text>
                      <Text fontSize="10px" color={muted}>
                        {enabled ? "ظاهر في التصدير" : "مخفي من التصدير"}
                      </Text>
                    </Box>
                    <Switch
                      size="sm"
                      colorScheme="blue"
                      isChecked={enabled}
                      onChange={() => toggleFieldEnabled(f.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <IconButtonLite
                      icon={enabled ? FaEye : FaEyeSlash}
                      onClick={() => toggleFieldEnabled(f.id)}
                      label={enabled ? "إخفاء" : "إظهار"}
                    />
                    <IconButtonLite
                      icon={FaArrowUp}
                      onClick={() => moveField(f.id, -1)}
                      label="أعلى"
                    />
                    <IconButtonLite
                      icon={FaArrowDown}
                      onClick={() => moveField(f.id, 1)}
                      label="أسفل"
                    />
                    <IconButtonLite
                      icon={FaTrash}
                      onClick={() => removeField(f.id)}
                      label="حذف"
                      color="red.500"
                    />
                  </Flex>
                );
              })}
            </VStack>
          </Box>

          {selected ? (
            <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="2xl" p={4}>
              <Flex justify="space-between" align="center" mb={3} gap={2}>
                <Text fontWeight="800">خصائص العنصر</Text>
                <HStack>
                  <Button
                    size="xs"
                    variant="outline"
                    leftIcon={<Icon as={selected.enabled === false ? FaEye : FaEyeSlash} />}
                    onClick={() => toggleFieldEnabled(selected.id)}
                  >
                    {selected.enabled === false ? "إظهار" : "إخفاء"}
                  </Button>
                  <Button
                    size="xs"
                    colorScheme="red"
                    variant="outline"
                    leftIcon={<Icon as={FaTrash} />}
                    onClick={() => removeField(selected.id)}
                  >
                    حذف
                  </Button>
                </HStack>
              </Flex>
              <SimpleGrid columns={2} spacing={3}>
                <PctInput
                  label="X %"
                  value={selected.x}
                  onChange={(v) => updateField(selected.id, { x: v })}
                />
                <PctInput
                  label="Y %"
                  value={selected.y}
                  onChange={(v) => updateField(selected.id, { y: v })}
                />
                <PctInput
                  label="العرض %"
                  value={selected.w}
                  onChange={(v) => updateField(selected.id, { w: v })}
                />
                <PctInput
                  label="الارتفاع %"
                  value={selected.h}
                  onChange={(v) => updateField(selected.id, { h: v })}
                />
                {selected.type !== "qr" && selected.type !== "barcode" ? (
                  <>
                    <FormControl>
                      <FormLabel fontSize="xs">حجم الخط</FormLabel>
                      <NumberInput
                        size="sm"
                        value={selected.fontSize || 14}
                        min={6}
                        max={72}
                        onChange={(_, n) =>
                          updateField(selected.id, { fontSize: Number.isFinite(n) ? n : 14 })
                        }
                      >
                        <NumberInputField />
                      </NumberInput>
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="xs">اللون</FormLabel>
                      <Input
                        type="color"
                        size="sm"
                        value={selected.color || "#1A365D"}
                        onChange={(e) => updateField(selected.id, { color: e.target.value })}
                      />
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="xs">المحاذاة</FormLabel>
                      <Select
                        size="sm"
                        value={selected.align || "right"}
                        onChange={(e) => updateField(selected.id, { align: e.target.value })}
                      >
                        <option value="right">يمين</option>
                        <option value="center">وسط</option>
                        <option value="left">يسار</option>
                      </Select>
                    </FormControl>
                    <FormControl>
                      <FormLabel fontSize="xs">الوزن</FormLabel>
                      <Select
                        size="sm"
                        value={selected.fontWeight || "normal"}
                        onChange={(e) =>
                          updateField(selected.id, { fontWeight: e.target.value })
                        }
                      >
                        <option value="normal">عادي</option>
                        <option value="bold">عريض</option>
                      </Select>
                    </FormControl>
                  </>
                ) : null}
                <FormControl>
                  <FormLabel fontSize="xs">خلفية العنصر</FormLabel>
                  <HStack>
                    <Input
                      type="color"
                      size="sm"
                      value={selected.bgColor || "#ffffff"}
                      onChange={(e) => updateField(selected.id, { bgColor: e.target.value })}
                    />
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => updateField(selected.id, { bgColor: null })}
                    >
                      بدون
                    </Button>
                  </HStack>
                </FormControl>
                {selected.type === "label" ? (
                  <FormControl gridColumn="1 / -1">
                    <FormLabel fontSize="xs">النص الثابت</FormLabel>
                    <Textarea
                      size="sm"
                      value={selected.label || ""}
                      onChange={(e) => updateField(selected.id, { label: e.target.value })}
                    />
                  </FormControl>
                ) : null}
              </SimpleGrid>
            </Box>
          ) : null}

          <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="2xl" p={4}>
            <Text fontWeight="800" mb={3}>
              تصدير كروت الطلاب
            </Text>
            <FormControl mb={3} maxW="240px">
              <FormLabel fontSize="xs">عدد الكروت في الصفحة</FormLabel>
              <Select
                size="sm"
                value={cardsPerPage}
                onChange={(e) => setCardsPerPage(Number(e.target.value))}
              >
                <option value={9}>9 — يملأ الصفحة (موصى به)</option>
                <option value={12}>12 — أصغر قليلاً</option>
                <option value={6}>6</option>
                <option value={4}>4</option>
                <option value={2}>2</option>
                <option value={1}>1</option>
                <option value={8}>8</option>
              </Select>
            </FormControl>

            <Text fontSize="xs" color={muted} mb={2}>
              اختر طلاباً للتصدير (اتركه فارغاً = المحدد أدناه / الكل من الزر):
            </Text>
            <Box
              maxH="160px"
              overflowY="auto"
              borderWidth="1px"
              borderColor={border}
              borderRadius="lg"
              p={2}
              mb={3}
            >
              {students.length ? (
                students.map((s) => {
                  const id = String(s.id);
                  const checked = selectedStudentIds.includes(id);
                  return (
                    <Flex key={id} align="center" gap={2} py={1}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setSelectedStudentIds((prev) =>
                            e.target.checked
                              ? [...prev, id]
                              : prev.filter((x) => x !== id),
                          );
                        }}
                      />
                      <Text fontSize="sm" noOfLines={1}>
                        {studentName(s)} — {studentCode(s)}
                      </Text>
                    </Flex>
                  );
                })
              ) : (
                <Text fontSize="sm" color={muted}>
                  لا يوجد طلاب في السنتر بعد.
                </Text>
              )}
            </Box>

            <HStack spacing={2} flexWrap="wrap">
              <Button
                leftIcon={<FaFilePdf />}
                colorScheme="blue"
                size="sm"
                onClick={() => handleExport("selected")}
                isLoading={exporting}
                isDisabled={!backgroundUrl}
              >
                تصدير المحدد
                {selectedStudentIds.length ? ` (${selectedStudentIds.length})` : ""}
              </Button>
              <Button
                leftIcon={<FaFilePdf />}
                variant="outline"
                size="sm"
                onClick={() => handleExport("all")}
                isLoading={exporting}
                isDisabled={!backgroundUrl || !students.length}
              >
                تصدير الكل ({students.length})
              </Button>
              <Button
                leftIcon={<FaTrash />}
                variant="ghost"
                size="sm"
                colorScheme="red"
                onClick={handleDeleteDesign}
                isDisabled={!backgroundUrl}
              >
                حذف التصميم
              </Button>
            </HStack>
            {exporting ? (
              <Text fontSize="xs" color={muted} mt={2}>
                جاري التصدير… {exportProgress.current}/{exportProgress.total}
              </Text>
            ) : null}
          </Box>
        </VStack>
      </SimpleGrid>
    </Box>
  );
}

function PctInput({ label, value, onChange }) {
  return (
    <FormControl>
      <FormLabel fontSize="xs">{label}</FormLabel>
      <NumberInput
        size="sm"
        value={Number(value) || 0}
        min={0}
        max={100}
        step={0.5}
        onChange={(_, n) => onChange(Number.isFinite(n) ? n : 0)}
      >
        <NumberInputField />
      </NumberInput>
    </FormControl>
  );
}

function IconButtonLite({ icon, onClick, label, color }) {
  return (
    <Button
      aria-label={label}
      size="xs"
      variant="ghost"
      color={color}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
    >
      <Icon as={icon} />
    </Button>
  );
}
