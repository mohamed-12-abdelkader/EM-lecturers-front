import React, { useEffect, useMemo, useState } from "react";
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Box,
  Button,
  Code,
  Flex,
  HStack,
  Icon,
  SimpleGrid,
  Skeleton,
  Switch,
  Text,
  Tooltip,
  useColorModeValue,
  useDisclosure,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { FiCopy, FiKey, FiShield, FiUserPlus, FiUsers } from "react-icons/fi";
import {
  apiErrorMessage,
  fetchRegistrationSettings,
  updateRegistrationSettings,
} from "../../../../api/teacherManagedStudentsApi";
import {
  getPlatformSubdomain,
  modeAllowsSelfRegistration,
  modeIsCenter,
  modeIsHybrid,
} from "../managedStudentsUtils";

const ACCENT = "#0056b3";
const WARM = "#c2410c";
const HYBRID = "#0f766e";

const MODE_OPTIONS = [
  {
    value: "self_registration",
    title: "تسجيل ذاتي واشتراك",
    icon: FiUserPlus,
    color: ACCENT,
    summary: "النظام الحالي: الطالب ينشئ حسابه ويشترك في الكورسات بالكود/الدفع.",
    details: [
      "إنشاء حساب من صفحة التسجيل",
      "دخول برقم الهاتف وكلمة المرور",
      "الكورسات المدفوعة تحتاج تفعيل اشتراك",
    ],
  },
  {
    value: "teacher_registration",
    title: "نظام السنتر (كود دخول)",
    icon: FiShield,
    color: WARM,
    summary: "المدرس يضيف الطلاب، والدخول بالكود فقط، وكل الكورسات مفتوحة تلقائياً.",
    details: [
      "إيقاف التسجيل الذاتي",
      "دخول الطالب برقم الدخول فقط",
      "فتح كل كورسات المنصة تلقائياً بدون دفع",
    ],
  },
  {
    value: "hybrid",
    title: "تسجيل ذاتي + سنتر",
    icon: FiUsers,
    color: HYBRID,
    summary: "التسجيل والاشتراكات كما هي، مع أدوات إدارة السنتر والحضور بشكل منفصل.",
    details: [
      "الطالب يسجّل بنفسه ويدخل كالمعتاد",
      "المدرس يدير الحضور والمجموعات",
      "لا يُفتح المحتوى المدفوع تلقائياً",
    ],
  },
];

