import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  InputGroup,
  InputLeftElement,
  Spinner,
  Text,
  Icon,
  VStack,
  useColorModeValue,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
} from "@chakra-ui/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import { FiHash, FiCheckCircle } from "react-icons/fi";
import { PiChalkboardTeacherBold } from "react-icons/pi";
import baseUrl from "../../api/baseUrl";
import {
  ensureTenantAuthContext,
  getTenantSubdomain,
  normalizeTenantSlug,
  resolveLoginTenantSubdomain,
} from "../../utils/tenantHost";
import { saveAuthSession } from "../../utils/authStorage";
import { getPostLoginPath } from "../../utils/authRoles";
import {
  appendDeviceIp,
  getAuthDeviceErrorMessage,
  handleAuthIpRegistered,
  isAccountIpMismatchError,
  isSingleDeviceLimit,
  SINGLE_DEVICE_NOTICE,
} from "../../utils/deviceRestriction";
import { fetchPublicDeviceRestrictionSettings } from "../../api/deviceRestrictionApi";
import { fetchPublicRegistrationSettings } from "../../api/courseGroupsApi";
import ScrollToTop from "../../components/scollToTop/ScrollToTop";
import "react-toastify/dist/ReactToastify.css";

/**
 * صفحة دخول مخصصة لوضع السنتر: كود الطالب فقط (بدون إنشاء حساب / كلمة مرور).
 */
