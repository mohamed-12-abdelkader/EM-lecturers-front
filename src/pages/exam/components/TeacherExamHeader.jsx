import {
  Box,
  Button,
  forwardRef,
  Flex,
  Heading,
  Icon,
  IconButton,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Text,
  Tooltip,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaFilePdf, FaFileWord } from "react-icons/fa";
import {
  LuArrowUpLeft,
  LuAward,
  LuBarChart3,
  LuChevronDown,
  LuClipboardList,
  LuClock,
  LuCompass,
  LuDownload,
  LuFilePlus2,
  LuListChecks,
  LuSparkles,
  LuUserPlus,
  LuUsers,
} from "react-icons/lu";

export const EXAM_ACCENT = "#2563EB";
export const EXAM_ACCENT_HOVER = "#1D4ED8";

export function useExamSurface() {
  return {
    card: useColorModeValue("white", "#171E29"),
    subtle: useColorModeValue("#F8FAFC", "#1D2532"),
    hover: useColorModeValue("#F1F5F9", "#263040"),
    border: useColorModeValue("#E2E8F0", "#2B3545"),
    borderStrong: useColorModeValue("#CBD5E1", "#3B475A"),
    heading: useColorModeValue("#0F172A", "#F1F5F9"),
    text: useColorModeValue("#334155", "#CBD5E1"),
    muted: useColorModeValue("#64748B", "#94A3B8"),
    accent: useColorModeValue("#1D4ED8", "#93C5FD"),
    accentSoft: useColorModeValue("#EFF6FF", "rgba(59,130,246,0.14)"),
    shadow: useColorModeValue("0 1px 2px rgba(15,23,42,0.05)", "none"),
  };
}

export const ExamButton = forwardRef(function ExamButton({ icon, tone = "secondary", children, ...rest }, ref) {
  const s = useExamSurface();
  const tones = {
    primary: {
      bg: EXAM_ACCENT,
      color: "white",
      borderColor: EXAM_ACCENT,
      boxShadow: "0 1px 2px rgba(37,99,235,0.3)",
      _hover: { bg: EXAM_ACCENT_HOVER, borderColor: EXAM_ACCENT_HOVER, _disabled: { bg: EXAM_ACCENT } },
      _active: { bg: "#1E40AF" },
    },
    secondary: {
      bg: s.card,
      color: s.text,
      borderColor: s.border,
      boxShadow: s.shadow,
      _hover: { bg: s.hover, borderColor: s.borderStrong, _disabled: { bg: s.card, borderColor: s.border } },
      _active: { bg: s.hover },
      _expanded: { bg: s.hover, borderColor: s.borderStrong },
    },
    ghost: {
      bg: "transparent",
      color: s.muted,
      borderColor: "transparent",
      _hover: { bg: s.hover, color: s.heading },
      _active: { bg: s.hover },
    },
  };
  return (
    <Button
      ref={ref}
      h="38px"
      px={3.5}
      fontSize="sm"
      fontWeight="600"
      borderRadius="lg"
      borderWidth="1px"
      leftIcon={icon ? <Icon as={icon} boxSize={4} /> : undefined}
      iconSpacing={2}
      transition="background 0.15s, border-color 0.15s, color 0.15s"
      {...tones[tone]}
      {...rest}
    >
      {children}
    </Button>
  );
});

export function ExamIconAction({ label, icon, danger = false, ...rest }) {
  const s = useExamSurface();
  const dangerBg = useColorModeValue("#FEF2F2", "rgba(239,68,68,0.15)");
  const dangerColor = useColorModeValue("#DC2626", "#FCA5A5");
  return (
    <Tooltip label={label} placement="top" hasArrow openDelay={250} fontSize="xs">
      <IconButton
        aria-label={label}
        icon={<Icon as={icon} boxSize={4} />}
        size="sm"
        h="34px"
        minW="34px"
        variant="ghost"
        borderRadius="lg"
        color={s.muted}
        _hover={danger ? { bg: dangerBg, color: dangerColor } : { bg: s.accentSoft, color: s.accent }}
        _active={{ bg: s.hover }}
        {...rest}
      />
    </Tooltip>
  );
}

function MetaItem({ icon, children }) {
  const s = useExamSurface();
  return (
    <Flex align="center" gap={1.5} color={s.muted} fontSize="sm" fontWeight="500">
      <Icon as={icon} boxSize={4} flexShrink={0} />
      <Text as="span">{children}</Text>
    </Flex>
  );
}