const RegistrationSettingsCard = ({ onSettingsChange }) => {
  const toast = useToast();
  const cancelRef = React.useRef();
  const confirmDialog = useDisclosure();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState("self_registration");
  const [pendingMode, setPendingMode] = useState(null);
  const [defaultPasswordFromPhone, setDefaultPasswordFromPhone] = useState(true);
  const [savedSnapshot, setSavedSnapshot] = useState({
    mode: "self_registration",
    defaultPasswordFromPhone: true,
  });

  const cardBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("blackAlpha.100", "whiteAlpha.200");
  const textColor = useColorModeValue("gray.900", "white");
  const subColor = useColorModeValue("gray.500", "gray.400");
  const panelBg = useColorModeValue("#f8fafc", "whiteAlpha.50");

  const subdomain = getPlatformSubdomain();
  const isDirty = useMemo(
    () =>
      mode !== savedSnapshot.mode ||
      defaultPasswordFromPhone !== savedSnapshot.defaultPasswordFromPhone,
    [mode, defaultPasswordFromPhone, savedSnapshot],
  );

  const notifyParent = (nextMode, nextPwdFromPhone) => {
    onSettingsChange?.({
      registration_mode: nextMode,
      default_password_from_phone: nextPwdFromPhone,
    });
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await fetchRegistrationSettings();
        const nextMode = data.registration_mode || "self_registration";
        const nextPwd = data.default_password_from_phone !== false;
        setMode(nextMode);
        setDefaultPasswordFromPhone(nextPwd);
        setSavedSnapshot({ mode: nextMode, defaultPasswordFromPhone: nextPwd });
        notifyParent(nextMode, nextPwd);
      } catch (err) {
        toast({
          title: "تعذر تحميل الإعدادات",
          description: apiErrorMessage(err),
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  const requestModeChange = (nextMode) => {
    if (nextMode === mode) return;
    setPendingMode(nextMode);
    confirmDialog.onOpen();
  };

  const confirmModeChange = () => {
    if (pendingMode) setMode(pendingMode);
    setPendingMode(null);
    confirmDialog.onClose();
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await updateRegistrationSettings({
        registration_mode: mode,
        default_password_from_phone: defaultPasswordFromPhone,
      });
      setSavedSnapshot({ mode, defaultPasswordFromPhone });
      notifyParent(mode, defaultPasswordFromPhone);
      toast({ title: "تم حفظ الإعدادات", status: "success", duration: 3000, isClosable: true });
    } catch (err) {
      toast({
        title: "فشل الحفظ",
        description: apiErrorMessage(err),
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const copySubdomain = async () => {
    if (!subdomain) return;
    try {
      await navigator.clipboard.writeText(subdomain);
      toast({ title: "تم نسخ اسم المنصة", status: "success", duration: 2000 });
    } catch {
      toast({ title: "تعذر النسخ", status: "error", duration: 2000 });
    }
  };

  const pendingOption = MODE_OPTIONS.find((o) => o.value === pendingMode);

  if (loading) {
    return (
      <Box bg={cardBg} borderRadius="2xl" borderWidth="1px" borderColor={border} p={5}>
        <Skeleton h="28px" w="220px" mb={4} />
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
          <Skeleton h="140px" borderRadius="xl" />
          <Skeleton h="140px" borderRadius="xl" />
          <Skeleton h="140px" borderRadius="xl" />
        </SimpleGrid>
      </Box>
    );
  }

  return (
    <Box bg={cardBg} borderRadius="2xl" borderWidth="1px" borderColor={border} overflow="hidden">
      <Box px={{ base: 4, md: 5 }} py={4} borderBottomWidth="1px" borderColor={border}>
        <Text fontSize="md" fontWeight="800" color={textColor}>
          إعدادات تسجيل ودخول الطلاب
        </Text>
        <Text fontSize="sm" color={subColor} mt={1}>
          طريقة تسجيل الطلاب في المنصة — كل وضع مستقل عن باقي المدرسين.
        </Text>
      </Box>

      <Box px={{ base: 4, md: 5 }} py={4}>
        <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={3}>
          {MODE_OPTIONS.map((opt) => {
            const selected = mode === opt.value;
            return (
              <Box
                key={opt.value}
                as="button"
                type="button"
                textAlign="right"
                onClick={() => requestModeChange(opt.value)}
                borderWidth="2px"
                borderColor={selected ? opt.color : border}
                bg={selected ? `${opt.color}10` : panelBg}
                borderRadius="xl"
                p={4}
                transition="0.15s"
                _hover={{ borderColor: opt.color }}
              >
                <HStack spacing={2} mb={2}>
                  <Icon as={opt.icon} color={opt.color} boxSize={5} />
                  <Text fontWeight="800" fontSize="sm" color={textColor}>
                    {opt.title}
                  </Text>
                </HStack>
                <Text fontSize="xs" color={subColor} lineHeight="tall" mb={2}>
                  {opt.summary}
                </Text>
                <VStack align="stretch" spacing={1}>
                  {opt.details.map((line) => (
                    <Text key={line} fontSize="xs" color={textColor}>
                      • {line}
                    </Text>
                  ))}
                </VStack>
              </Box>
            );
          })}
        </SimpleGrid>

        <Box mt={4} bg={panelBg} borderRadius="xl" p={4} borderWidth="1px" borderColor={border}>
          {modeIsCenter(mode) ? (
            <VStack align="stretch" spacing={3}>
              <Text fontSize="sm" color={textColor} lineHeight="tall">
                التسجيل الذاتي متوقف. أنشئ الطلاب من هذه الصفحة وشارك رقم الدخول مع ولي الأمر.
                الكورسات على منصتك ستُفتح تلقائياً بعد الدخول بالكود.
              </Text>
              {subdomain ? (
                <Flex align="center" justify="space-between" gap={2} flexWrap="wrap">
                  <HStack spacing={2}>
                    <Text fontSize="xs" color={subColor}>
                      المنصة
                    </Text>
                    <Code dir="ltr" borderRadius="md" px={2}>
                      {subdomain}
                    </Code>
                  </HStack>
                  <Tooltip label="نسخ">
                    <Button size="xs" variant="outline" leftIcon={<FiCopy />} onClick={copySubdomain}>
                      نسخ
                    </Button>
                  </Tooltip>
                </Flex>
              ) : null}
            </VStack>
          ) : (
            <VStack align="stretch" spacing={3}>
              {modeIsHybrid(mode) ? (
                <Text fontSize="sm" color={textColor} lineHeight="tall">
                  التسجيل الذاتي والاشتراكات تعمل كالمعتاد. يمكنك أيضاً إضافة طلاب يدوياً وإدارة
                  الحضور والمجموعات دون فتح الكورسات المدفوعة تلقائياً.
                </Text>
              ) : (
                <Text fontSize="sm" color={textColor} lineHeight="tall">
                  الطلاب ينشئون حساباتهم بأنفسهم ويشتركون في الكورسات عبر النظام الحالي.
                </Text>
              )}
              {(modeAllowsSelfRegistration(mode) || !modeIsCenter(mode)) && (
                <Flex justify="space-between" align="center" gap={3}>
                  <HStack spacing={2}>
                    <Icon as={FiKey} color={subColor} />
                    <Box>
                      <Text fontSize="sm" fontWeight="700" color={textColor}>
                        كلمة مرور افتراضية من رقم الهاتف
                      </Text>
                      <Text fontSize="xs" color={subColor}>
                        عند إضافة طالب يدوياً (إن وُجد رقم هاتف)
                      </Text>
                    </Box>
                  </HStack>
                  <Switch
                    isChecked={defaultPasswordFromPhone}
                    onChange={(e) => setDefaultPasswordFromPhone(e.target.checked)}
                    colorScheme="blue"
                  />
                </Flex>
              )}
            </VStack>
          )}
        </Box>

        <Flex mt={4} justify="flex-end">
          <Button
            colorScheme="blue"
            isDisabled={!isDirty}
            isLoading={saving}
            onClick={handleSave}
          >
            حفظ الإعدادات
          </Button>
        </Flex>
      </Box>

      <AlertDialog
        isOpen={confirmDialog.isOpen}
        leastDestructiveRef={cancelRef}
        onClose={confirmDialog.onClose}
        isCentered
      >
        <AlertDialogOverlay>
          <AlertDialogContent mx={4}>
            <AlertDialogHeader fontSize="md" fontWeight="800">
              تأكيد تغيير طريقة التسجيل
            </AlertDialogHeader>
            <AlertDialogBody fontSize="sm" lineHeight="tall">
              سيتم التحويل إلى «{pendingOption?.title || ""}».
              {" "}
              لن يتم حذف الطلاب أو الاشتراكات أو سجلات الحضور. قد تتغير طريقة دخول الطلاب الجدد
              فوراً بعد الحفظ.
            </AlertDialogBody>
            <AlertDialogFooter gap={2}>
              <Button ref={cancelRef} onClick={confirmDialog.onClose} variant="ghost">
                إلغاء
              </Button>
              <Button colorScheme="orange" onClick={confirmModeChange}>
                متابعة
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default RegistrationSettingsCard;
