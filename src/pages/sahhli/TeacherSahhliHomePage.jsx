import React, { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  SimpleGrid,
  Skeleton,
  Text,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import {
  FiBarChart2,
  FiCamera,
  FiCheckCircle,
  FiCheckSquare,
  FiEdit3,
  FiFileText,
  FiMoreVertical,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
} from "react-icons/fi";
import { deleteSahhliHomework, fetchSahhliHomeworks } from "../../api/sahhliApi";
import { HomeworkStatusBadge, SahhliCard, SahhliHeader, SahhliPage } from "./SahhliUi";

const HOW_IT_WORKS = [
  { icon: FiUploadCloud, title: "ارفع نموذج الإجابة", desc: "صوّر الحل الصحيح مرة واحدة، اختيار أو مقالي بخط اليد" },
  { icon: FiCamera, title: "صوّر ورقة الطالب", desc: "صفحة أو أكتر، والأداة بترفض الصور غير الواضحة" },
  { icon: FiCheckCircle, title: "استلم النتيجة", desc: "درجة كل سؤال مع التوضيح، وتقدر تعدّل أي درجة" },
];

function StatCard({ icon, label, value, color }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  return (
    <SahhliCard p={4}>
      <HStack spacing={3}>
        <Flex boxSize={11} borderRadius="xl" bg={`${color}.50`} color={`${color}.500`} align="center" justify="center">
          <Icon as={icon} boxSize={5} />
        </Flex>
        <Box>
          <Text fontSize="sm" color={muted}>
            {label}
          </Text>
          <Text fontSize="2xl" fontWeight="bold" lineHeight="short">
            {value}
          </Text>
        </Box>
      </HStack>
    </SahhliCard>
  );
}

export default function TeacherSahhliHomePage() {
  const token = localStorage.getItem("token");
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const muted = useColorModeValue("gray.500", "gray.400");
  const stepBg = useColorModeValue("orange.50", "whiteAlpha.100");

  const load = useCallback(async () => {
    try {
      setRows(await fetchSahhliHomeworks(token));
    } catch (e) {
      toast({ title: e?.response?.data?.error || "تعذر تحميل الواجبات", status: "error" });
    } finally {
      setLoading(false);
    }
  }, [token, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!rows.some((r) => r.key_status === "processing")) return undefined;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [rows, load]);

  const onDelete = async (id) => {
    if (!window.confirm("حذف هذا الواجب وكل نتائج التصحيح؟")) return;
    try {
      await deleteSahhliHomework(id, token);
      await load();
    } catch (e) {
      toast({ title: e?.response?.data?.error || "تعذر الحذف", status: "error" });
    }
  };

  const totalCorrections = rows.reduce((acc, r) => acc + Number(r.corrections_count || 0), 0);
  const readyCount = rows.filter((r) => r.key_status === "ready").length;

  return (
    <SahhliPage>
      <SahhliHeader
        title="صححلي"
        subtitle="صحح أوراق الطلاب في ثواني بمقارنتها بنموذج إجابتك"
        icon={FiCheckSquare}
        actions={
          <Button
            as={RouterLink}
            to="/sahhli/new"
            leftIcon={<FiPlus />}
            bg="white"
            color="orange.600"
            _hover={{ bg: "orange.50" }}
            size="lg"
          >
            إنشاء واجب
          </Button>
        }
      />

      {loading ? (
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} h="170px" borderRadius="2xl" />
          ))}
        </SimpleGrid>
      ) : rows.length === 0 ? (
        <SahhliCard textAlign="center" py={10}>
          <Heading size="md" mb={2}>
            ابدأ أول واجب
          </Heading>
          <Text color={muted} mb={8}>
            3 خطوات بسيطة وتبدأ تصحح
          </Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={8}>
            {HOW_IT_WORKS.map((s, i) => (
              <Box key={s.title} bg={stepBg} borderRadius="xl" p={5}>
                <Flex
                  boxSize={12}
                  mx="auto"
                  mb={3}
                  borderRadius="full"
                  bg="orange.500"
                  color="white"
                  align="center"
                  justify="center"
                >
                  <Icon as={s.icon} boxSize={5} />
                </Flex>
                <Text fontWeight="bold" mb={1}>
                  {i + 1}. {s.title}
                </Text>
                <Text fontSize="sm" color={muted}>
                  {s.desc}
                </Text>
              </Box>
            ))}
          </SimpleGrid>
          <Button as={RouterLink} to="/sahhli/new" colorScheme="orange" size="lg" leftIcon={<FiPlus />}>
            إنشاء أول واجب
          </Button>
        </SahhliCard>
      ) : (
        <>
          <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={4} mb={6}>
            <StatCard icon={FiFileText} label="الواجبات" value={rows.length} color="orange" />
            <StatCard icon={FiCheckCircle} label="جاهزة للتصحيح" value={readyCount} color="green" />
            <StatCard icon={FiBarChart2} label="أوراق متصححة" value={totalCorrections} color="blue" />
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {rows.map((hw) => (
              <SahhliCard key={hw.id} p={5} _hover={{ boxShadow: "md" }} transition="box-shadow .15s">
                <Flex justify="space-between" align="flex-start" gap={2} mb={3}>
                  <HStack spacing={3} align="flex-start" minW={0}>
                    <Flex
                      boxSize={10}
                      flexShrink={0}
                      borderRadius="lg"
                      bg="orange.50"
                      color="orange.500"
                      align="center"
                      justify="center"
                    >
                      <Icon as={FiFileText} />
                    </Flex>
                    <Box minW={0}>
                      <Heading size="sm" noOfLines={1} mb={1}>
                        {hw.title}
                      </Heading>
                      <HomeworkStatusBadge status={hw.key_status} />
                    </Box>
                  </HStack>
                  <Menu placement="bottom-start">
                    <MenuButton as={IconButton} icon={<FiMoreVertical />} variant="ghost" size="sm" aria-label="خيارات" />
                    <MenuList>
                      <MenuItem as={RouterLink} to={`/sahhli/${hw.id}/edit`} icon={<FiEdit3 />}>
                        تعديل نموذج الإجابة
                      </MenuItem>
                      <MenuItem icon={<FiTrash2 />} color="red.500" onClick={() => onDelete(hw.id)}>
                        حذف الواجب
                      </MenuItem>
                    </MenuList>
                  </Menu>
                </Flex>
                <HStack spacing={4} fontSize="sm" color={muted} mb={4}>
                  <Text>صفحات النموذج: {hw.key_pages_count || 0}</Text>
                  <Text>أوراق متصححة: {hw.corrections_count || 0}</Text>
                </HStack>
                <HStack spacing={2}>
                  <Button
                    {...(hw.key_status === "ready" ? { as: RouterLink, to: `/sahhli/${hw.id}/correct` } : {})}
                    colorScheme="orange"
                    leftIcon={<FiCamera />}
                    flex={1}
                    isDisabled={hw.key_status !== "ready"}
                  >
                    صحح ورقة طالب
                  </Button>
                  <Button
                    as={RouterLink}
                    to={`/sahhli/${hw.id}/results`}
                    variant="outline"
                    leftIcon={<FiBarChart2 />}
                    flex={1}
                  >
                    النتائج
                  </Button>
                </HStack>
              </SahhliCard>
            ))}
          </SimpleGrid>
        </>
      )}
    </SahhliPage>
  );
}
