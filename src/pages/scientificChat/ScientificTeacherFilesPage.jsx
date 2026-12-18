import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Center,
  Container,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  SimpleGrid,
  Spinner,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  useColorModeValue,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  FaArrowRight,
  FaBook,
  FaComments,
  FaFileAlt,
  FaRobot,
  FaSync,
  FaTrash,
  FaUpload,
} from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import TeacherStudentChatsPanel from "../../components/scientificChat/TeacherStudentChatsPanel";
import {
  deleteTeacherKnowledgeFile,
  fetchTeacherLessonFiles,
  fetchTeacherScientificLessons,
  fetchTeacherScientificSubjects,
  processingStatusMeta,
  reprocessTeacherKnowledgeFile,
  uploadTeacherLessonFiles,
} from "../../api/scientificSupportApi";

const ScientificTeacherFilesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "chats" ? 1 : 0;
  const initialCourseId = searchParams.get("courseId") || "";
  const [tabIndex, setTabIndex] = useState(initialTab);
  const token = localStorage.getItem("token");
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [subjects, setSubjects] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [adminFiles, setAdminFiles] = useState([]);
  const [teacherFiles, setTeacherFiles] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const pageBg = useColorModeValue("gray.100", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const subTextColor = useColorModeValue("gray.600", "gray.400");
  const headerGradient = useColorModeValue(
    "linear(to-l, blue.600, blue.500)",
    "linear(to-l, blue.700, blue.600)"
  );
  const fileCardBg = useColorModeValue("gray.50", "gray.900");

  useEffect(() => {
    setTabIndex(searchParams.get("tab") === "chats" ? 1 : 0);
  }, [searchParams]);

  const loadSubjects = useCallback(async () => {
    if (!token) return;
    try {
      setLoadingSubjects(true);
      setError(null);
      const list = await fetchTeacherScientificSubjects(token);
      setSubjects(list);
      if (list.length && !selectedSubjectId) setSelectedSubjectId(list[0].id);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "فشل تحميل المواد");
      setSubjects([]);
    } finally {
      setLoadingSubjects(false);
    }
  }, [token, selectedSubjectId]);

  const loadLessons = useCallback(async () => {
    if (!token || !selectedSubjectId) {
      setLessons([]);
      return;
    }
    try {
      setLoadingLessons(true);
      const list = await fetchTeacherScientificLessons(selectedSubjectId, token);
      setLessons(list);
      if (list.length) setSelectedLessonId(list[0].id);
      else setSelectedLessonId(null);
    } catch (err) {
      toast({
        title: "فشل جلب الدروس",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
      setLessons([]);
    } finally {
      setLoadingLessons(false);
    }
  }, [token, selectedSubjectId, toast]);

  const loadFiles = useCallback(async () => {
    if (!token || !selectedLessonId) {
      setAdminFiles([]);
      setTeacherFiles([]);
      return;
    }
    try {
      setLoadingFiles(true);
      const data = await fetchTeacherLessonFiles(selectedLessonId, token);
      setAdminFiles(data.admin_files || []);
      setTeacherFiles(data.teacher_files || []);
    } catch (err) {
      toast({
        title: "فشل جلب الملفات",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setLoadingFiles(false);
    }
  }, [token, selectedLessonId, toast]);

  useEffect(() => {
    loadSubjects();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadLessons();
  }, [loadLessons]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const onUpload = async (e) => {
    const list = Array.from(e?.target?.files || []);
    if (!list.length || !selectedLessonId) return;
    try {
      setUploading(true);
      await uploadTeacherLessonFiles(selectedLessonId, list, token);
      toast({
        title: "تم رفع الملفات",
        description: "بدأت معالجة الملفات بواسطة AI",
        status: "success",
        isClosable: true,
      });
      loadFiles();
    } catch (err) {
      toast({
        title: "خطأ في الرفع",
        description: err?.response?.data?.error || err?.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const FileCard = ({ file, canManage }) => {
    const meta = processingStatusMeta(file.processing_status);
    return (
      <Box
        p={3}
        border="1px solid"
        borderColor={borderColor}
        borderRadius="lg"
        bg={fileCardBg}
      >
        <Flex justify="space-between" gap={2} align="start">
          <Box>
            <Text fontWeight="bold" fontSize="sm">
              {file.file_name}
            </Text>
            <HStack mt={1} spacing={2} flexWrap="wrap">
              <Badge colorScheme={meta.colorScheme}>{meta.label}</Badge>
              {!canManage && <Badge>أدمن · للقراءة فقط</Badge>}
            </HStack>
            {file.processing_error && (
              <Text mt={1} fontSize="xs" color="red.500">
                {file.processing_error}
              </Text>
            )}
          </Box>
          {canManage && (
            <HStack>
              {file.processing_status === "failed" && (
                <Button
                  size="xs"
                  onClick={async () => {
                    await reprocessTeacherKnowledgeFile(file.id, token);
                    loadFiles();
                  }}
                >
                  إعادة
                </Button>
              )}
              <IconButton
                aria-label="delete"
                icon={<FaTrash />}
                size="xs"
                colorScheme="red"
                variant="ghost"
                onClick={async () => {
                  await deleteTeacherKnowledgeFile(file.id, token);
                  loadFiles();
                }}
              />
            </HStack>
          )}
        </Flex>
      </Box>
    );
  };

  return (
    <Box minH="100vh" bg={pageBg} py={{ base: 4, md: 8 }} dir="rtl">
      <Container maxW="6xl">
        <VStack spacing={5} align="stretch">
          <Box
            borderRadius="2xl"
            overflow="hidden"
            bgGradient={headerGradient}
            color="white"
            p={{ base: 4, md: 6 }}
          >
            <HStack align="start" spacing={3}>
              <Flex
                boxSize={12}
                borderRadius="xl"
                bg="whiteAlpha.200"
                align="center"
                justify="center"
              >
                <Icon as={FaRobot} boxSize={6} />
              </Flex>
              <Box flex={1}>
                <Heading size="md" fontWeight="black">
                  الدعم العلمي
                </Heading>
                <Text fontSize="sm" color="whiteAlpha.900" mt={1} maxW="3xl" lineHeight="1.7">
                  موادك المعيّنة من الأدمن، دروس المنهج، ملفات الشرح المشتركة، وملفاتك الإضافية الخاصة.
                </Text>
              </Box>
            </HStack>
          </Box>

          <Tabs
            index={tabIndex}
            onChange={(idx) => {
              setTabIndex(idx);
              const next = new URLSearchParams(searchParams);
              if (idx === 1) next.set("tab", "chats");
              else next.delete("tab");
              setSearchParams(next, { replace: true });
            }}
            colorScheme="blue"
            variant="enclosed"
            isFitted
          >
            <TabList
              bg={cardBg}
              border="1px solid"
              borderColor={borderColor}
              borderRadius="xl"
              p={1}
              gap={1}
            >
              <Tab borderRadius="lg" fontWeight="bold" _selected={{ bg: "blue.500", color: "white" }}>
                <Icon as={FaFileAlt} ml={2} />
                المواد والملفات
              </Tab>
              <Tab
                borderRadius="lg"
                fontWeight="bold"
                _selected={{ bg: "orange.500", color: "white" }}
              >
                <Icon as={FaComments} ml={2} />
                مراجعة شات الطلاب
              </Tab>
            </TabList>

            <TabPanels mt={4}>
              <TabPanel px={0}>
                {loadingSubjects ? (
                  <Center py={12}>
                    <Spinner />
                  </Center>
                ) : error ? (
                  <Alert status="error">
                    <AlertIcon />
                    {error}
                  </Alert>
                ) : !subjects.length ? (
                  <Alert status="warning">
                    <AlertIcon />
                    لا توجد مواد مرتبطة بحسابك بعد. تواصل مع الأدمن لربط مادة من بنك الأسئلة.
                  </Alert>
                ) : (
                  <VStack align="stretch" spacing={4}>
                    <Box>
                      <Text fontWeight="bold" mb={2}>
                        المواد
                      </Text>
                      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                        {subjects.map((s) => (
                          <Box
                            key={s.id}
                            p={4}
                            bg={cardBg}
                            border="2px solid"
                            borderColor={selectedSubjectId === s.id ? "blue.400" : borderColor}
                            borderRadius="xl"
                            cursor="pointer"
                            onClick={() => setSelectedSubjectId(s.id)}
                          >
                            <HStack mb={2}>
                              <Icon as={FaBook} color="blue.500" />
                              <Heading size="sm">{s.name}</Heading>
                            </HStack>
                            <Text fontSize="sm" color={subTextColor}>
                              {s.grade_name || "—"}
                            </Text>
                            <HStack mt={2} spacing={2}>
                              <Badge>{s.lessons_count ?? 0} درس</Badge>
                              <Badge colorScheme="purple">
                                أدمن {s.admin_files_count ?? 0}
                              </Badge>
                              <Badge colorScheme="teal">
                                ملفي {s.teacher_files_count ?? 0}
                              </Badge>
                            </HStack>
                          </Box>
                        ))}
                      </SimpleGrid>
                    </Box>

                    <Flex gap={4} direction={{ base: "column", lg: "row" }}>
                      <Box
                        w={{ base: "100%", lg: "280px" }}
                        bg={cardBg}
                        border="1px solid"
                        borderColor={borderColor}
                        borderRadius="xl"
                        p={3}
                      >
                        <Heading size="xs" mb={3}>
                          الدروس
                        </Heading>
                        {loadingLessons ? (
                          <Center py={6}>
                            <Spinner size="sm" />
                          </Center>
                        ) : (
                          <VStack align="stretch" spacing={2}>
                            {lessons.map((lesson) => (
                              <Button
                                key={lesson.id}
                                justifyContent="space-between"
                                variant={selectedLessonId === lesson.id ? "solid" : "outline"}
                                colorScheme={selectedLessonId === lesson.id ? "blue" : "gray"}
                                size="sm"
                                onClick={() => setSelectedLessonId(lesson.id)}
                                rightIcon={<FaArrowRight />}
                              >
                                {lesson.name}
                              </Button>
                            ))}
                            {!lessons.length && (
                              <Text fontSize="sm" color={subTextColor}>
                                لا دروس علمية لهذه المادة بعد
                              </Text>
                            )}
                          </VStack>
                        )}
                      </Box>

                      <Box flex={1}>
                        <Flex justify="space-between" mb={3} gap={2} flexWrap="wrap">
                          <Heading size="sm">ملفات الدرس</Heading>
                          <HStack>
                            <input
                              ref={fileInputRef}
                              type="file"
                              multiple
                              hidden
                              accept=".txt,.md,.pdf,.doc,.docx,.ppt,.pptx,image/*"
                              onChange={onUpload}
                            />
                            <Button
                              size="sm"
                              leftIcon={<FaUpload />}
                              colorScheme="orange"
                              isDisabled={!selectedLessonId}
                              isLoading={uploading}
                              onClick={() => fileInputRef.current?.click()}
                            >
                              رفع ملفاتي
                            </Button>
                            <Button
                              size="sm"
                              leftIcon={<FaSync />}
                              variant="outline"
                              isDisabled={!selectedLessonId}
                              onClick={loadFiles}
                              isLoading={loadingFiles}
                            >
                              تحديث
                            </Button>
                          </HStack>
                        </Flex>

                        {loadingFiles ? (
                          <Center py={10}>
                            <Spinner />
                          </Center>
                        ) : !selectedLessonId ? (
                          <Alert status="info">
                            <AlertIcon />
                            اختر درسًا لعرض الملفات
                          </Alert>
                        ) : (
                          <VStack align="stretch" spacing={4}>
                            <Box
                              bg={cardBg}
                              border="1px solid"
                              borderColor={borderColor}
                              borderRadius="xl"
                              p={4}
                            >
                              <Heading size="xs" mb={3}>
                                ملفات الأدمن (مشتركة · للقراءة فقط)
                              </Heading>
                              <VStack align="stretch" spacing={2}>
                                {adminFiles.map((f) => (
                                  <FileCard key={f.id} file={f} canManage={false} />
                                ))}
                                {!adminFiles.length && (
                                  <Text fontSize="sm" color={subTextColor}>
                                    لا ملفات أدمن لهذا الدرس — يمكنك الاعتماد على ملفاتك فقط أو انتظار الأدمن.
                                  </Text>
                                )}
                              </VStack>
                            </Box>

                            <Box
                              bg={cardBg}
                              border="1px solid"
                              borderColor={borderColor}
                              borderRadius="xl"
                              p={4}
                            >
                              <Heading size="xs" mb={3}>
                                ملفاتي الإضافية
                              </Heading>
                              <VStack align="stretch" spacing={2}>
                                {teacherFiles.map((f) => (
                                  <FileCard key={f.id} file={f} canManage />
                                ))}
                                {!teacherFiles.length && (
                                  <Text fontSize="sm" color={subTextColor}>
                                    لم ترفع ملفات بعد. الدعم العلمي يعمل بملفات الأدمن إن وُجدت.
                                  </Text>
                                )}
                              </VStack>
                            </Box>
                          </VStack>
                        )}
                      </Box>
                    </Flex>
                  </VStack>
                )}
              </TabPanel>

              <TabPanel px={0}>
                <TeacherStudentChatsPanel initialCourseId={initialCourseId} />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </VStack>
      </Container>
    </Box>
  );
};

export default ScientificTeacherFilesPage;
