import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Icon,
  IconButton,
  Input,
  Spinner,
  Switch,
  Text,
  Textarea,
  useColorModeValue,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  FaArrowRight,
  FaPlus,
  FaSync,
  FaTrash,
  FaUpload,
} from "react-icons/fa";
import { Link as RouterLink, useParams } from "react-router-dom";
import {
  assignTeacherToSubject,
  createAdminLesson,
  deleteAdminKnowledgeFile,
  deleteAdminLesson,
  fetchAdminLessonFiles,
  fetchAdminLessons,
  fetchSubjectTeachers,
  processingStatusMeta,
  removeTeacherFromSubject,
  reprocessAdminKnowledgeFile,
  updateAdminLesson,
  uploadAdminLessonFiles,
} from "../../../api/scientificSupportApi";
import baseUrl from "../../../api/baseUrl";

export default function ScientificSupportSubjectDetailPage() {
  const { subjectId } = useParams();
  const token = localStorage.getItem("token");
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [lessons, setLessons] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filesLoading, setFilesLoading] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [teacherIdInput, setTeacherIdInput] = useState("");
  const [lessonForm, setLessonForm] = useState({ name: "", description: "" });

  const pageBg = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.600");
  const muted = useColorModeValue("gray.600", "gray.400");

  const loadBase = useCallback(async () => {
    if (!token || !subjectId) return;
    try {
      setLoading(true);
      const [ls, ts] = await Promise.all([
        fetchAdminLessons(subjectId, token),
        fetchSubjectTeachers(subjectId, token),
      ]);
      setLessons(ls);
      setTeachers(ts);
      if (ls.length && !selectedLessonId) setSelectedLessonId(ls[0].id);
    } catch (err) {
      toast({
        title: "فشل التحميل",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [token, subjectId, toast, selectedLessonId]);

  const loadFiles = useCallback(async () => {
    if (!token || !selectedLessonId) {
      setFiles([]);
      return;
    }
    try {
      setFilesLoading(true);
      setFiles(await fetchAdminLessonFiles(selectedLessonId, token));
    } catch (err) {
      toast({
        title: "فشل جلب الملفات",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setFilesLoading(false);
    }
  }, [token, selectedLessonId, toast]);

  useEffect(() => {
    loadBase();
  }, [subjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const createLesson = async () => {
    if (!lessonForm.name.trim()) return;
    try {
      setSavingLesson(true);
      const lesson = await createAdminLesson(
        subjectId,
        { name: lessonForm.name.trim(), description: lessonForm.description || null },
        token
      );
      setLessonForm({ name: "", description: "" });
      setLessons((prev) => [...prev, lesson]);
      setSelectedLessonId(lesson.id);
      toast({ title: "تم إنشاء الدرس", status: "success", isClosable: true });
    } catch (err) {
      toast({
        title: "فشل إنشاء الدرس",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setSavingLesson(false);
    }
  };

  const toggleLesson = async (lesson) => {
    try {
      const updated = await updateAdminLesson(
        lesson.id,
        { is_active: !lesson.is_active },
        token
      );
      setLessons((prev) => prev.map((l) => (l.id === lesson.id ? updated : l)));
    } catch (err) {
      toast({
        title: "فشل التحديث",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    }
  };

  const removeLesson = async (lesson) => {
    if (!window.confirm(`حذف الدرس "${lesson.name}" وكل ملفاته؟`)) return;
    try {
      await deleteAdminLesson(lesson.id, token);
      setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
      if (selectedLessonId === lesson.id) setSelectedLessonId(null);
      toast({ title: "تم حذف الدرس", status: "success", isClosable: true });
    } catch (err) {
      toast({
        title: "فشل الحذف",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    }
  };

  const onUpload = async (e) => {
    const list = Array.from(e.target.files || []);
    if (!list.length || !selectedLessonId) return;
    try {
      setUploading(true);
      await uploadAdminLessonFiles(selectedLessonId, list, token);
      toast({ title: "تم رفع الملفات وبدأت المعالجة", status: "success", isClosable: true });
      loadFiles();
    } catch (err) {
      toast({
        title: "فشل الرفع",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const assignTeacher = async () => {
    const id = Number(teacherIdInput);
    if (!id) return;
    try {
      await assignTeacherToSubject(subjectId, id, token);
      setTeacherIdInput("");
      setTeachers(await fetchSubjectTeachers(subjectId, token));
      toast({ title: "تم ربط المدرس", status: "success", isClosable: true });
    } catch (err) {
      toast({
        title: "فشل الربط",
        description: err?.response?.data?.error || err.message,
        status: "error",
        isClosable: true,
      });
    }
  };

  const searchTeacherByPhone = async () => {
    const q = teacherIdInput.trim();
    if (!q) return;
    try {
      const { data } = await baseUrl.get(`/api/admin/teachers`, {
        params: { search: q, limit: 5 },
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = data?.teachers || data?.data || data || [];
      const first = Array.isArray(list) ? list[0] : null;
      if (!first?.id) {
        toast({ title: "لم يتم العثور على مدرس", status: "warning", isClosable: true });
        return;
      }
      await assignTeacherToSubject(subjectId, first.id, token);
      setTeacherIdInput("");
      setTeachers(await fetchSubjectTeachers(subjectId, token));
      toast({ title: `تم ربط ${first.name || first.id}`, status: "success", isClosable: true });
    } catch {
      // fallback: treat input as teacher id
      await assignTeacher();
    }
  };

  return (
    <Box minH="100vh" bg={pageBg} py={6} dir="rtl">
      <Container maxW="6xl">
        <VStack align="stretch" spacing={5}>
          <HStack justify="space-between" flexWrap="wrap">
            <Button
              as={RouterLink}
              to="/admin/scientific-support"
              leftIcon={<FaArrowRight />}
              variant="ghost"
            >
              رجوع للمواد
            </Button>
          </HStack>

          {loading ? (
            <Flex justify="center" py={16}>
              <Spinner size="lg" />
            </Flex>
          ) : (
            <Flex gap={4} direction={{ base: "column", lg: "row" }} align="stretch">
              <Box
                w={{ base: "100%", lg: "320px" }}
                bg={cardBg}
                border="1px solid"
                borderColor={border}
                borderRadius="xl"
                p={4}
              >
                <Heading size="sm" mb={3}>
                  الدروس العلمية
                </Heading>
                <VStack align="stretch" spacing={2} mb={4}>
                  {lessons.map((lesson) => (
                    <Flex
                      key={lesson.id}
                      p={3}
                      borderRadius="lg"
                      border="1px solid"
                      borderColor={selectedLessonId === lesson.id ? "blue.400" : border}
                      bg={selectedLessonId === lesson.id ? "blue.50" : "transparent"}
                      cursor="pointer"
                      onClick={() => setSelectedLessonId(lesson.id)}
                      justify="space-between"
                      align="center"
                      gap={2}
                    >
                      <Box flex={1}>
                        <Text fontWeight="bold" fontSize="sm">
                          {lesson.name}
                        </Text>
                        <HStack mt={1} spacing={1}>
                          <Badge>{lesson.files_count ?? 0} ملف</Badge>
                          {!lesson.is_active && <Badge colorScheme="red">معطّل</Badge>}
                        </HStack>
                      </Box>
                      <HStack>
                        <Switch
                          size="sm"
                          isChecked={!!lesson.is_active}
                          onChange={(e) => {
                            e.stopPropagation();
                            toggleLesson(lesson);
                          }}
                        />
                        <IconButton
                          aria-label="delete"
                          icon={<FaTrash />}
                          size="xs"
                          colorScheme="red"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeLesson(lesson);
                          }}
                        />
                      </HStack>
                    </Flex>
                  ))}
                  {!lessons.length && <Text color={muted}>لا دروس بعد</Text>}
                </VStack>

                <Divider mb={3} />
                <FormControl mb={2}>
                  <FormLabel fontSize="sm">درس جديد</FormLabel>
                  <Input
                    value={lessonForm.name}
                    onChange={(e) => setLessonForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="اسم الدرس"
                    mb={2}
                  />
                  <Textarea
                    value={lessonForm.description}
                    onChange={(e) =>
                      setLessonForm((f) => ({ ...f, description: e.target.value }))
                    }
                    placeholder="وصف مختصر (اختياري)"
                    rows={2}
                    mb={2}
                  />
                  <Button
                    leftIcon={<FaPlus />}
                    colorScheme="blue"
                    size="sm"
                    w="full"
                    onClick={createLesson}
                    isLoading={savingLesson}
                  >
                    إضافة درس
                  </Button>
                </FormControl>

                <Divider my={4} />
                <Heading size="xs" mb={2}>
                  المدرسون المرتبطون
                </Heading>
                <VStack align="stretch" spacing={2} mb={3}>
                  {teachers.map((t) => (
                    <Flex key={t.id || t.teacher_id} justify="space-between" align="center">
                      <Text fontSize="sm">{t.teacher_name || t.teacher_id}</Text>
                      <IconButton
                        aria-label="remove"
                        icon={<FaTrash />}
                        size="xs"
                        variant="ghost"
                        colorScheme="red"
                        onClick={async () => {
                          await removeTeacherFromSubject(subjectId, t.teacher_id, token);
                          setTeachers(await fetchSubjectTeachers(subjectId, token));
                        }}
                      />
                    </Flex>
                  ))}
                  {!teachers.length && <Text fontSize="sm" color={muted}>لا مدرسين</Text>}
                </VStack>
                <HStack>
                  <Input
                    size="sm"
                    placeholder="ID مدرس أو بحث"
                    value={teacherIdInput}
                    onChange={(e) => setTeacherIdInput(e.target.value)}
                  />
                  <Button size="sm" onClick={searchTeacherByPhone}>
                    ربط
                  </Button>
                </HStack>
              </Box>

              <Box
                flex={1}
                bg={cardBg}
                border="1px solid"
                borderColor={border}
                borderRadius="xl"
                p={4}
              >
                <Flex justify="space-between" align="center" mb={4} gap={2} flexWrap="wrap">
                  <Heading size="sm">ملفات الأدمن للدرس</Heading>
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
                      leftIcon={<Icon as={FaUpload} />}
                      colorScheme="blue"
                      isDisabled={!selectedLessonId}
                      isLoading={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      رفع ملفات
                    </Button>
                    <Button
                      size="sm"
                      leftIcon={<FaSync />}
                      variant="outline"
                      isDisabled={!selectedLessonId}
                      onClick={loadFiles}
                      isLoading={filesLoading}
                    >
                      تحديث الحالة
                    </Button>
                  </HStack>
                </Flex>

                {!selectedLessonId ? (
                  <Alert status="info">
                    <AlertIcon />
                    اختر درسًا أو أنشئ درسًا جديدًا
                  </Alert>
                ) : filesLoading ? (
                  <Flex justify="center" py={10}>
                    <Spinner />
                  </Flex>
                ) : (
                  <VStack align="stretch" spacing={3}>
                    {files.map((file) => {
                      const meta = processingStatusMeta(file.processing_status);
                      return (
                        <Box
                          key={file.id}
                          p={3}
                          border="1px solid"
                          borderColor={border}
                          borderRadius="lg"
                        >
                          <Flex justify="space-between" gap={3} align="start">
                            <Box>
                              <Text fontWeight="bold">{file.file_name}</Text>
                              <HStack mt={1} spacing={2} flexWrap="wrap">
                                <Badge colorScheme={meta.colorScheme}>{meta.label}</Badge>
                                {file.processing_error && (
                                  <Text fontSize="xs" color="red.500">
                                    {file.processing_error}
                                  </Text>
                                )}
                              </HStack>
                            </Box>
                            <HStack>
                              {file.processing_status === "failed" && (
                                <Button
                                  size="xs"
                                  onClick={async () => {
                                    await reprocessAdminKnowledgeFile(file.id, token);
                                    loadFiles();
                                  }}
                                >
                                  إعادة معالجة
                                </Button>
                              )}
                              <IconButton
                                aria-label="delete file"
                                icon={<FaTrash />}
                                size="xs"
                                colorScheme="red"
                                variant="ghost"
                                onClick={async () => {
                                  await deleteAdminKnowledgeFile(file.id, token);
                                  loadFiles();
                                }}
                              />
                            </HStack>
                          </Flex>
                        </Box>
                      );
                    })}
                    {!files.length && (
                      <Text color={muted}>لا ملفات أدمن لهذا الدرس بعد</Text>
                    )}
                  </VStack>
                )}
              </Box>
            </Flex>
          )}
        </VStack>
      </Container>
    </Box>
  );
}