function NavTab({ icon, label, count, active, external, ...rest }) {
  const s = useExamSurface();
  return (
    <Flex
      as="button"
      type="button"
      align="center"
      justify="center"
      gap={2}
      h="52px"
      px={{ base: 2, md: 1 }}
      position="relative"
      fontSize="sm"
      fontWeight={active ? "700" : "600"}
      color={active ? s.accent : s.muted}
      whiteSpace="nowrap"
      flex={{ base: 1, md: "none" }}
      transition="color 0.15s"
      _hover={{ color: active ? s.accent : s.heading }}
      _focusVisible={{ outline: `2px solid ${EXAM_ACCENT}`, outlineOffset: "-4px", borderRadius: "md" }}
      _after={
        active
          ? {
              content: '""',
              position: "absolute",
              insetInline: 0,
              bottom: "-1px",
              h: "2px",
              bg: EXAM_ACCENT,
              borderRadius: "full",
            }
          : undefined
      }
      aria-current={active ? "page" : undefined}
      {...rest}
    >
      <Icon as={icon} boxSize={4} display={{ base: "none", sm: "block" }} />
      {label}
      {count != null ? (
        <Box
          as="span"
          px={1.5}
          minW="22px"
          textAlign="center"
          borderRadius="md"
          fontSize="xs"
          lineHeight="20px"
          bg={active ? s.accentSoft : s.hover}
          color={active ? s.accent : s.muted}
          display={{ base: "none", sm: "inline-block" }}
        >
          {count}
        </Box>
      ) : null}
      {external ? <Icon as={LuArrowUpLeft} boxSize={3.5} opacity={0.7} display={{ base: "none", sm: "block" }} /> : null}
    </Flex>
  );
}

