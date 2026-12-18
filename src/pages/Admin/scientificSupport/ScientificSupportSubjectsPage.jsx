import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  Icon,
  SimpleGrid,
  Spinner,
  Switch,
  Text,
  useColorModeValue,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { FaBookOpen, FaRobot, FaSync } from "react-icons/fa";
import { Link as RouterLink } from "react-router-dom";
import {
  fetchAdminScientificSubjects,
  migrateLegacyScientificFiles,
  setSubjectActive,
} from "../../../api/scientificSupportApi";

export default function ScientificSupportSubjectsPage() {
  const token = localStorage.getItem("token");
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [migrating, setMigrating] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const pageBg = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.600");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      setSubjects(await fetchAdminScientificSubjects(token));
    } catch (err) {
      toast({
        title: "فشل تحميل المواد",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [token, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const onToggle = async (subject, next) => {
    try {
      setTogglingId(subject.id);
      await setSubjectActive(subject.id, next, token);
      setSubjects((prev) =>
        prev.map((s) => (s.id === subject.id ? { ...s, is_active: next } : s))
      );
    } catch (err) {
      toast({
        title: "فشل التحديث",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setTogglingId(null);
    }
  };

  const onMigrate = async () => {
    try {
      setMigrating(true);
      const result = await migrateLegacyScientificFiles(token);
      toast({
        title: "اكتمل الترحيل",
        description: `تم ترحيل ${result?.migrated ?? 0} وتخطي ${result?.skipped ?? 0}`,
        status: "success",
        isClosable: true,
      });
      load();
    } catch (err) {
      toast({
        title: "فشل الترحيل",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setMigrating(false);
    }
  };

  return (
    <Box minH="100vh" bg={pageBg} py={6} dir="rtl">
      <Container maxW="6xl">
        <VStack align="stretch" spacing={5}>
          <Flex justify="space-between" align="start" gap={3} flexWrap="wrap">
            <Box>
              <HStack spacing={3}>
                <Icon as={FaRobot} boxSize={6} color="blue.500" />
                <Heading size="lg">إدارة الدعم العلمي</Heading>
              </HStack>
              <Text mt={2} color="gray.500" maxW="2xl">
                المواد من بنك الأسئلة. أضف دروسًا علمية وملفات شرح مشتركة لكل مادة، واربط المدرسين.
              </Text>
            </Box>
            <HStack>
              <Button
                leftIcon={<FaSync />}
                variant="outline"
                onClick={onMigrate}
                isLoading={migrating}
              >
                ترحيل الملفات القديمة
              </Button>
              <Button onClick={load} isLoading={loading}>
                تحديث
              </Button>
            </HStack>
          </Flex>

          {loading ? (
            <Flex justify="center" py={16}>
              <Spinner size="lg" />
            </Flex>
          ) : (
            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
              {subjects.map((subject) => (
                <Box
                  key={subject.id}
                  bg={cardBg}
                  border="1px solid"
                  borderColor={border}
                  borderRadius="xl"
                  p={4}
                >
                  <Flex justify="space-between" align="start" mb={3}>
                    <Box>
                      <Heading size="sm">{subject.name}</Heading>
                      <Text fontSize="sm" color="gray.500" mt={1}>
                        {subject.grade_name || "—"} · {subject.question_bank_name || "بنك أسئلة"}
                      </Text>
                    </Box>
                    <Switch
                      isChecked={!!subject.is_active}
                      isDisabled={togglingId === subject.id}
                      onChange={(e) => onToggle(subject, e.target.checked)}
                      colorScheme="green"
                    />
                  </Flex>
                  <HStack spacing={2} mb={4} flexWrap="wrap">
                    <Badge colorScheme="purple">{subject.lessons_count ?? 0} درس</Badge>
                    <Badge colorScheme="blue">{subject.teachers_count ?? 0} مدرس</Badge>
                    <Badge colorScheme="teal">{subject.files_count ?? 0} ملف</Badge>
                  </HStack>
                  <Button
                    as={RouterLink}
                    to={`/admin/scientific-support/${subject.id}`}
                    leftIcon={<FaBookOpen />}
                    colorScheme="blue"
                    w="full"
                    size="sm"
                  >
                    إدارة الدروس والملفات
                  </Button>
                </Box>
              ))}
              {!subjects.length && (
                <Text color="gray.500">لا توجد مواد بعد. أنشئ موادًا من بنك الأسئلة أولًا.</Text>
              )}
            </SimpleGrid>
          )}
        </VStack>
      </Container>
    </Box>
  );
}
