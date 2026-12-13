import { useMemo } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Box,
  Button,
  Flex,
  SimpleGrid,
  Text,
  Badge,
  Icon,
  useColorModeValue,
  VStack,
  HStack,
  Wrap,
  WrapItem,
  Spinner,
} from "@chakra-ui/react";
import {
  FaUsers,
  FaLayerGroup,
  FaUserCheck,
  FaUserTimes,
  FaMoneyBillWave,
  FaUserClock,
  FaChevronLeft,
  FaQrcode,
  FaClock,
  FaGraduationCap,
  FaPlus,
  FaUserGraduate,
  FaCalendarAlt,
} from "react-icons/fa";
import { useDashboard, useGroups, usePlatformGrades } from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { ACCENT, ACCENT_HOVER, BRAND_ORANGE, field, formatMoney, MONTH_NAMES } from "./centerMgmtUtils";
import { EmptyState, LoadingBlock, Surface, StatusBadge } from "./components/UiBits";

function CollapsibleCard({ title, children, defaultOpen = false }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  const hoverBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const divider = useColorModeValue("gray.100", "whiteAlpha.100");

  return (
    <Surface p={0} overflow="hidden">
      <Accordion allowToggle defaultIndex={defaultOpen ? [0] : []}>
        <AccordionItem border="none">
          <AccordionButton
            px={{ base: 4, md: 5 }}
            py={3.5}
            _hover={{ bg: hoverBg }}
            _expanded={{ borderBottomWidth: "1px", borderColor: divider }}
          >
            <Text flex="1" textAlign="right" fontSize="xs" fontWeight="bold" color={muted}>
              {title}
            </Text>
            <AccordionIcon color={muted} />
          </AccordionButton>
          <AccordionPanel px={{ base: 4, md: 5 }} pb={{ base: 4, md: 5 }} pt={3}>
            {children}
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </Surface>
  );
}

const QUICK = [
  {
    to: "attendance",
    label: "تسجيل الحضور",
    desc: "مسح QR أو تسجيل يدوي",
    icon: FaQrcode,
    color: BRAND_ORANGE,
    soft: "orange.50",
  },
  {
    to: "groups",
    label: "المجموعات",
    desc: "إنشاء وإدارة المجموعات",
    icon: FaLayerGroup,
    color: ACCENT,
    soft: "blue.50",
  },
  {
    to: "students",
    label: "الطلاب",
    desc: "عرض كل طلاب السنتر",
    icon: FaUserGraduate,
    color: "#319795",
    soft: "teal.50",
  },
  {
    to: "subscriptions",
    label: "الشهر المالي",
    desc: "فتح شهر وتحديد المجددين",
    icon: FaCalendarAlt,
    color: "#805AD5",
    soft: "purple.50",
  },
  {
    to: "payments",
    label: "المدفوعات",
    desc: "تسجيل دفعات جزئية/كاملة",
    icon: FaMoneyBillWave,
    color: "#38A169",
    soft: "green.50",
  },
];

function AvailableGroupCard({ group, gradeName, onOpen }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  const border = useColorModeValue("gray.200", "gray.700");
  const hoverBorder = useColorModeValue("blue.200", "blue.600");
  const dayBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const dayColor = useColorModeValue("blue.700", "blue.200");
  const iconBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const cardBg = useColorModeValue("white", "gray.800");
  const days = field(group, "days") || [];
  const paused = field(group, "status") === "paused";

  return (
    <Box
      as="button"
      type="button"
      w="full"
      textAlign="right"
      p={{ base: 4, md: 5 }}
      borderRadius="2xl"
      borderWidth="1px"
      borderColor={border}
      bg={cardBg}
      transition="all 0.18s ease"
      _hover={{ borderColor: hoverBorder, transform: "translateY(-1px)", shadow: "md" }}
      onClick={onOpen}
    >
      <Flex justify="space-between" align="flex-start" gap={3} mb={3}>
        <HStack spacing={3} align="flex-start" minW={0} flex={1}>
          <Flex
            w={11}
            h={11}
            borderRadius="xl"
            bg={paused ? "orange.50" : iconBg}
            _dark={{ bg: "whiteAlpha.100" }}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <Icon as={FaLayerGroup} color={paused ? "orange.500" : ACCENT} boxSize={4} />
          </Flex>
          <Box minW={0}>
            <Text fontWeight="black" fontSize="md" color={ACCENT} noOfLines={2} lineHeight="1.4">
              {field(group, "name")}
            </Text>
            {gradeName ? (
              <HStack spacing={1} mt={1} color={muted} fontSize="xs">
                <Icon as={FaGraduationCap} boxSize={3} />
                <Text noOfLines={1}>{gradeName}</Text>
              </HStack>
            ) : null}
          </Box>
        </HStack>
        <StatusBadge scheme={paused ? "orange" : "green"}>
          {paused ? "متوقفة" : "نشطة"}
        </StatusBadge>
      </Flex>

      {days.length > 0 ? (
        <Wrap spacing={1.5} mb={3}>
          {days.map((d) => (
            <WrapItem key={d}>
              <Badge
                bg={dayBg}
                color={dayColor}
                borderRadius="full"
                px={2.5}
                py={0.5}
                fontSize="10px"
                fontWeight="bold"
              >
                {d}
              </Badge>
            </WrapItem>
          ))}
        </Wrap>
      ) : null}

      <Flex justify="space-between" align="center" gap={3} flexWrap="wrap">
        <HStack spacing={4} fontSize="xs" color={muted} flexWrap="wrap">
          <HStack spacing={1.5}>
            <Icon as={FaUsers} boxSize={3} />
            <Text fontWeight="semibold">
              {field(group, "students_count", "studentsCount") ?? 0} طالب
            </Text>
          </HStack>
          <HStack spacing={1.5}>
            <Icon as={FaClock} boxSize={3} />
            <Text fontWeight="semibold">
              {field(group, "start_time", "startTime") || "—"} – {field(group, "end_time", "endTime") || "—"}
            </Text>
          </HStack>
          <HStack spacing={1.5}>
            <Icon as={FaMoneyBillWave} boxSize={3} />
            <Text fontWeight="semibold">
              {formatMoney(field(group, "monthly_fee", "monthlyFee"))}
            </Text>
          </HStack>
        </HStack>
        <HStack spacing={1} color={ACCENT} fontSize="sm" fontWeight="bold">
          <Text>فتح التفاصيل</Text>
          <Icon as={FaChevronLeft} boxSize={3} />
        </HStack>
      </Flex>
    </Box>
  );
}

