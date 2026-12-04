import React, { useRef, useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Text,
  Badge,
  Image,
  Button,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  IconButton,
  Flex,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { FaCopy, FaPlus, FaTrash, FaUpload } from "react-icons/fa";
import {
  choiceHasContent,
  getChoiceLetter,
  MCQ_CHOICE_MAX,
  MCQ_CHOICE_MIN,
  REVIEW_REASON_LABELS,
  uploadCdnImage,
} from "../../api/ocrQuestionExtractionApi";
import ExtractionMathPreview from "./ExtractionMathPreview";
import FormattedQuestionText from "./FormattedQuestionText";

const QUESTION_KIND_LABELS = {
  text: "نص فقط",
  image: "صورة كاملة",
  mixed: "نص + صورة",
};

const BLOCK_ROLE_META = {
  intro: { label: "تمهيد", color: "green" },
  stimulus: { label: "المرجع / البيت", color: "red" },
  prompt: { label: "نص السؤال", color: "blue" },
};

/**
 * بطاقة مراجعة سؤال مستخرج — تدعم 2–5 اختيارات + display_blocks حسب API الاستخراج
 */
export default function ExtractionDraftQuestionCard({
  draft,
  index,
  accentScheme = "purple",
  availablePassages = [],
  onUpdate,
  onRemove,
  /** عدد النقاط الشقيقة (نفس السؤال متعدد النقاط) التي بلا صورة */
  familyTargetCount = 0,
  onCopyImagesToFamily,
}) {
  const toast = useToast();
  const imageInputRef = useRef(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const questionPanelBg = useColorModeValue("gray.50", "gray.900");
  const optionBg = useColorModeValue("white", "gray.800");
  const optionHoverBg = useColorModeValue(`${accentScheme}.50`, "whiteAlpha.100");
  const correctBg = useColorModeValue("green.50", "green.900");
  const correctBorder = useColorModeValue("green.400", "green.500");
  const selectedBorder = useColorModeValue(`${accentScheme}.400`, `${accentScheme}.300`);
  const muted = useColorModeValue("gray.500", "gray.400");
  const textColor = useColorModeValue("gray.800", "gray.100");
  const letterBg = useColorModeValue(`${accentScheme}.500`, `${accentScheme}.400`);
  const inputBg = useColorModeValue("white", "gray.700");

  const choices = Array.isArray(draft.choices) ? draft.choices : [];
  const choiceImages = Array.isArray(draft.choiceImages) ? draft.choiceImages : [];
  const isChoice = draft.question_type === "choice";
  const canAddChoice = choices.length < MCQ_CHOICE_MAX;
  const canRemoveChoice = choices.length > MCQ_CHOICE_MIN;
  const displayBlocks = Array.isArray(draft.display_blocks) ? draft.display_blocks : [];
  const verses = Array.isArray(draft.verses) ? draft.verses : [];

  const letterFor = (cIdx) =>
    draft.optionLabels?.[cIdx] || getChoiceLetter(cIdx, "ar");

  const choiceImageUrl = (cIdx) => {
    const img = choiceImages[cIdx];
    if (!img) return null;
    if (typeof img === "string") return img;
    return img.image_url || img.url || null;
  };

  const patch = (data) => onUpdate(draft.id, data);

  const hasQuestionImage = Boolean(
    draft.image_url || draft.questionImages?.some((img) => img?.image_url),
  );

  const handleReplaceImage = async (event) => {
    const file = event.target.files?.[0];
    if (event.target) event.target.value = "";
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      toast({ title: "اختر ملف صورة", status: "error", duration: 3000, isClosable: true });
      return;
    }
    setIsUploadingImage(true);
    try {
      const token = localStorage.getItem("token");
      const url = await uploadCdnImage(file, token);
      patch({
        image_url: url,
        imageDescription: "",
        questionImages: [
          { image_id: `manual-${draft.id}`, image_url: url, image_type: "question_figure" },
        ],
      });
      toast({ title: "تم استبدال الصورة", status: "success", duration: 2500, isClosable: true });
    } catch (error) {
      toast({
        title: "تعذر رفع الصورة",
        description: error?.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsUploadingImage(false);
    }
  };

  const setChoiceAt = (cIdx, value) => {
    const next = [...choices];
    const oldVal = next[cIdx];
    next[cIdx] = value;
    const update = { choices: next };
    if (draft.answer === oldVal) update.answer = value;
    patch(update);
  };

  const addChoice = () => {
    if (!canAddChoice) return;
    const nextLabels = [...(draft.optionLabels || [])];
    nextLabels[choices.length] = getChoiceLetter(choices.length, "ar");
    patch({
      choices: [...choices, ""],
      choiceImages: [...choiceImages, null],
      optionLabels: nextLabels,
    });
  };

  const removeChoice = (cIdx) => {
    if (!canRemoveChoice) return;
    const removed = choices[cIdx];
    const next = choices.filter((_, i) => i !== cIdx);
    const nextImages = choiceImages.filter((_, i) => i !== cIdx);
    const nextLabels = (draft.optionLabels || []).filter((_, i) => i !== cIdx);
    const update = {
      choices: next,
      choiceImages: nextImages,
      optionLabels: nextLabels,
    };
    if (Number.isInteger(draft.correctAnswerIndex)) {
      if (draft.correctAnswerIndex === cIdx) {
        update.correctAnswerIndex = null;
        update.answer = "";
      } else if (draft.correctAnswerIndex > cIdx) {
        update.correctAnswerIndex = draft.correctAnswerIndex - 1;
      }
    }
    if (draft.answer === removed) {
      update.answer = "";
      update.correctAnswerIndex = null;
    }
    patch(update);
  };

  const selectCorrect = (cIdx) => {
    if (!choiceHasContent(choices[cIdx], choiceImages[cIdx])) return;
    patch({
      correctAnswerIndex: cIdx,
      answer: choices[cIdx] || "",
      answerInferred: false,
    });
  };

  return (
    <Box
      p={{ base: 3, md: 5 }}
      borderRadius="2xl"
      borderWidth="1px"
      borderColor={borderColor}
      bg={cardBg}
      boxShadow="sm"
    >
      <Flex justify="space-between" align="center" mb={4} gap={2} flexWrap="wrap">
        <HStack spacing={2} flexWrap="wrap">
          <Badge colorScheme={accentScheme} borderRadius="full" px={3} py={1} fontSize="sm">
            سؤال {index + 1}
          </Badge>
          {draft.source_number != null && (
            <Badge variant="subtle" colorScheme="gray" borderRadius="full">
              المصدر: {draft.source_number}
            </Badge>
          )}
          {isChoice && (
            <Badge variant="subtle" colorScheme="blue" borderRadius="full">
              {choices.length} اختيارات
            </Badge>
          )}
          {draft.passage_id && (
            <Badge colorScheme="blue" variant="subtle" borderRadius="full">
              سؤال قطعة
            </Badge>
          )}
          {Array.isArray(availablePassages) && availablePassages.length > 0 && (
            <FormControl maxW="220px">
              <Select
                size="sm"
                value={draft.passage_id || ""}
                onChange={(e) => {
                  const nextId = e.target.value || null;
                  const linked = availablePassages.find((p) => p.passage_id === nextId);
                  patch({
                    passage_id: nextId,
                    passage_text: linked?.content || null,
                    passage_title: linked?.title || null,
                  });
                }}
                bg={inputBg}
              >
                <option value="">مستقل (بدون قطعة)</option>
                {availablePassages.map((passage, pIdx) => (
                  <option key={passage.passage_id || pIdx} value={passage.passage_id}>
                    قطعة {pIdx + 1}
                    {passage.title ? ` — ${passage.title}` : ""}
                  </option>
                ))}
              </Select>
            </FormControl>
          )}
          {draft.poetry && (
            <Badge colorScheme="pink" variant="subtle" borderRadius="full">
              شعر
            </Badge>
          )}
          {draft.score != null && (
            <Badge colorScheme="teal" variant="subtle" borderRadius="full">
              {draft.score} درجة
            </Badge>
          )}
          {draft.answerInferred && (
            <Badge colorScheme="orange" fontSize="xs" borderRadius="full">
              إجابة مُستنتجة
            </Badge>
          )}
          {draft.question_type === "text_with_image" && (
            <Badge colorScheme="cyan" fontSize="xs" borderRadius="full">
              سؤال بصورة
            </Badge>
          )}
          {draft.question_kind && (
            <Badge
              variant="outline"
              colorScheme={draft.question_kind === "text" ? "gray" : draft.question_kind === "image" ? "cyan" : "purple"}
              fontSize="xs"
              borderRadius="full"
            >
              {QUESTION_KIND_LABELS[draft.question_kind] || draft.question_kind}
            </Badge>
          )}
          {draft.needs_review && (
            <Badge colorScheme="red" fontSize="xs" borderRadius="full">
              يحتاج مراجعة
            </Badge>
          )}
        </HStack>
        <IconButton
          icon={<FaTrash />}
          aria-label="حذف"
          size="sm"
          colorScheme="red"
          variant="ghost"
          onClick={() => onRemove(draft.id)}
        />
      </Flex>

      {draft.needs_review && Array.isArray(draft.review_reasons) && draft.review_reasons.length > 0 && (
        <Box mb={3} p={3} borderRadius="lg" borderWidth="1px" borderColor="red.300" bg="red.50">
          <Text fontSize="xs" fontWeight="bold" color="red.700" mb={1}>
            أسباب المراجعة (لم يتم تعديل المحتوى تلقائياً):
          </Text>
          <Text fontSize="xs" color="red.800">
            {draft.review_reasons.map((r) => REVIEW_REASON_LABELS[r] || r).join(" · ")}
          </Text>
        </Box>
      )}

      <FormControl mb={3}>
        <FormLabel fontSize="sm" fontWeight="semibold">
          نوع السؤال
        </FormLabel>
        <Select
          value={draft.question_type}
          onChange={(e) => {
            const type = e.target.value;
            patch({
              question_type: type,
              choices:
                type === "choice"
                  ? choices.length >= MCQ_CHOICE_MIN
                    ? choices
                    : ["", "", "", ""]
                  : ["", "", "", ""],
              optionLabels:
                type === "choice"
                  ? draft.optionLabels?.length
                    ? draft.optionLabels
                    : ["أ", "ب", "ج", "د"]
                  : ["أ", "ب", "ج", "د"],
              answer: type === "choice" ? draft.answer : "",
              correctAnswerIndex: type === "choice" ? draft.correctAnswerIndex : null,
            });
          }}
          dir="rtl"
          borderRadius="xl"
        >
          <option value="choice">اختيار من متعدد (2–5 خيارات)</option>
          <option value="text_with_image">سؤال بصورة (بدون اختيارات)</option>
          <option value="text">نص فقط</option>
        </Select>
      </FormControl>

      {displayBlocks.length > 0 && (
        <VStack align="stretch" spacing={2} mb={4}>
          <Text fontSize="xs" fontWeight="bold" color={muted}>
            أجزاء السؤال المستخرجة
          </Text>
          {displayBlocks.map((block, bi) => {
            const meta = BLOCK_ROLE_META[block.role] || {
              label: block.role,
              color: "gray",
            };
            return (
              <Box
                key={`${draft.id}-block-${bi}`}
                p={3}
                borderRadius="xl"
                borderWidth="1px"
                borderColor={`${meta.color}.200`}
                bg={`${meta.color}.50`}
                _dark={{ bg: "whiteAlpha.100", borderColor: `${meta.color}.400` }}
              >
                <Badge colorScheme={meta.color} mb={2} fontSize="xs">
                  {meta.label}
                </Badge>
                <Box dir="auto" whiteSpace="pre-wrap">
                  <FormattedQuestionText
                    value={block.text}
                    fontSize="md"
                    lineHeight="1.85"
                  />
                </Box>
              </Box>
            );
          })}
        </VStack>
      )}

      {verses.length > 0 && displayBlocks.length === 0 && (
        <VStack align="stretch" spacing={2} mb={4}>
          <Text fontSize="xs" fontWeight="bold" color={muted}>
            أبيات الشعر
          </Text>
          {verses.map((verse, vi) => (
            <Box
              key={`${draft.id}-verse-${vi}`}
              p={3}
              borderRadius="xl"
              bg={questionPanelBg}
              borderWidth="1px"
              borderColor={borderColor}
            >
              <FormattedQuestionText
                value={`${verse.firstHemistich} . : ${verse.secondHemistich}`}
                fontSize="md"
                lineHeight="1.9"
              />
            </Box>
          ))}
        </VStack>
      )}

      <Box
        mb={4}
        p={{ base: 3, md: 4 }}
        borderRadius="xl"
        bg={questionPanelBg}
        borderWidth="1px"
        borderColor={borderColor}
      >
        <Text fontSize="xs" fontWeight="bold" color={muted} mb={2}>
          نص السؤال (للحفظ)
        </Text>
        {draft.question_text?.trim() ? (
          <Box
            dir="auto"
            fontSize={{ base: "md", md: "lg" }}
            fontWeight="semibold"
            color={textColor}
            lineHeight="1.85"
            whiteSpace="pre-wrap"
            wordBreak="break-word"
          >
            <FormattedQuestionText
              value={draft.question_text}
              fontSize="inherit"
              lineHeight="inherit"
              color="inherit"
            />
          </Box>
        ) : (
          <Text fontSize="sm" color={muted}>
            لا يوجد نص بعد — عدّل الحقل بالأسفل
          </Text>
        )}
      </Box>

      <FormControl mb={4}>
        <FormLabel fontSize="sm" fontWeight="semibold">
          تعديل نص السؤال
        </FormLabel>
        <Textarea
          value={draft.question_text}
          onChange={(e) => patch({ question_text: e.target.value })}
          rows={3}
          dir="auto"
          fontSize="md"
          lineHeight="1.8"
          borderRadius="xl"
          placeholder="اكتب أو صحّح نص السؤال هنا"
        />
        <ExtractionMathPreview value={draft.question_text} />
      </FormControl>

      <FormControl mb={4}>
        <FormLabel fontSize="sm" fontWeight="semibold">
          صور السؤال المستخرجة (اختياري)
        </FormLabel>
        {draft.questionImages?.length > 0 ? (
          <VStack align="stretch" spacing={3}>
            {draft.questionImages.map((image, imageIndex) => (
              <Box key={image.image_id || image.image_url || imageIndex}>
                <Image
                  src={image.image_url}
                  alt={image.short_description || `صورة السؤال ${index + 1}`}
                  maxH="180px"
                  objectFit="contain"
                  borderRadius="lg"
                  borderWidth="1px"
                  borderColor={borderColor}
                  bg="gray.50"
                />
                {image.short_description && (
                  <Text fontSize="sm" color={muted} mt={1}>
                    {image.short_description}
                  </Text>
                )}
              </Box>
            ))}
            <Button
              size="sm"
              colorScheme="red"
              variant="ghost"
              alignSelf="flex-start"
              onClick={() =>
                patch({
                  image_url: null,
                  imageDescription: "",
                  questionImages: [],
                })
              }
            >
              إزالة الصور
            </Button>
          </VStack>
        ) : draft.image_url ? (
          <VStack align="stretch" spacing={2}>
            <Image
              src={draft.image_url}
              alt={`صورة السؤال ${index + 1}`}
              maxH="160px"
              objectFit="contain"
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
              bg="gray.50"
            />
            {draft.imageDescription && (
              <Text fontSize="sm" color={muted}>
                {draft.imageDescription}
              </Text>
            )}
            <Button
              size="sm"
              colorScheme="red"
              variant="ghost"
              alignSelf="flex-start"
              onClick={() => patch({ image_url: null, imageDescription: "" })}
            >
              إزالة
            </Button>
          </VStack>
        ) : (
          <Text fontSize="sm" color={muted}>
            لا توجد صورة مستخرجة لهذا السؤال
          </Text>
        )}
        <HStack mt={3} spacing={2} flexWrap="wrap">
          <Input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            display="none"
            onChange={handleReplaceImage}
          />
          <Button
            size="sm"
            variant="outline"
            colorScheme={accentScheme}
            leftIcon={<FaUpload />}
            isLoading={isUploadingImage}
            onClick={() => imageInputRef.current?.click()}
          >
            {hasQuestionImage ? "استبدال الصورة بصورة من جهازك" : "رفع صورة للسؤال"}
          </Button>
          {onCopyImagesToFamily && hasQuestionImage && familyTargetCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              colorScheme="teal"
              leftIcon={<FaCopy />}
              onClick={() => onCopyImagesToFamily(draft.id)}
            >
              نسخ الصورة لباقي النقاط ({familyTargetCount})
            </Button>
          )}
        </HStack>
      </FormControl>

      {draft.questionTable?.content ? (
        <FormControl mb={4}>
          <FormLabel fontSize="sm" fontWeight="semibold">
            {draft.questionTable.role === "options"
              ? "جدول الاختيارات (مرجع)"
              : "جدول بيانات مرفق مع السؤال"}
          </FormLabel>
          <Box
            as="pre"
            dir="auto"
            whiteSpace="pre-wrap"
            fontSize="sm"
            p={3}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderColor}
            bg="gray.50"
            maxH="220px"
            overflowY="auto"
          >
            {draft.questionTable.content}
          </Box>
          {draft.questionTable.role === "data" && (
            <Text fontSize="xs" color={muted} mt={1}>
              هذا الجدول مرفق مع نص السؤال وليس اختيارات — الاختيارات تظهر بالأسفل إن وُجدت.
            </Text>
          )}
          {draft.questionTable.role === "options" && (
            <Text fontSize="xs" color={muted} mt={1}>
              تم تحويل صفوف الجدول إلى اختيارات نصية بالأسفل؛ هذا العرض مرجع بصري.
            </Text>
          )}
        </FormControl>
      ) : null}

      {isChoice && (
        <Box>
          <Flex justify="space-between" align="center" mb={3} gap={2} flexWrap="wrap">
            <FormLabel mb={0} fontSize="sm" fontWeight="semibold">
              الاختيارات ({choices.length}) — اضغط الحرف لتحديد الإجابة الصحيحة
            </FormLabel>
            <Button
              size="sm"
              leftIcon={<FaPlus />}
              colorScheme={accentScheme}
              variant="outline"
              borderRadius="lg"
              isDisabled={!canAddChoice}
              onClick={addChoice}
            >
              إضافة اختيار
            </Button>
          </Flex>

          <VStack align="stretch" spacing={2.5}>
            {choices.map((choice, cIdx) => {
              const letter = letterFor(cIdx);
              const isCorrect = draft.correctAnswerIndex === cIdx;
              const imgUrl = choiceImageUrl(cIdx);
              return (
                <Box
                  key={`${draft.id}-opt-${cIdx}`}
                  borderWidth="2px"
                  borderColor={isCorrect ? correctBorder : borderColor}
                  bg={isCorrect ? correctBg : optionBg}
                  borderRadius="xl"
                  p={3}
                  transition="0.15s ease"
                  _hover={{
                    borderColor: isCorrect ? correctBorder : selectedBorder,
                    bg: isCorrect ? correctBg : optionHoverBg,
                  }}
                >
                  <HStack align="start" spacing={3}>
                    <Box
                      as="button"
                      type="button"
                      onClick={() => selectCorrect(cIdx)}
                      w="36px"
                      h="36px"
                      borderRadius="full"
                      bg={isCorrect ? "green.500" : letterBg}
                      color="white"
                      fontWeight="bold"
                      fontSize="sm"
                      flexShrink={0}
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      cursor="pointer"
                      title="تحديد كإجابة صحيحة"
                    >
                      {letter}
                    </Box>
                    <Box flex={1} minW={0}>
                      {imgUrl ? (
                        <Image
                          src={imgUrl}
                          alt={`اختيار ${letter}`}
                          maxH="120px"
                          objectFit="contain"
                          borderRadius="md"
                          borderWidth="1px"
                          borderColor={borderColor}
                          bg="gray.50"
                          mb={2}
                        />
                      ) : null}
                      <Input
                        value={choice}
                        onChange={(e) => setChoiceAt(cIdx, e.target.value)}
                        dir="auto"
                        fontSize="md"
                        borderRadius="lg"
                        bg={inputBg}
                        placeholder={
                          imgUrl
                            ? `وصف اختياري للاختيار ${letter}`
                            : `الاختيار ${letter}`
                        }
                      />
                      {choice?.trim() && (
                        <Box mt={2} dir="auto" fontSize="sm" color={textColor} lineHeight="1.7">
                          <FormattedQuestionText
                            value={choice}
                            fontSize="sm"
                            lineHeight="1.7"
                            color="inherit"
                          />
                        </Box>
                      )}
                    </Box>
                    <IconButton
                      aria-label="حذف الاختيار"
                      icon={<FaTrash />}
                      size="sm"
                      variant="ghost"
                      colorScheme="red"
                      isDisabled={!canRemoveChoice}
                      onClick={() => removeChoice(cIdx)}
                    />
                  </HStack>
                </Box>
              );
            })}
          </VStack>

          <FormControl mt={4}>
            <FormLabel fontSize="sm" fontWeight="semibold">
              الإجابة الصحيحة
            </FormLabel>
            <Select
              placeholder="لم تُحدد بعد"
              value={
                Number.isInteger(draft.correctAnswerIndex)
                  ? String(draft.correctAnswerIndex)
                  : ""
              }
              onChange={(e) => {
                const nextIndex = e.target.value === "" ? null : Number(e.target.value);
                patch({
                  correctAnswerIndex: nextIndex,
                  answer: nextIndex == null ? "" : choices[nextIndex] || "",
                  answerInferred: false,
                });
              }}
              dir="rtl"
              borderRadius="xl"
            >
              {choices.map((c, cIdx) => {
                const hasContent = choiceHasContent(c, choiceImages[cIdx]);
                const label = String(c).trim()
                  ? `${letterFor(cIdx)}: ${
                      c.length > 60 ? `${c.slice(0, 60)}…` : c
                    }`
                  : choiceImageUrl(cIdx)
                    ? `${letterFor(cIdx)}: (صورة)`
                    : `اختيار ${letterFor(cIdx)}`;
                return (
                  <option
                    key={`${cIdx}-${c}`}
                    value={cIdx}
                    disabled={!hasContent}
                  >
                    {label}
                  </option>
                );
              })}
            </Select>
            {Number.isInteger(draft.correctAnswerIndex) &&
              choiceHasContent(
                choices[draft.correctAnswerIndex],
                choiceImages[draft.correctAnswerIndex],
              ) && (
                <Box
                  mt={3}
                  p={3}
                  borderRadius="xl"
                  borderWidth="1px"
                  borderColor="green.200"
                  bg={correctBg}
                >
                  <Text fontSize="xs" color="green.700" mb={1} fontWeight="bold">
                    الإجابة المحددة: {letterFor(draft.correctAnswerIndex)}
                  </Text>
                  {choiceImageUrl(draft.correctAnswerIndex) ? (
                    <Image
                      src={choiceImageUrl(draft.correctAnswerIndex)}
                      alt="الإجابة الصحيحة"
                      maxH="100px"
                      objectFit="contain"
                      borderRadius="md"
                      mb={2}
                    />
                  ) : null}
                  {choices[draft.correctAnswerIndex]?.trim() ? (
                    <Box dir="auto">
                      <FormattedQuestionText
                        value={choices[draft.correctAnswerIndex]}
                        fontSize="md"
                        lineHeight="1.75"
                        color={textColor}
                      />
                    </Box>
                  ) : null}
                </Box>
              )}
          </FormControl>
        </Box>
      )}
    </Box>
  );
}
