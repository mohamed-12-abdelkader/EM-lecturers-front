import { useMemo, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  NumberInput,
  NumberInputField,
  Select,
  SimpleGrid,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useDisclosure,
  useToast,
  VStack,
  Wrap,
  WrapItem,
  Badge,
  Checkbox,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FaArrowRight,
  FaCalendarAlt,
  FaChevronLeft,
  FaClipboardList,
  FaClock,
  FaFilePdf,
  FaMoneyBillWave,
  FaPlus,
  FaQrcode,
  FaUserGraduate,
  FaUsers,
} from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import {
  useGroup,
  useGroupExamMutations,
  useGroupExams,
  useGroupStudents,
  useStudentMutations,
} from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { apiErrorMessage, fetchCardDesign } from "../../api/centerMgmtApi";
import {
  ACCENT,
  BRAND_ORANGE,
  SUBSCRIPTION_LABELS,
  field,
  formatDate,
  formatMoney,
  studentCode,
  studentName,
  todayISO,
} from "./centerMgmtUtils";
import {
  DesktopOnly,
  EmptyState,
  ListCard,
  LoadingBlock,
  MobileOnly,
  PrimaryButton,
  StatusBadge,
  Surface,
} from "./components/UiBits";
import {
  fetchCenterCardBranding,
  generateGroupStudentCardsPdf,
} from "./utils/generateGroupStudentCardsPdf";
import { exportDesignedStudentCardsPdf } from "./utils/exportDesignedStudentCardsPdf";

const emptyStudent = {
  full_name: "",
  phone: "",
  parent_phone: "",
  payment_status: "",
  amount_paid: "",
  exemption_reason: "",
};

const emptyExam = {
  title: "",
  total_grade: 50,
  exam_date: todayISO(),
};

function SectionHead({ title, count, action }) {
  const titleColor = useColorModeValue("gray.900", "white");
  const countBg = useColorModeValue("blue.50", "whiteAlpha.100");

  return (
    <Flex justify="space-between" align="center" gap={3} mb={4} flexWrap="wrap">
      <HStack spacing={2} minW={0}>
        <Text fontWeight="black" fontSize={{ base: "md", md: "lg" }} color={titleColor}>
          {title}
        </Text>
        {count != null ? (
          <Badge
            bg={countBg}
            color={ACCENT}
            borderRadius="full"
            px={2.5}
            fontSize="xs"
            fontWeight="bold"
          >
            {count}
          </Badge>
        ) : null}
      </HStack>
      {action}
    </Flex>
  );
}

function StatTile({ label, value, icon, accent = ACCENT, softBg, emphasize }) {
  const border = useColorModeValue("gray.200", "gray.700");
  const cardBg = useColorModeValue(emphasize ? softBg || "blue.50" : "white", "gray.800");
  const titleColor = useColorModeValue("gray.900", "white");
  const muted = useColorModeValue("gray.500", "gray.400");
  const iconSoft = useColorModeValue(softBg || "blue.50", "whiteAlpha.100");

  return (
    <Box
      p={{ base: 3.5, md: 4 }}
      bg={cardBg}
      borderRadius="2xl"
      borderWidth="1px"
      borderColor={emphasize ? `${accent}33` : border}
      h="full"
    >
      <Flex justify="space-between" align="flex-start" gap={3}>
        <Box minW={0}>
          <Text fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
            {label}
          </Text>
          <Text fontSize={{ base: "lg", md: "xl" }} fontWeight="black" color={titleColor} lineHeight="1.2">
            {value}
          </Text>
        </Box>
        <Flex
          w={10}
          h={10}
          borderRadius="xl"
          bg={iconSoft}
          align="center"
          justify="center"
          flexShrink={0}
        >
          <Icon as={icon} color={accent} boxSize={4} />
        </Flex>
      </Flex>
    </Box>
  );
}

