import { useMemo } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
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
} from "react-icons/fa";
import { useDashboard, useGroups, usePlatformGrades } from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { ACCENT, BRAND_ORANGE, field, formatMoney, MONTH_NAMES } from "./centerMgmtUtils";
import { EmptyState, LoadingBlock, PageHeader, Surface, StatusBadge } from "./components/UiBits";

const PRIMARY_QUICK = [
  {
    to: "groups",
    label: "المجموعات",
    desc: "إنشاء وإدارة مجموعات السنتر",
    icon: FaLayerGroup,
    accent: ACCENT,
  },
  {
    to: "attendance",
    label: "تسجيل الحضور",
    desc: "مسح QR أو تسجيل يدوي",
    icon: FaQrcode,
    accent: BRAND_ORANGE,
  },
];

const SECONDARY_QUICK = [
  { to: "students", label: "الطلاب", desc: "عرض كل طلاب السنتر" },
  { to: "subscriptions", label: "الشهر المالي", desc: "فتح شهر وتحديد المجددين" },
  { to: "payments", label: "المدفوعات", desc: "تسجيل دفعات جزئية/كاملة" },
];

function MetricChip({ label, value, color = "gray" }) {
  const bg = useColorModeValue(`${color}.50`, "whiteAlpha.100");
  const valueColor = useColorModeValue("gray.800", "white");

  return (
    <Flex
      direction="column"
      gap={0.5}
      px={3.5}
      py={2.5}
      borderRadius="xl"
      bg={bg}
      minW={{ base: "calc(50% - 6px)", sm: "auto" }}
      flex={{ base: "1 1 auto", sm: "0 0 auto" }}
    >
      <Text fontSize="10px" fontWeight="semibold" color="gray.500">
        {label}
      </Text>
      <Text fontSize={{ base: "md", md: "lg" }} fontWeight="black" color={valueColor} lineHeight="1.2">
        {value}
      </Text>
    </Flex>
  );
}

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
      p={{ base: 3.5, md: 4 }}
      borderRadius="2xl"
      borderWidth="1px"
      borderColor={border}
      bg={cardBg}
      transition="all 0.18s ease"
      _hover={{ borderColor: hoverBorder, transform: "translateY(-1px)", shadow: "sm" }}
      onClick={onOpen}
    >
      <Flex justify="space-between" align="flex-start" gap={3} mb={3}>
        <HStack spacing={3} align="flex-start" minW={0} flex={1}>
          <Flex
            w={10}
            h={10}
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
        <HStack spacing={2} flexShrink={0}>
          <StatusBadge scheme={paused ? "orange" : "green"}>
            {paused ? "متوقفة" : "نشطة"}
          </StatusBadge>
          <Icon as={FaChevronLeft} color={muted} boxSize={3} />
        </HStack>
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
  const softPanel = useColorModeValue("gray.50", "whiteAlpha.50");
  const titleColor = useColorModeValue("gray.900", "white");
  const presentBg = useColorModeValue("green.50", "whiteAlpha.100");
  const absentBg = useColorModeValue("red.50", "whiteAlpha.100");
  const lateBg = useColorModeValue("orange.50", "whiteAlpha.100");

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
    { label: "غير مدفوع", value: finances.unpaid_count ?? finances.unpaidCount ?? 0, scheme: "orange" },
    { label: "جزئي", value: finances.partial_count ?? finances.partialCount ?? 0, scheme: "yellow" },
    { label: "معفى", value: finances.exempt_count ?? finances.exemptCount ?? 0, scheme: "purple" },
  ];

  const groups = groupsData?.items || [];

  return (
    <Box>
      <PageHeader
        title="لوحة التحكم"
        description={`ملخص سنتر المدرس · ${monthLabel}`}
      />

      <Surface mb={{ base: 4, md: 5 }} p={{ base: 3.5, md: 5 }}>
        <Flex
          direction={{ base: "column", md: "row" }}
          gap={{ base: 4, md: 6 }}
          align={{ base: "stretch", md: "center" }}
        >
          <HStack spacing={3} flexShrink={0} flexWrap="wrap">
            <MetricChip
              label="المجموعات"
              value={field(data, "groups_count", "groupsCount") ?? 0}
              color="teal"
            />
            <MetricChip
              label="الطلاب"
              value={field(data, "students_count", "studentsCount") ?? 0}
              color="blue"
            />
          </HStack>

          <Box flex={1} minW={0}>
            <Text fontSize="xs" fontWeight="bold" color={muted} mb={2}>
              مالية الشهر
            </Text>
            <Flex gap={2} flexWrap="wrap">
              <MetricChip label="المتوقّع" value={formatMoney(finances.expected)} color="purple" />
              <MetricChip label="المحصّل" value={formatMoney(finances.collected)} color="green" />
              <MetricChip label="المتبقي" value={formatMoney(finances.remaining)} color="orange" />
            </Flex>
          </Box>
        </Flex>

        <Box h="1px" bg={outlineBorder} my={{ base: 3.5, md: 4 }} />

        <Flex
          direction={{ base: "column", sm: "row" }}
          justify="space-between"
          gap={3}
          align={{ base: "stretch", sm: "center" }}
        >
          <Box>
            <Text fontSize="xs" fontWeight="bold" color={muted} mb={2}>
              حضور اليوم
            </Text>
            <HStack spacing={2} flexWrap="wrap">
              <HStack spacing={1.5} px={3} py={1.5} borderRadius="full" bg={presentBg}>
                <Icon as={FaUserCheck} color="green.500" boxSize={3.5} />
                <Text fontSize="sm" fontWeight="bold">
                  حاضر {today.present ?? 0}
                </Text>
              </HStack>
              <HStack spacing={1.5} px={3} py={1.5} borderRadius="full" bg={absentBg}>
                <Icon as={FaUserTimes} color="red.500" boxSize={3.5} />
                <Text fontSize="sm" fontWeight="bold">
                  غائب {today.absent ?? 0}
                </Text>
              </HStack>
              <HStack spacing={1.5} px={3} py={1.5} borderRadius="full" bg={lateBg}>
                <Icon as={FaUserClock} color="orange.500" boxSize={3.5} />
                <Text fontSize="sm" fontWeight="bold">
                  متأخر {today.late ?? 0}
                </Text>
              </HStack>
            </HStack>
          </Box>

          <Box>
            <Text fontSize="xs" fontWeight="bold" color={muted} mb={2}>
              حالة الاشتراكات
            </Text>
            <HStack spacing={2} flexWrap="wrap">
              {statusItems.map((item) => (
                <Badge
                  key={item.label}
                  colorScheme={item.scheme}
                  borderRadius="full"
                  px={2.5}
                  py={1}
                  fontSize="xs"
                  fontWeight="bold"
                >
                  {item.label}: {item.value}
                </Badge>
              ))}
            </HStack>
          </Box>
        </Flex>
      </Surface>

      <Surface mb={{ base: 4, md: 5 }}>
        <Flex justify="space-between" align="center" mb={4} gap={2}>
          <Text fontWeight="black" color={titleColor}>
            اختصارات سريعة
          </Text>
          <Badge
            borderRadius="full"
            px={2.5}
            bg="blue.50"
            color={ACCENT}
            _dark={{ bg: "whiteAlpha.100" }}
          >
            سنتر المدرس
          </Badge>
        </Flex>

        <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} mb={3}>
          {PRIMARY_QUICK.map((item) => (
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
              borderWidth="1px"
              bg={softPanel}
              _hover={{ bg: hoverBg, borderColor: "blue.200" }}
            >
              <HStack spacing={3.5} align="center" w="full">
                <Flex
                  w={11}
                  h={11}
                  borderRadius="xl"
                  bg="white"
                  _dark={{ bg: "gray.800" }}
                  align="center"
                  justify="center"
                  flexShrink={0}
                  borderWidth="1px"
                  borderColor={outlineBorder}
                >
                  <Icon as={item.icon} color={item.accent} boxSize={5} />
                </Flex>
                <Box textAlign="right" flex={1} minW={0}>
                  <Text fontWeight="black" fontSize="md">
                    {item.label}
                  </Text>
                  <Text fontSize="xs" color={muted} fontWeight="normal" mt={0.5}>
                    {item.desc}
                  </Text>
                </Box>
                <Icon as={FaChevronLeft} boxSize={3} color="gray.400" />
              </HStack>
            </Button>
          ))}
        </SimpleGrid>

        <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={2.5}>
          {SECONDARY_QUICK.map((item) => (
            <Button
              key={item.to}
              as={RouterLink}
              to={`/center-mgmt/${item.to}`}
              variant="ghost"
              justifyContent="space-between"
              h="auto"
              py={3}
              px={3.5}
              borderRadius="xl"
              borderWidth="1px"
              borderColor={outlineBorder}
              _hover={{ bg: hoverBg }}
              rightIcon={<Icon as={FaChevronLeft} boxSize={3} color="gray.400" />}
            >
              <Box textAlign="right">
                <Text fontWeight="bold" fontSize="sm">
                  {item.label}
                </Text>
                <Text fontSize="xs" color={muted} fontWeight="normal" mt={0.5} noOfLines={1}>
                  {item.desc}
                </Text>
              </Box>
            </Button>
          ))}
        </SimpleGrid>
      </Surface>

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
            الكل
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
                _hover={{ bg: "#2B6CB0" }}
              >
                إنشاء مجموعة
              </Button>
            }
          />
        ) : (
          <VStack spacing={3} align="stretch">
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
          </VStack>
        )}
      </Surface>
    </Box>
  );
}