export default function TeacherExamHeader({
  title,
  courseTitle,
  questionsCount,
  totalGrade,
  durationLabel,
  showGrades,
  onShowQuestions,
  onShowGrades,
  onReport,
  onAiExtract,
  onAddEssay,
  onLateAccess,
  onExportPdf,
  onExportWord,
  exportingPdf,
  exportingWord,
  onStartTour,
}) {
  const s = useExamSurface();
  const exporting = exportingPdf || exportingWord;
  const compact = {
    h: "36px",
    px: { base: 2, sm: 3.5 },
    fontSize: { base: "13px", sm: "sm" },
    iconSpacing: { base: 1.5, sm: 2 },
    flex: { base: 1, md: "none" },
  };

  return (
    <Box
      as="header"
      data-tour-id="platform-exam-hero"
      bg={s.card}
      borderWidth="1px"
      borderColor={s.border}
      borderRadius="2xl"
      boxShadow={s.shadow}
      mb={{ base: 4, md: 6 }}
    >
      <Flex
        direction={{ base: "column", xl: "row" }}
        align={{ base: "stretch", xl: "center" }}
        justify="space-between"
        gap={{ base: 4, lg: 6 }}
        px={{ base: 4, md: 6 }}
        py={{ base: 4, md: 5 }}
      >
        <Flex gap={4} align="flex-start" minW={0} flex={1}>
          <Flex
            display={{ base: "none", md: "flex" }}
            w={12}
            h={12}
            flexShrink={0}
            align="center"
            justify="center"
            borderRadius="xl"
            bg={s.accentSoft}
            color={s.accent}
          >
            <Icon as={LuClipboardList} boxSize={6} />
          </Flex>
          <Box minW={0}>
            <Text fontSize="xs" fontWeight="700" color={s.accent} mb={0.5} noOfLines={1}>
              امتحان شامل
              {courseTitle ? (
                <Text as="span" color={s.muted} fontWeight="600">
                  {"  ·  "}
                  {courseTitle}
                </Text>
              ) : null}
            </Text>
            <Heading
              as="h1"
              fontFamily="inherit"
              fontSize={{ base: "xl", md: "2xl" }}
              fontWeight="800"
              color={s.heading}
              lineHeight="1.4"
              noOfLines={2}
              title={title}
            >
              {title}
            </Heading>
            <Flex mt={2} wrap="wrap" columnGap={5} rowGap={1.5}>
              <MetaItem icon={LuListChecks}>{questionsCount} سؤال</MetaItem>
              <MetaItem icon={LuClock}>{durationLabel}</MetaItem>
              {questionsCount > 0 ? <MetaItem icon={LuAward}>{totalGrade} درجة</MetaItem> : null}
            </Flex>
          </Box>
        </Flex>

        <Flex gap={2} flexShrink={0} direction={{ base: "column", sm: "row" }}>
          <ExamButton data-tour-id="platform-exam-ai" tone="primary" icon={LuSparkles} onClick={onAiExtract}>
            استخراج بالذكاء الاصطناعي
          </ExamButton>
          <ExamButton icon={LuFilePlus2} onClick={onAddEssay}>
            سؤال مقالي
          </ExamButton>
        </Flex>
      </Flex>

      <Flex
        direction={{ base: "column", xl: "row" }}
        align={{ base: "stretch", xl: "center" }}
        justify="space-between"
        borderTopWidth="1px"
        borderColor={s.border}
        px={{ base: 2, md: 6 }}
      >
        <Flex as="nav" aria-label="أقسام الامتحان" gap={{ base: 0, md: 7 }}>
          <NavTab icon={LuListChecks} label="الأسئلة" count={questionsCount} active={!showGrades} onClick={onShowQuestions} />
          <NavTab
            data-tour-id="platform-exam-grades"
            icon={LuUsers}
            label="درجات الطلاب"
            active={showGrades}
            onClick={onShowGrades}
          />
          <NavTab
            data-tour-id="platform-exam-report"
            icon={LuBarChart3}
            label="تقرير الأسئلة"
            external
            onClick={onReport}
          />
        </Flex>

        <Flex
          gap={2}
          wrap={{ base: "nowrap", sm: "wrap" }}
          align="center"
          justify={{ base: "center", md: "flex-start" }}
          py={2.5}
          px={{ base: 2, md: 0 }}
          borderTopWidth={{ base: "1px", xl: 0 }}
          borderColor={s.border}
        >
          <ExamButton {...compact} icon={LuUserPlus} onClick={onLateAccess}>
            محاولة إضافية
          </ExamButton>
          <Menu placement="bottom-end" autoSelect={false}>
            <MenuButton
              as={ExamButton}
              {...compact}
              icon={LuDownload}
              rightIcon={<Icon as={LuChevronDown} boxSize={4} />}
              sx={{ "@media (max-width: 29.99em)": { "& .chakra-button__icon:last-child": { display: "none" } } }}
              isLoading={exporting}
              loadingText="جارٍ التصدير"
              isDisabled={!questionsCount}
            >
              تصدير الأسئلة
            </MenuButton>
            <MenuList
              dir="rtl"
              minW="200px"
              bg={s.card}
              borderColor={s.border}
              borderRadius="xl"
              boxShadow="0 12px 32px -8px rgba(15,23,42,0.2)"
              p={1.5}
              zIndex={20}
            >
              <MenuItem
                data-tour-id="platform-exam-export-pdf"
                icon={<Icon as={FaFilePdf} color="red.500" boxSize={4} />}
                onClick={onExportPdf}
                bg="transparent"
                color={s.text}
                _hover={{ bg: s.hover }}
                _focus={{ bg: s.hover }}
                borderRadius="lg"
                fontSize="sm"
                fontWeight="600"
                py={2.5}
              >
                ملف PDF
              </MenuItem>
              <MenuItem
                data-tour-id="platform-exam-export-word"
                icon={<Icon as={FaFileWord} color="blue.500" boxSize={4} />}
                onClick={onExportWord}
                bg="transparent"
                color={s.text}
                _hover={{ bg: s.hover }}
                _focus={{ bg: s.hover }}
                borderRadius="lg"
                fontSize="sm"
                fontWeight="600"
                py={2.5}
              >
                ملف Word
              </MenuItem>
            </MenuList>
          </Menu>
          <ExamButton
            data-tour-id="platform-exam-tour-btn"
            tone="ghost"
            h="36px"
            px={{ base: 0, sm: 3.5 }}
            minW="36px"
            flexShrink={0}
            iconSpacing={{ base: 0, sm: 2 }}
            aria-label="جولة الإدارة"
            icon={LuCompass}
            onClick={onStartTour}
          >
            <Box as="span" display={{ base: "none", sm: "inline" }}>
              جولة الإدارة
            </Box>
          </ExamButton>
        </Flex>
      </Flex>
    </Box>
  );
}