function ExamListItem({ exam, studentsCount, onOpen }) {
  const total = field(exam, "total_grade", "totalGrade");
  const recorded = field(exam, "recorded_count", "recordedCount");
  const studentsTotal = field(exam, "students_count", "studentsCount") ?? studentsCount;
  const muted = useColorModeValue("gray.500", "gray.400");
  const dayBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const dayColor = useColorModeValue("blue.700", "blue.200");

  return (
    <ListCard onClick={() => onOpen(exam)} cursor="pointer" title="اضغط لرصد الدرجات" p={4}>
      <Box h="3px" bg={ACCENT} borderTopRadius="2xl" mx={-4} mt={-4} mb={3} />
      <Flex justify="space-between" align="flex-start" gap={3}>
        <HStack spacing={3} align="flex-start" minW={0} flex={1}>
          <Flex
            w={10}
            h={10}
            borderRadius="xl"
            bg={dayBg}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <Icon as={FaClipboardList} color={ACCENT} boxSize={4} />
          </Flex>
          <Box minW={0}>
            <Text fontWeight="black" fontSize="md" color={ACCENT} noOfLines={2} lineHeight="1.4">
              {field(exam, "title")}
            </Text>
            <HStack spacing={2} mt={1.5} fontSize="xs" color={muted} flexWrap="wrap">
              <HStack spacing={1}>
                <Icon as={FaCalendarAlt} boxSize={3} />
                <Text>{formatDate(field(exam, "exam_date", "examDate"))}</Text>
              </HStack>
              <Text>·</Text>
              <Text>من {total ?? "—"}</Text>
              {recorded != null ? (
                <>
                  <Text>·</Text>
                  <Badge bg={dayBg} color={dayColor} borderRadius="full" fontSize="10px">
                    مُرصد {recorded}/{studentsTotal}
                  </Badge>
                </>
              ) : null}
            </HStack>
          </Box>
        </HStack>
        <Icon as={FaChevronLeft} color={muted} boxSize={3} mt={2} flexShrink={0} />
      </Flex>
    </ListCard>
  );
}

const STUDENT_SORT_OPTIONS = [
  { value: "name_asc", label: "أبجدي (أ → ي)" },
  { value: "added_desc", label: "الإضافة: الأحدث أولاً" },
  { value: "added_asc", label: "الإضافة: الأقدم أولاً" },
];

function studentAddedAt(student) {
  const raw = field(
    student,
    "enrolled_at",
    "enrolledAt",
    "created_at",
    "createdAt",
    "joined_at",
    "joinedAt",
  );
  const time = raw ? new Date(raw).getTime() : NaN;
  if (Number.isFinite(time) && time > 0) return time;
  return Number(student?.id) || 0;
}

function compareStudentNames(a, b) {
  return studentName(a).localeCompare(studentName(b), "ar", {
    sensitivity: "base",
    numeric: true,
  });
}

function StudentListItem({ student, selected, onToggleSelect, onOpen }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  const phoneBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const selectedBg = useColorModeValue("orange.50", "whiteAlpha.100");

  return (
    <ListCard
      onClick={() => onOpen(student.id)}
      cursor="pointer"
      title="اضغط لفتح ملف الطالب"
      p={4}
      borderColor={selected ? "orange.300" : undefined}
      bg={selected ? selectedBg : undefined}
    >
      <Flex justify="space-between" align="flex-start" gap={3} mb={2}>
        <HStack spacing={3} align="flex-start" minW={0}>
          <Box
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            pt={1}
          >
            <Checkbox
              isChecked={selected}
              onChange={() => onToggleSelect?.(student.id)}
              colorScheme="orange"
              size="lg"
            />
          </Box>
          <Flex
            w={10}
            h={10}
            borderRadius="xl"
            bg="blue.50"
            _dark={{ bg: "whiteAlpha.100" }}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <Icon as={FaUserGraduate} color="blue.500" boxSize={4} />
          </Flex>
          <Box minW={0}>
            <Text fontWeight="black" noOfLines={1} fontSize="md">
              {studentName(student)}
            </Text>
            <Text fontSize="xs" fontFamily="mono" color={muted} mt={0.5}>
              {studentCode(student)}
            </Text>
          </Box>
        </HStack>
        <Icon as={FaChevronLeft} color={muted} boxSize={3} mt={2} flexShrink={0} />
      </Flex>
      <SimpleGrid columns={2} spacing={2}>
        <Box p={2} borderRadius="lg" bg={phoneBg} fontSize="xs">
          <Text color={muted}>الهاتف</Text>
          <Text fontWeight="semibold" noOfLines={1}>
            {field(student, "phone") || "—"}
          </Text>
        </Box>
        <Box p={2} borderRadius="lg" bg={phoneBg} fontSize="xs">
          <Text color={muted}>ولي الأمر</Text>
          <Text fontWeight="semibold" noOfLines={1}>
            {field(student, "parent_phone", "parentPhone") || "—"}
          </Text>
        </Box>
      </SimpleGrid>
    </ListCard>
  );
}