export default function StudentCodeLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [studentCode, setStudentCode] = useState("");
  const [manualSubdomain, setManualSubdomain] = useState(
    () => normalizeTenantSlug(location.state?.manualSubdomain) || "",
  );
  const [loading, setLoading] = useState(false);
  const [singleDeviceMode, setSingleDeviceMode] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState("");
  const [loginErrorMessage, setLoginErrorMessage] = useState("");
  const [deviceMismatchMessage, setDeviceMismatchMessage] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeviceMismatchOpen,
    onOpen: onDeviceMismatchOpen,
    onClose: onDeviceMismatchClose,
  } = useDisclosure();

  const hostHasTenant = Boolean(getTenantSubdomain());
  const resolvedLoginSubdomain = resolveLoginTenantSubdomain();
  const [debouncedManualSubdomain, setDebouncedManualSubdomain] = useState("");

  useEffect(() => {
    ensureTenantAuthContext();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedManualSubdomain(normalizeTenantSlug(manualSubdomain) || "");
    }, 400);
    return () => clearTimeout(t);
  }, [manualSubdomain]);

  const settingsSubdomain =
    getTenantSubdomain() || resolvedLoginSubdomain || debouncedManualSubdomain || null;
  const needsManualSubdomain = !hostHasTenant && !resolvedLoginSubdomain;

  useEffect(() => {
    if (!settingsSubdomain) {
      setSingleDeviceMode(false);
      setRegistrationMessage("");
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const [deviceSettings, registrationSettings] = await Promise.all([
          fetchPublicDeviceRestrictionSettings(settingsSubdomain).catch(() => null),
          fetchPublicRegistrationSettings(settingsSubdomain).catch(() => null),
        ]);
        if (cancelled) return;

        // لو المنصة مش في وضع السنتر → رجّع لصفحة الدخول العادية
        if (
          registrationSettings &&
          registrationSettings.login_with_code_only !== true &&
          registrationSettings.registration_mode !== "teacher_registration"
        ) {
          navigate("/login", { replace: true });
          return;
        }

        setSingleDeviceMode(
          isSingleDeviceLimit({ ...(registrationSettings || {}), ...(deviceSettings || {}) }),
        );
        setRegistrationMessage(registrationSettings?.message || "");
      } catch {
        if (!cancelled) {
          setSingleDeviceMode(false);
          setRegistrationMessage("");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [settingsSubdomain, navigate]);

  const pageBg = useColorModeValue("#0B1220", "gray.950");
  const cardBg = useColorModeValue("white", "gray.900");
  const headingColor = useColorModeValue("slate.900", "white");
  const subtextColor = useColorModeValue("slate.500", "gray.400");
  const labelColor = useColorModeValue("slate.700", "gray.300");
  const inputBorder = useColorModeValue("slate.200", "gray.600");
  const inputBg = useColorModeValue("white", "gray.800");
  const accent = "#c2410c";
  const teacherBtnColor = useColorModeValue(accent, "orange.300");
  const teacherBtnBorder = useColorModeValue("orange.200", "orange.700");
  const teacherBtnHoverBg = useColorModeValue("orange.50", "whiteAlpha.100");
  const dividerColor = useColorModeValue("gray.200", "gray.700");

  const handleLogin = async (e) => {
    e.preventDefault();
    const code = String(studentCode).replace(/\D/g, "");
    const subdomain =
      resolveLoginTenantSubdomain() ||
      normalizeTenantSlug(manualSubdomain) ||
      null;

    if (!code) {
      toast.warn("أدخل كود الطالب");
      return;
    }
    if (!subdomain) {
      toast.warn("أدخل اسم منصة المدرس");
      return;
    }

    try {
      setLoading(true);
      setLoginErrorMessage("");
      setDeviceMismatchMessage("");

      const response = await baseUrl.post(
        "/api/login",
        appendDeviceIp({ student_code: code, subdomain }),
      );

      saveAuthSession(response.data);
      handleAuthIpRegistered(response.data);
      setShowSuccessModal(true);

      if (response.data?.ip_registered) {
        toast.info("تم ربط حسابك بهذا المتصفح");
      }

      const params = new URLSearchParams(window.location.search);
      const redirectTarget = params.get("redirect");
      const user = response.data?.user ?? response.data?.data?.user;
      const destination = getPostLoginPath(user, redirectTarget);
      setTimeout(() => navigate(destination, { replace: true }), 1200);
    } catch (error) {
      const apiCode = error.response?.data?.code;
      const apiMsg =
        apiCode === "STUDENT_ACCOUNT_INACTIVE"
          ? error.response?.data?.message || "حساب الطالب موقوف. تواصل مع مدرسك."
          : getAuthDeviceErrorMessage(error);
      const legacyDeviceMsg =
        error.response?.data?.msg === "You must login from the same device";
      const mismatch = isAccountIpMismatchError(error) || legacyDeviceMsg;

      if (mismatch) {
        setDeviceMismatchMessage(
          apiMsg ||
            "هذا الحساب مسجّل على جهاز آخر. تواصل مع المدرس للسماح بجهاز جديد.",
        );
        onDeviceMismatchOpen();
      } else {
        setLoginErrorMessage(apiMsg || "تعذر تسجيل الدخول. تأكد من الكود.");
        onOpen();
        toast.error(apiMsg || "تعذر تسجيل الدخول");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg={pageBg} dir="rtl" position="relative" overflow="hidden">
      <ToastContainer position="top-center" rtl autoClose={3500} />
      <ScrollToTop />

      <Box
        position="absolute"
        inset={0}
        bgGradient="radial(circle at 20% 20%, rgba(194,65,12,0.35), transparent 45%), radial(circle at 80% 0%, rgba(0,86,179,0.25), transparent 40%)"
        pointerEvents="none"
      />

      <Box
        position="relative"
        zIndex={1}
        minH="100vh"
        display="flex"
        alignItems="center"
        justifyContent="center"
        px={4}
        py={10}
      >
        <Box
          w="full"
          maxW="420px"
          bg={cardBg}
          borderRadius="3xl"
          p={{ base: 6, md: 8 }}
          boxShadow="0 30px 80px -24px rgba(0,0,0,0.45)"
        >
          <VStack align="stretch" spacing={6}>
            <Box textAlign="center">
              <Box
                mx="auto"
                mb={4}
                w={14}
                h={14}
                borderRadius="2xl"
                bg="orange.500"
                color="white"
                display="flex"
                alignItems="center"
                justifyContent="center"
                fontWeight="900"
                fontSize="xl"
              >
                #
              </Box>
              <Text fontSize="2xl" fontWeight="900" color={headingColor} letterSpacing="-0.02em">
                دخول بكود السنتر
              </Text>
              <Text mt={2} fontSize="sm" color={subtextColor} lineHeight="tall">
                أدخل كود الطالب الذي استلمته من المدرس للدخول مباشرة — بدون إنشاء حساب.
              </Text>
              {registrationMessage ? (
                <Box
                  mt={4}
                  p={3}
                  borderRadius="xl"
                  bg="orange.50"
                  borderWidth="1px"
                  borderColor="orange.200"
                  _dark={{ bg: "whiteAlpha.100", borderColor: "orange.700" }}
                >
                  <Text fontSize="xs" color="orange.800" _dark={{ color: "orange.200" }} lineHeight="tall">
                    {registrationMessage}
                  </Text>
                </Box>
              ) : null}
              {singleDeviceMode ? (
                <Box
                  mt={3}
                  p={3}
                  borderRadius="xl"
                  bg="blue.50"
                  borderWidth="1px"
                  borderColor="blue.200"
                  _dark={{ bg: "whiteAlpha.100", borderColor: "blue.700" }}
                >
                  <Text fontSize="xs" color="blue.800" _dark={{ color: "blue.200" }} lineHeight="tall">
                    {SINGLE_DEVICE_NOTICE}
                  </Text>
                </Box>
              ) : null}
            </Box>

            <Box as="form" onSubmit={handleLogin}>
              <VStack spacing={4} align="stretch">
                {needsManualSubdomain ? (
                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="700" color={labelColor}>
                      اسم منصة المدرس
                    </FormLabel>
                    <Input
                      size="lg"
                      h="52px"
                      borderRadius="xl"
                      placeholder="مثال: omar"
                      value={manualSubdomain}
                      onChange={(e) => setManualSubdomain(e.target.value.trim().toLowerCase())}
                      borderColor={inputBorder}
                      bg={inputBg}
                      dir="ltr"
                      textAlign="left"
                    />
                  </FormControl>
                ) : null}

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="700" color={labelColor}>
                    كود الطالب
                  </FormLabel>
                  <InputGroup size="lg">
                    <InputLeftElement h="full" pointerEvents="none">
                      <Icon as={FiHash} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      h="52px"
                      borderRadius="xl"
                      placeholder="مثال: 10001"
                      value={studentCode}
                      onChange={(e) => setStudentCode(String(e.target.value).replace(/\D/g, ""))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pl={12}
                      borderColor={inputBorder}
                      bg={inputBg}
                      dir="ltr"
                      textAlign="left"
                      fontSize="lg"
                      letterSpacing="0.08em"
                      fontWeight="700"
                    />
                  </InputGroup>
                </FormControl>

                <Button
                  type="submit"
                  size="lg"
                  h="52px"
                  borderRadius="xl"
                  bg={accent}
                  color="white"
                  _hover={{ bg: "#9a3412" }}
                  isLoading={loading}
                  spinner={<Spinner size="sm" />}
                >
                  دخول للمنصة
                </Button>

              </VStack>
            </Box>

            <Text fontSize="xs" color={subtextColor} textAlign="center">
              ليس لديك كود؟ تواصل مع مدرسك للحصول على كود الدخول.
            </Text>

            <Box pt={5} borderTopWidth="1px" borderColor={dividerColor}>
              <Button
                as={Link}
                to={{ pathname: "/teacher-login", search: location.search }}
                state={{
                  fromCodeLogin: true,
                  manualSubdomain: normalizeTenantSlug(manualSubdomain),
                }}
                variant="outline"
                w="full"
                h="48px"
                borderRadius="xl"
                borderColor={teacherBtnBorder}
                color={teacherBtnColor}
                fontSize="sm"
                fontWeight="700"
                leftIcon={<Icon as={PiChalkboardTeacherBold} boxSize={5} />}
                _hover={{ bg: teacherBtnHoverBg, borderColor: teacherBtnColor }}
              >
                تسجيل الدخول كمدرس
              </Button>
            </Box>

            <Text fontSize="xs" color={subtextColor} textAlign="center">
              <Link to="/" style={{ fontWeight: 700, color: accent }}>
                العودة للمنصة
              </Link>
            </Text>
          </VStack>
        </Box>
      </Box>

      <Modal isOpen={showSuccessModal} onClose={() => setShowSuccessModal(false)} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl" mx={4}>
          <ModalHeader textAlign="center">تم الدخول</ModalHeader>
          <ModalBody>
            <VStack spacing={3}>
              <Icon as={FiCheckCircle} boxSize={10} color="green.400" />
              <Text textAlign="center" fontSize="sm">
                جارٍ تحويلك إلى لوحة التعلم…
              </Text>
            </VStack>
          </ModalBody>
        </ModalContent>
      </Modal>

      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl" mx={4}>
          <ModalHeader>تعذر الدخول</ModalHeader>
          <ModalBody>
            <Text fontSize="sm">{loginErrorMessage}</Text>
          </ModalBody>
          <ModalFooter>
            <Button onClick={onClose}>حسناً</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={isDeviceMismatchOpen} onClose={onDeviceMismatchClose} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl" mx={4}>
          <ModalHeader>جهاز مختلف</ModalHeader>
          <ModalBody>
            <Text fontSize="sm">{deviceMismatchMessage}</Text>
          </ModalBody>
          <ModalFooter>
            <Button onClick={onDeviceMismatchClose}>حسناً</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