export default function CenterDashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useDashboard();
  const { data: groupsData, isLoading: groupsLoading } = useGroups({ limit: 20, page: 1 });
  const { data: grades = [] } = usePlatformGrades();

  const muted = useColorModeValue("gray.500", "gray.400");
  const outlineBorder = useColorModeValue("gray.200", "gray.600");
  const hoverBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const titleColor = useColorModeValue("gray.900", "white");
  const cardBg = useColorModeValue("white", "gray.800");
  const softPanel = useColorModeValue("gray.50", "whiteAlpha.50");
  const presentBg = useColorModeValue("green.50", "whiteAlpha.100");
  const absentBg = useColorModeValue("red.50", "whiteAlpha.100");
  const lateBg = useColorModeValue("orange.50", "whiteAlpha.100");
  const collectedBg = useColorModeValue("green.50", "whiteAlpha.100");
  const remainingBg = useColorModeValue("orange.50", "whiteAlpha.100");

  const gradeMap = useMemo(() => {
    const map = new Map();
    grades.forEach((g) => map.set(String(g.id), field(g, "name")));
    return map;
  }, [grades]);

  if (isLoading) return <LoadingBlock label="جاري تحميل لوحة التحكم..." />;
  if (isError) {
    return (
      <EmptyState title="تعذر تحميل اللوحة" description={error?.message || "حاول مرة أخرى"} />
    );
  }

  const finances = data?.finances || {};
  const today = data?.today_attendance || data?.todayAttendance || {};
  const current = data?.current_month || data?.currentMonth || {};
  const monthLabel = current.month
    ? `${MONTH_NAMES[Number(current.month)] || current.month} ${current.year || ""}`
    : "الشهر الحالي";

  const statusItems = [
    { label: "مدفوع", value: finances.paid_count ?? finances.paidCount ?? 0, scheme: "green" },
    { label: "غير مدفوع", value: finances.unpaid_count ?? finances.unpaidCount ?? 0, scheme: "red" },
    { label: "جزئي", value: finances.partial_count ?? finances.partialCount ?? 0, scheme: "yellow" },
    { label: "معفى", value: finances.exempt_count ?? finances.exemptCount ?? 0, scheme: "blue" },
  ];

  const groups = groupsData?.items || [];
  const groupsCount = field(data, "groups_count", "groupsCount") ?? 0;
  const studentsCount = field(data, "students_count", "studentsCount") ?? 0;

  return (
    <Box>
      {/* Page header */}
      <Flex
        direction={{ base: "column", sm: "row" }}
        justify="space-between"
        align={{ base: "stretch", sm: "center" }}
        gap={3}
        mb={{ base: 4, md: 6 }}
      >
        <Box>
          <Badge
            borderRadius="full"
            px={2.5}
            py={0.5}
            mb={2}
            bg={`${ACCENT}14`}
            color={ACCENT}
            fontSize="xs"
            fontWeight="bold"
          >
            {monthLabel}
          </Badge>
          <Text as="h1" fontSize={{ base: "xl", md: "2xl" }} fontWeight="black" color={titleColor}>
            لوحة التحكم
          </Text>
          <Text fontSize="sm" color={muted} mt={1}>
            ملخص سنتر المدرس ونشاط اليوم
          </Text>
        </Box>
        <HStack spacing={2} flexWrap="wrap">
          <Button
            as={RouterLink}
            to="/center-mgmt/attendance"
            leftIcon={<FaQrcode />}
            bg={ACCENT}
            color="white"
            borderRadius="xl"
            h="44px"
            px={5}
            fontWeight="bold"
            _hover={{ bg: ACCENT_HOVER }}
            flex={{ base: "1 1 auto", sm: "0 0 auto" }}
          >
            تسجيل الحضور
          </Button>
          <Button
            as={RouterLink}
            to="/center-mgmt/groups"
            leftIcon={<FaPlus />}
            variant="outline"
            borderColor={outlineBorder}
            borderRadius="xl"
            h="44px"
            px={5}
            fontWeight="bold"
            _hover={{ bg: hoverBg, borderColor: "blue.300" }}
            flex={{ base: "1 1 auto", sm: "0 0 auto" }}
          >
            مجموعة جديدة
          </Button>
        </HStack>
      </Flex>

      {/* Stats grid */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={3}>
        <CollapsibleCard title="إحصائيات السنتر">
          <VStack align="stretch" spacing={3}>
            <Flex
              align="center"
              justify="space-between"
              p={3}
              borderRadius="xl"
              bg={softPanel}
            >
              <HStack spacing={3}>
                <Flex w={9} h={9} borderRadius="lg" bg="blue.50" align="center" justify="center" _dark={{ bg: "whiteAlpha.100" }}>
                  <Icon as={FaLayerGroup} color={ACCENT} boxSize={4} />
                </Flex>
                <Text fontSize="sm" fontWeight="semibold" color={muted}>
                  المجموعات
                </Text>
              </HStack>
              <Text fontSize="2xl" fontWeight="black" color={titleColor} lineHeight="1">
                {groupsCount}
              </Text>
            </Flex>
            <Flex
              align="center"
              justify="space-between"
              p={3}
              borderRadius="xl"
              bg={softPanel}
            >
              <HStack spacing={3}>
                <Flex w={9} h={9} borderRadius="lg" bg="teal.50" align="center" justify="center" _dark={{ bg: "whiteAlpha.100" }}>
                  <Icon as={FaUsers} color="teal.500" boxSize={4} />
                </Flex>
                <Text fontSize="sm" fontWeight="semibold" color={muted}>
                  الطلاب
                </Text>
              </HStack>
              <Text fontSize="2xl" fontWeight="black" color={titleColor} lineHeight="1">
                {studentsCount}
              </Text>
            </Flex>
          </VStack>
        </CollapsibleCard>

        <CollapsibleCard title="حضور اليوم">
          <VStack align="stretch" spacing={2}>
            <Flex align="center" justify="space-between" p={3} borderRadius="xl" bg={presentBg}>
              <HStack spacing={2}>
                <Icon as={FaUserCheck} color="green.500" boxSize={4} />
                <Text fontSize="sm" fontWeight="bold">
                  حاضر
                </Text>
              </HStack>
              <Text fontWeight="black" fontSize="lg">
                {today.present ?? 0}
              </Text>
            </Flex>
            <Flex align="center" justify="space-between" p={3} borderRadius="xl" bg={absentBg}>
              <HStack spacing={2}>
                <Icon as={FaUserTimes} color="red.500" boxSize={4} />
                <Text fontSize="sm" fontWeight="bold">
                  غائب
                </Text>
              </HStack>
              <Text fontWeight="black" fontSize="lg">
                {today.absent ?? 0}
              </Text>
            </Flex>
            <Flex align="center" justify="space-between" p={3} borderRadius="xl" bg={lateBg}>
              <HStack spacing={2}>
                <Icon as={FaUserClock} color="orange.500" boxSize={4} />
                <Text fontSize="sm" fontWeight="bold">
                  متأخر
                </Text>
              </HStack>
              <Text fontWeight="black" fontSize="lg">
                {today.late ?? 0}
              </Text>
            </Flex>
          </VStack>
        </CollapsibleCard>

        <CollapsibleCard title="مالية الشهر">
          <VStack align="stretch" spacing={2.5}>
            <Box p={3} borderRadius="xl" bg={softPanel}>
              <Text fontSize="10px" fontWeight="bold" color={muted} mb={1}>
                المتوقّع
              </Text>
              <Text fontWeight="black" fontSize="lg" color={titleColor}>
                {formatMoney(finances.expected)}
              </Text>
            </Box>
            <Box p={3} borderRadius="xl" bg={collectedBg}>
              <Text fontSize="10px" fontWeight="bold" color="green.600" mb={1}>
                المحصّل
              </Text>
              <Text fontWeight="black" fontSize="lg" color="green.700">
                {formatMoney(finances.collected)}
              </Text>
            </Box>
            <Box p={3} borderRadius="xl" bg={remainingBg}>
              <Text fontSize="10px" fontWeight="bold" color="orange.600" mb={1}>
                المتبقي
              </Text>
              <Text fontWeight="black" fontSize="lg" color="orange.700">
                {formatMoney(finances.remaining)}
              </Text>
            </Box>
          </VStack>
        </CollapsibleCard>
      </SimpleGrid>

      {/* Subscription status */}
      <Box mb={{ base: 4, md: 5 }}>
        <CollapsibleCard title="حالة الاشتراكات">
          <SimpleGrid columns={{ base: 2, sm: 4 }} spacing={2.5}>
            {statusItems.map((item) => (
              <Flex
                key={item.label}
                direction="column"
                gap={1}
                p={3}
                borderRadius="xl"
                bg={softPanel}
                borderWidth="1px"
                borderColor={outlineBorder}
              >
                <StatusBadge scheme={item.scheme}>{item.label}</StatusBadge>
                <Text fontWeight="black" fontSize="xl" lineHeight="1.2" color={titleColor}>
                  {item.value}
                </Text>
              </Flex>
            ))}
          </SimpleGrid>
        </CollapsibleCard>
      </Box>

      {/* Quick shortcuts */}
      <Box mb={{ base: 4, md: 5 }}>
        <Text fontWeight="black" color={titleColor} mb={3}>
          اختصارات سريعة
        </Text>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 5 }} spacing={3}>
          {QUICK.map((item) => (
            <Button
              key={item.to}
              as={RouterLink}
              to={`/center-mgmt/${item.to}`}
              variant="outline"
              justifyContent="flex-start"
              h="auto"
              py={4}
              px={4}
              borderRadius="2xl"
              borderColor={outlineBorder}
              bg={cardBg}
              _hover={{ bg: hoverBg, borderColor: "blue.200", transform: "translateY(-1px)" }}
            >
              <VStack align="flex-start" spacing={2.5} w="full">
                <Flex
                  w={10}
                  h={10}
                  borderRadius="xl"
                  bg={item.soft}
                  _dark={{ bg: "whiteAlpha.100" }}
                  align="center"
                  justify="center"
                >
                  <Icon as={item.icon} color={item.color} boxSize={4} />
                </Flex>
                <Box textAlign="right">
                  <Text fontWeight="bold" fontSize="sm">
                    {item.label}
                  </Text>
                  <Text fontSize="xs" color={muted} fontWeight="normal" mt={0.5} noOfLines={2}>
                    {item.desc}
                  </Text>
                </Box>
              </VStack>
            </Button>
          ))}
        </SimpleGrid>
      </Box>

      {/* Available groups */}
      <Surface>
        <Flex justify="space-between" align="center" mb={4} gap={2}>
          <Box>
            <Text fontWeight="black" color={titleColor}>
              المجموعات المتاحة
            </Text>
            <Text fontSize="xs" color={muted} mt={0.5}>
              اضغط على مجموعة لفتح تفاصيلها
            </Text>
          </Box>
          <Button
            as={RouterLink}
            to="/center-mgmt/groups"
            size="sm"
            variant="outline"
            borderRadius="xl"
            rightIcon={<Icon as={FaChevronLeft} boxSize={3} />}
          >
            عرض الكل
          </Button>
        </Flex>

        {groupsLoading ? (
          <Flex justify="center" py={8}>
            <Spinner color={ACCENT} thickness="3px" />
          </Flex>
        ) : groups.length === 0 ? (
          <EmptyState
            icon={FaLayerGroup}
            title="لا توجد مجموعات بعد"
            description="أنشئ أول مجموعة للسنتر لبدء تسجيل الطلاب والحضور"
            action={
              <Button
                as={RouterLink}
                to="/center-mgmt/groups"
                bg={ACCENT}
                color="white"
                borderRadius="xl"
                leftIcon={<FaPlus />}
                _hover={{ bg: ACCENT_HOVER }}
              >
                إنشاء مجموعة
              </Button>
            }
          />
        ) : (
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={3}>
            {groups.map((group) => {
              const id = field(group, "id", "group_id", "groupId");
              const gradeId = field(group, "grade_id", "gradeId");
              return (
                <AvailableGroupCard
                  key={id}
                  group={group}
                  gradeName={gradeMap.get(String(gradeId)) || field(group, "grade_name", "gradeName")}
                  onOpen={() => navigate(`/center-mgmt/groups/${id}`)}
                />
              );
            })}
          </SimpleGrid>
        )}
      </Surface>
    </Box>
  );
}