export default function GroupDetailsPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: group, isLoading: loadingGroup } = useGroup(groupId);
  const { data: students = [], isLoading: loadingStudents } = useGroupStudents(groupId);
  const { data: exams = [], isLoading: loadingExams } = useGroupExams(groupId);
  const { addStudentToGroup } = useStudentMutations();
  const { createExam } = useGroupExamMutations();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isExamOpen, onOpen: onExamOpen, onClose: onExamClose } = useDisclosure();
  const [form, setForm] = useState(emptyStudent);
  const [examForm, setExamForm] = useState(emptyExam);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentSort, setStudentSort] = useState("name_asc");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [exportingCards, setExportingCards] = useState(false);
  const [exportProgress, setExportProgress] = useState({ current: 0, total: 0 });

  const heroBorder = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");
  const titleColor = useColorModeValue("gray.900", "white");
  const dayBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const dayColor = useColorModeValue("blue.700", "blue.200");
  const tableHeadBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const tableRowHover = useColorModeValue("blue.50", "whiteAlpha.50");
  const searchInputBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const cardBg = useColorModeValue("white", "gray.800");

  const filteredStudents = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();
    const list = !term
      ? [...students]
      : students.filter((s) => {
          const name = studentName(s).toLowerCase();
          const code = studentCode(s).toLowerCase();
          const phone = String(field(s, "phone") || "").toLowerCase();
          const parent = String(field(s, "parent_phone", "parentPhone") || "").toLowerCase();
          return (
            name.includes(term) ||
            code.includes(term) ||
            phone.includes(term) ||
            parent.includes(term)
          );
        });

    list.sort((a, b) => {
      if (studentSort === "added_desc") {
        const diff = studentAddedAt(b) - studentAddedAt(a);
        return diff !== 0 ? diff : compareStudentNames(a, b);
      }
      if (studentSort === "added_asc") {
        const diff = studentAddedAt(a) - studentAddedAt(b);
        return diff !== 0 ? diff : compareStudentNames(a, b);
      }
      return compareStudentNames(a, b);
    });
    return list;
  }, [students, studentSearch, studentSort]);

  const selectedSet = useMemo(
    () => new Set(selectedStudentIds.map(String)),
    [selectedStudentIds],
  );
  const selectedCount = selectedStudentIds.length;
  const visibleIds = useMemo(
    () => filteredStudents.map((s) => String(s.id)),
    [filteredStudents],
  );
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedSet.has(id));

  const toggleStudentSelect = (studentId) => {
    const id = String(studentId);
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectVisible = () => {
    if (allVisibleSelected) {
      setSelectedStudentIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
      return;
    }
    setSelectedStudentIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const studentsForExport = useMemo(() => {
    if (!selectedCount) return students;
    return students.filter((s) => selectedSet.has(String(s.id)));
  }, [students, selectedCount, selectedSet]);

  const handleExportCardsPdf = async () => {
    const exportList = studentsForExport;
    if (!exportList.length) {
      toast({ title: "لا يوجد طلاب لتصدير الكروت", status: "warning", duration: 2500 });
      return;
    }
    setExportingCards(true);
    setExportProgress({ current: 0, total: exportList.length });
    try {
      const gradeName =
        field(group, "grade_name", "gradeName") || field(group?.grade, "name") || "";
      const groupName = field(group, "name");
      const design = await fetchCardDesign().catch(() => null);

      if (design?.background_url && Array.isArray(design.layout_json)) {
        const studentsWithContext = exportList.map((s) => ({
          ...s,
          group_name: s.group_name || groupName,
          grade_name: s.grade_name || gradeName,
          group: s.group || { name: groupName, grade_name: gradeName },
        }));
        await exportDesignedStudentCardsPdf({
          design,
          students: studentsWithContext,
          groupName,
          gradeName,
          cardsPerPage: design.cards_per_page || 9,
          onProgress: (current, total) => setExportProgress({ current, total }),
          fileName: `كروت-سنتر-${groupName || "مجموعة"}`,
        });
      } else {
        const branding = await fetchCenterCardBranding();
        await generateGroupStudentCardsPdf({
          students: exportList,
          groupName,
          gradeName,
          branding,
          onProgress: (current, total) => setExportProgress({ current, total }),
        });
      }
      toast({
        title: "تم تنزيل PDF الكروت",
        description: selectedCount
          ? `${exportList.length} كارت للطلاب المحددين`
          : `${exportList.length} كارت للطلاب`,
        status: "success",
        duration: 3000,
      });
    } catch (err) {
      toast({
        title: "تعذر إنشاء PDF",
        description: err?.message || "حاول مرة أخرى",
        status: "error",
        duration: 3500,
      });
    } finally {
      setExportingCards(false);
      setExportProgress({ current: 0, total: 0 });
    }
  };

  if (loadingGroup) return <LoadingBlock label="جاري تحميل المجموعة..." />;
  if (!group) {
    return (
      <EmptyState
        title="المجموعة غير موجودة"
        action={
          <PrimaryButton as={RouterLink} to="/center-mgmt/groups">
            العودة للمجموعات
          </PrimaryButton>
        }
      />
    );
  }

  const days = field(group, "days") || [];
  const paused = field(group, "status") === "paused";
  const gradeName =
    field(group, "grade_name", "gradeName") || field(group?.grade, "name") || null;

  const handleAdd = async () => {
    if (!form.full_name.trim()) {
      toast({ title: "اسم الطالب مطلوب", status: "warning", duration: 2500 });
      return;
    }
    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim() || null,
      parent_phone: form.parent_phone.trim() || null,
    };
    if (form.payment_status) {
      payload.payment_status = form.payment_status;
      if (form.payment_status === "partial") {
        payload.amount_paid = Number(form.amount_paid) || 0;
      }
      if (form.payment_status === "exempt") {
        payload.exemption_reason = form.exemption_reason || null;
      }
    }
    try {
      await addStudentToGroup.mutateAsync({ groupId, payload });
      toast({ title: "تم إضافة الطالب مع QR", status: "success", duration: 2000 });
      setForm(emptyStudent);
      onClose();
    } catch (err) {
      toast({ title: apiErrorMessage(err), status: "error", duration: 3000 });
    }
  };

  const handleCreateExam = async () => {
    if (!examForm.title.trim()) {
      toast({ title: "عنوان الامتحان مطلوب", status: "warning", duration: 2500 });
      return;
    }
    if (!examForm.total_grade && examForm.total_grade !== 0) {
      toast({ title: "الدرجة الكلية مطلوبة", status: "warning", duration: 2500 });
      return;
    }
    try {
      const result = await createExam.mutateAsync({
        groupId,
        payload: {
          title: examForm.title.trim(),
          total_grade: Number(examForm.total_grade) || 0,
          exam_date: examForm.exam_date || todayISO(),
        },
      });
      toast({ title: "تم إنشاء الامتحان", status: "success", duration: 2000 });
      setExamForm(emptyExam);
      onExamClose();
      const newExamId = field(result, "id") ?? field(result, "exam_id", "examId");
      if (newExamId) navigate(`/center-mgmt/groups/${groupId}/exams/${newExamId}`);
    } catch (err) {
      toast({ title: apiErrorMessage(err), status: "error", duration: 3000 });
    }
  };

  const openStudent = (id) => navigate(`/center-mgmt/students/${id}`);
  const openExamGrades = (exam) => navigate(`/center-mgmt/groups/${groupId}/exams/${exam.id}`);

  return (
    <Box>
      {/* Back + header */}
      <Button
        as={RouterLink}
        to="/center-mgmt/groups"
        variant="ghost"
        size="sm"
        leftIcon={<FaArrowRight />}
        color={muted}
        mb={3}
        px={1}
        fontWeight="semibold"
        _hover={{ color: ACCENT, bg: "transparent" }}
      >
        العودة إلى المجموعات
      </Button>

      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "flex-start" }}
        gap={4}
        mb={{ base: 4, md: 5 }}
      >
        <Box minW={0}>
          <Text
            as="h1"
            fontSize={{ base: "xl", md: "2xl" }}
            fontWeight="black"
            color={titleColor}
            letterSpacing="-0.02em"
            mb={2}
          >
            {field(group, "name")}
          </Text>
          <HStack spacing={2} flexWrap="wrap">
            <StatusBadge scheme={paused ? "orange" : "green"}>
              {paused ? "متوقفة" : "نشطة"}
            </StatusBadge>
            {gradeName ? (
              <Badge
                bg={dayBg}
                color={dayColor}
                borderRadius="full"
                px={2.5}
                py={0.5}
                fontSize="xs"
                fontWeight="bold"
              >
                {gradeName}
              </Badge>
            ) : null}
          </HStack>
          {field(group, "notes") ? (
            <Text fontSize="sm" color={muted} mt={2} noOfLines={2}>
              {field(group, "notes")}
            </Text>
          ) : null}
        </Box>

        <HStack spacing={2} flexWrap="wrap" align="center">
          {students.length > 0 ? (
            <Button
              leftIcon={<FaFilePdf />}
              variant="outline"
              borderColor={heroBorder}
              color={BRAND_ORANGE}
              borderRadius="xl"
              size={{ base: "sm", md: "md" }}
              onClick={handleExportCardsPdf}
              isLoading={exportingCards}
              loadingText={
                exportProgress.total
                  ? `${exportProgress.current}/${exportProgress.total}`
                  : "جاري..."
              }
              _hover={{ bg: "orange.50", borderColor: "orange.300" }}
            >
              {selectedCount ? `كروت المحدد (${selectedCount})` : "كروت PDF"}
            </Button>
          ) : null}
          <Button
            leftIcon={<FaPlus />}
            variant="outline"
            borderColor={heroBorder}
            borderRadius="xl"
            size={{ base: "sm", md: "md" }}
            fontWeight="bold"
            onClick={() => {
              setExamForm({ ...emptyExam, exam_date: todayISO() });
              onExamOpen();
            }}
            _hover={{ bg: "blue.50", borderColor: "blue.300" }}
          >
            امتحان جديد
          </Button>
          <PrimaryButton leftIcon={<FaPlus />} onClick={onOpen} size={{ base: "sm", md: "md" }}>
            إضافة طالب
          </PrimaryButton>
        </HStack>
      </Flex>

      {/* KPI row */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={3} mb={{ base: 4, md: 5 }}>
        <Box
          p={{ base: 3.5, md: 4 }}
          bg={cardBg}
          borderRadius="2xl"
          borderWidth="1px"
          borderColor={heroBorder}
          gridColumn={{ base: "auto", lg: "span 1" }}
        >
          <Flex justify="space-between" align="flex-start" gap={3} mb={days.length ? 3 : 0}>
            <Box minW={0}>
              <Text fontSize="xs" fontWeight="bold" color={muted} mb={1.5}>
                موعد المجموعة
              </Text>
              <HStack spacing={2} color={titleColor}>
                <Icon as={FaClock} color={ACCENT} boxSize={3.5} />
                <Text fontWeight="black" fontSize={{ base: "md", md: "lg" }}>
                  {field(group, "start_time", "startTime") || "—"} –{" "}
                  {field(group, "end_time", "endTime") || "—"}
                </Text>
              </HStack>
            </Box>
            <Flex
              w={10}
              h={10}
              borderRadius="xl"
              bg={dayBg}
              align="center"
              justify="center"
              flexShrink={0}
            >
              <Icon as={FaCalendarAlt} color={ACCENT} boxSize={4} />
            </Flex>
          </Flex>
          {days.length > 0 ? (
            <Wrap spacing={2}>
              {days.map((d) => (
                <WrapItem key={d}>
                  <Badge
                    bg={dayBg}
                    color={dayColor}
                    borderRadius="full"
                    px={3}
                    py={1}
                    fontSize="xs"
                    fontWeight="bold"
                  >
                    {d}
                  </Badge>
                </WrapItem>
              ))}
            </Wrap>
          ) : (
            <Text fontSize="xs" color={muted}>
              لم تُحدَّد أيام الحضور
            </Text>
          )}
        </Box>

        <StatTile
          label="الطلاب"
          value={students.length}
          icon={FaUsers}
          accent={ACCENT}
          softBg="blue.50"
        />
        <StatTile
          label="الامتحانات"
          value={exams.length}
          icon={FaClipboardList}
          accent={ACCENT}
          softBg="blue.50"
        />
        <StatTile
          label="الاشتراك الشهري"
          value={formatMoney(field(group, "monthly_fee", "monthlyFee"))}
          icon={FaMoneyBillWave}
          accent={BRAND_ORANGE}
          softBg="orange.50"
          emphasize
        />
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={{ base: 4, md: 5 }} alignItems="start">
        {/* Students — right in RTL */}
        <Surface>
          <SectionHead
            title="طلاب المجموعة"
            count={students.length}
            action={
              <PrimaryButton size="sm" leftIcon={<FaPlus />} onClick={onOpen}>
                إضافة طالب
              </PrimaryButton>
            }
          />

          {loadingStudents ? (
            <LoadingBlock />
          ) : students.length === 0 ? (
            <EmptyState
              icon={FaQrcode}
              title="لا يوجد طلاب في المجموعة"
              description="أضف طلاباً للمجموعة ليُنشأ لهم كود QR تلقائياً ويظهروا في الحضور والمدفوعات."
              action={
                <PrimaryButton leftIcon={<FaPlus />} onClick={onOpen}>
                  إضافة طالب
                </PrimaryButton>
              }
            />
          ) : (
            <>
              <Box mb={4}>
                <Flex direction={{ base: "column", md: "row" }} gap={3} align={{ md: "center" }}>
                  <InputGroup flex={1}>
                    <InputLeftElement pointerEvents="none">
                      <FiSearch color="gray" />
                    </InputLeftElement>
                    <Input
                      placeholder="بحث بالاسم أو الكود أو الهاتف..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      borderRadius="xl"
                      bg={searchInputBg}
                      borderColor={heroBorder}
                    />
                  </InputGroup>
                  <Select
                    maxW={{ base: "100%", md: "220px" }}
                    value={studentSort}
                    onChange={(e) => setStudentSort(e.target.value)}
                    borderRadius="xl"
                    bg={searchInputBg}
                    borderColor={heroBorder}
                    fontSize="sm"
                  >
                    {STUDENT_SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </Flex>
                <Flex mt={3} justify="space-between" align="center" gap={3} flexWrap="wrap">
                  <Checkbox
                    isChecked={allVisibleSelected}
                    isIndeterminate={someVisibleSelected && !allVisibleSelected}
                    onChange={toggleSelectVisible}
                    colorScheme="orange"
                    size="md"
                  >
                    تحديد الظاهر
                  </Checkbox>
                  <HStack spacing={3}>
                    {selectedCount ? (
                      <Button
                        size="xs"
                        variant="ghost"
                        borderRadius="lg"
                        onClick={() => setSelectedStudentIds([])}
                      >
                        إلغاء التحديد ({selectedCount})
                      </Button>
                    ) : null}
                    <Text fontSize="sm" color={muted} flexShrink={0}>
                      {studentSearch.trim()
                        ? `${filteredStudents.length} من ${students.length}`
                        : `${students.length} طالب`}
                    </Text>
                  </HStack>
                </Flex>
              </Box>

              {filteredStudents.length === 0 ? (
                <EmptyState
                  title="لا توجد نتائج"
                  description="جرّب كلمة بحث مختلفة"
                  action={
                    <Button variant="ghost" borderRadius="xl" onClick={() => setStudentSearch("")}>
                      مسح البحث
                    </Button>
                  }
                />
              ) : (
                <>
                  <MobileOnly>
                    <VStack spacing={3} align="stretch">
                      {filteredStudents.map((s) => (
                        <StudentListItem
                          key={s.id}
                          student={s}
                          selected={selectedSet.has(String(s.id))}
                          onToggleSelect={toggleStudentSelect}
                          onOpen={openStudent}
                        />
                      ))}
                    </VStack>
                  </MobileOnly>

                  <DesktopOnly>
                    <TableContainer borderRadius="xl" borderWidth="1px" borderColor={heroBorder}>
                      <Table size="sm">
                        <Thead bg={tableHeadBg}>
                          <Tr>
                            <Th w="44px" px={3}>
                              <Checkbox
                                isChecked={allVisibleSelected}
                                isIndeterminate={someVisibleSelected && !allVisibleSelected}
                                onChange={toggleSelectVisible}
                                colorScheme="orange"
                              />
                            </Th>
                            <Th>الطالب</Th>
                            <Th>الهاتف</Th>
                            <Th>ولي الأمر</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {filteredStudents.map((s) => {
                            const selected = selectedSet.has(String(s.id));
                            return (
                              <Tr
                                key={s.id}
                                cursor="pointer"
                                bg={selected ? "orange.50" : undefined}
                                _hover={{ bg: tableRowHover }}
                                onClick={() => openStudent(s.id)}
                                title="اضغط لفتح ملف الطالب"
                              >
                                <Td
                                  px={3}
                                  onClick={(e) => e.stopPropagation()}
                                  onPointerDown={(e) => e.stopPropagation()}
                                >
                                  <Checkbox
                                    isChecked={selected}
                                    onChange={() => toggleStudentSelect(s.id)}
                                    colorScheme="orange"
                                  />
                                </Td>
                                <Td>
                                  <Text fontWeight="bold">{studentName(s)}</Text>
                                  <Text fontSize="xs" fontFamily="mono" color={muted}>
                                    {studentCode(s)}
                                  </Text>
                                </Td>
                                <Td>{field(s, "phone") || "—"}</Td>
                                <Td>{field(s, "parent_phone", "parentPhone") || "—"}</Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </DesktopOnly>
                </>
              )}
            </>
          )}
        </Surface>

        {/* Exams */}
        <Surface>
          <SectionHead
            title="امتحانات المجموعة"
            count={exams.length}
            action={
              <Button
                size="sm"
                leftIcon={<FaPlus />}
                variant="outline"
                borderColor={heroBorder}
                borderRadius="xl"
                fontWeight="bold"
                onClick={() => {
                  setExamForm({ ...emptyExam, exam_date: todayISO() });
                  onExamOpen();
                }}
                _hover={{ bg: "blue.50", borderColor: "blue.300" }}
              >
                امتحان جديد
              </Button>
            }
          />

          {loadingExams ? (
            <LoadingBlock label="جاري تحميل الامتحانات..." />
          ) : exams.length === 0 ? (
            <EmptyState
              icon={FaClipboardList}
              title="لا توجد امتحانات مسجّلة"
              description="أنشئ امتحاناً للمجموعة ثم ارصد درجات الطلاب بسهولة."
              action={
                <PrimaryButton
                  size="sm"
                  leftIcon={<FaPlus />}
                  onClick={() => {
                    setExamForm({ ...emptyExam, exam_date: todayISO() });
                    onExamOpen();
                  }}
                >
                  إضافة امتحان
                </PrimaryButton>
              }
            />
          ) : (
            <VStack spacing={3} align="stretch">
              {exams.map((exam) => (
                <ExamListItem
                  key={exam.id}
                  exam={exam}
                  studentsCount={students.length}
                  onOpen={openExamGrades}
                />
              ))}
            </VStack>
          )}
        </Surface>
      </SimpleGrid>

      {/* Add student modal */}
      <Modal isOpen={isOpen} onClose={onClose} size={{ base: "full", md: "lg" }} isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent dir="rtl" borderRadius={{ base: "none", md: "2xl" }} m={0}>
          <Box h="3px" bg={ACCENT} borderTopRadius="2xl" />
          <ModalHeader>إضافة طالب للمجموعة</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Text fontSize="sm" color={muted}>
                سيُنشأ للطالب QR تلقائياً بعد الإضافة.
              </Text>
              <FormControl isRequired>
                <FormLabel fontWeight="semibold">الاسم الكامل</FormLabel>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  borderRadius="xl"
                />
              </FormControl>
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <FormControl>
                  <FormLabel fontWeight="semibold">هاتف الطالب (اختياري)</FormLabel>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    borderRadius="xl"
                    placeholder="01xxxxxxxxx"
                  />
                </FormControl>
                <FormControl>
                  <FormLabel fontWeight="semibold">هاتف ولي الأمر (اختياري)</FormLabel>
                  <Input
                    value={form.parent_phone}
                    onChange={(e) => setForm((f) => ({ ...f, parent_phone: e.target.value }))}
                    borderRadius="xl"
                  />
                </FormControl>
              </SimpleGrid>
              <FormControl>
                <FormLabel fontWeight="semibold">حالة دفع الشهر الحالي (اختياري)</FormLabel>
                <Select
                  value={form.payment_status}
                  onChange={(e) => setForm((f) => ({ ...f, payment_status: e.target.value }))}
                  borderRadius="xl"
                  placeholder="بدون تحديد"
                >
                  {Object.entries(SUBSCRIPTION_LABELS).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </Select>
              </FormControl>
              {form.payment_status === "partial" && (
                <FormControl>
                  <FormLabel fontWeight="semibold">المبلغ المدفوع</FormLabel>
                  <NumberInput
                    min={0}
                    value={form.amount_paid}
                    onChange={(_, n) =>
                      setForm((f) => ({ ...f, amount_paid: Number.isNaN(n) ? "" : n }))
                    }
                  >
                    <NumberInputField borderRadius="xl" />
                  </NumberInput>
                </FormControl>
              )}
              {form.payment_status === "exempt" && (
                <FormControl>
                  <FormLabel fontWeight="semibold">سبب الإعفاء</FormLabel>
                  <Input
                    value={form.exemption_reason}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, exemption_reason: e.target.value }))
                    }
                    borderRadius="xl"
                  />
                </FormControl>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter gap={2} flexDir={{ base: "column-reverse", md: "row" }}>
            <Button variant="ghost" onClick={onClose} borderRadius="xl" w={{ base: "full", md: "auto" }}>
              إلغاء
            </Button>
            <PrimaryButton
              onClick={handleAdd}
              isLoading={addStudentToGroup.isPending}
              w={{ base: "full", md: "auto" }}
            >
              إضافة الطالب
            </PrimaryButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* New exam modal */}
      <Modal isOpen={isExamOpen} onClose={onExamClose} size={{ base: "full", md: "md" }} isCentered>
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent dir="rtl" borderRadius={{ base: "none", md: "2xl" }} m={0}>
          <Box h="3px" bg={ACCENT} borderTopRadius="2xl" />
          <ModalHeader>امتحان جديد</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Text fontSize="sm" color={muted}>
                يمكنك إنشاء الامتحان الآن ورصد الدرجات لاحقاً.
              </Text>
              <FormControl isRequired>
                <FormLabel fontWeight="semibold">عنوان الامتحان</FormLabel>
                <Input
                  value={examForm.title}
                  onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))}
                  borderRadius="xl"
                  placeholder="امتحان الدرس الأول"
                />
              </FormControl>
              <SimpleGrid columns={2} spacing={3}>
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">الدرجة الكلية</FormLabel>
                  <NumberInput
                    min={1}
                    value={examForm.total_grade}
                    onChange={(_, n) =>
                      setExamForm((f) => ({
                        ...f,
                        total_grade: Number.isNaN(n) ? "" : n,
                      }))
                    }
                  >
                    <NumberInputField borderRadius="xl" />
                  </NumberInput>
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">تاريخ الامتحان</FormLabel>
                  <Input
                    type="date"
                    value={examForm.exam_date}
                    onChange={(e) =>
                      setExamForm((f) => ({ ...f, exam_date: e.target.value }))
                    }
                    borderRadius="xl"
                  />
                </FormControl>
              </SimpleGrid>
            </VStack>
          </ModalBody>
          <ModalFooter gap={2} flexDir={{ base: "column-reverse", md: "row" }}>
            <Button variant="ghost" onClick={onExamClose} borderRadius="xl">
              إلغاء
            </Button>
            <PrimaryButton onClick={handleCreateExam} isLoading={createExam.isPending}>
              إنشاء والانتقال للرصد
            </PrimaryButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
