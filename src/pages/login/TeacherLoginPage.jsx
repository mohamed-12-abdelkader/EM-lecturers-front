import {
  Alert,
  AlertIcon,
  Box,
  Button,
  FormControl,
  FormLabel,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Spinner,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { FiEye, FiEyeOff, FiHash, FiLock, FiUser } from "react-icons/fi";
import { PiChalkboardTeacherBold } from "react-icons/pi";
import baseUrl from "../../api/baseUrl";
import {
  ensureTenantAuthContext,
  normalizeTenantSlug,
  resolveLoginTenantSubdomain,
} from "../../utils/tenantHost";
import { saveAuthSession } from "../../utils/authStorage";
import { getPostLoginPath, normalizeAuthUser } from "../../utils/authRoles";
import { appendDeviceIp, getAuthDeviceErrorMessage } from "../../utils/deviceRestriction";
import { isNetworkError } from "../../utils/network";
import ScrollToTop from "../../components/scollToTop/ScrollToTop";

const ACCENT = "#c2410c";
const INVALID_CREDENTIALS = "رقم الهاتف أو البريد الإلكتروني أو كلمة المرور غير صحيحة.";

function normalizeDigits(value) {
  return String(value)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function getTeacherLoginError(error) {
  if (isNetworkError(error)) {
    return "تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.";
  }
  const data = error.response?.data || {};
  const status = error.response?.status;
  if (data.message === "Invalid credentials" || data.message === "Validation failed") {
    return INVALID_CREDENTIALS;
  }
  if (data.code === "TEACHER_ACCOUNT_INACTIVE") {
    return "حساب المدرس غير مفعّل. تواصل مع الدعم الفني.";
  }
  if (data.code === "TENANT_LOGIN_MISMATCH") {
    return "هذه الصفحة مخصصة لدخول المدرس فقط.";
  }
  if (data.code === "MULTIPLE_STAFF_ACCOUNTS") {
    return "يوجد أكثر من حساب بهذه البيانات. أدخل اسم منصتك وحاول مرة أخرى.";
  }
  if (status === 429) {
    return "محاولات دخول كثيرة. انتظر قليلاً ثم حاول مرة أخرى.";
  }
  const message = getAuthDeviceErrorMessage(error, "تعذر تسجيل الدخول. حاول مرة أخرى.");
  return typeof message === "string" ? message : "تعذر تسجيل الدخول. حاول مرة أخرى.";
}

/**
 * صفحة دخول المدرس بالهاتف/البريد وكلمة المرور.
 * المسار /teacher-login لا يُحوَّل إلى /code-login في وضع السنتر.
 */
export default function TeacherLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [manualSubdomain, setManualSubdomain] = useState(
    () => normalizeTenantSlug(location.state?.manualSubdomain) || "",
  );
  const [askForSubdomain, setAskForSubdomain] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const resolvedSubdomain = resolveLoginTenantSubdomain();
  const fromCodeLogin = Boolean(location.state?.fromCodeLogin);

  useEffect(() => {
    ensureTenantAuthContext();
  }, []);

  const pageBg = "#0B1220";
  const cardBg = useColorModeValue("white", "gray.900");
  const headingColor = useColorModeValue("gray.900", "white");
  const subtextColor = useColorModeValue("gray.600", "gray.400");
  const labelColor = useColorModeValue("gray.700", "gray.300");
  const inputBorder = useColorModeValue("gray.300", "gray.600");
  const inputBg = useColorModeValue("white", "gray.800");
  const linkColor = useColorModeValue(ACCENT, "#F6AD55");
  const outlineBorder = useColorModeValue("orange.200", "orange.700");
  const outlineHoverBg = useColorModeValue("orange.50", "whiteAlpha.100");
  const dividerColor = useColorModeValue("gray.200", "gray.700");

  const inputProps = {
    h: "52px",
    borderRadius: "xl",
    borderColor: inputBorder,
    bg: inputBg,
    fontSize: "md",
    _hover: { borderColor: "orange.300" },
    _focusVisible: {
      borderColor: ACCENT,
      boxShadow: "0 0 0 3px rgba(194,65,12,0.15)",
    },
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMessage("");

    const value = identifier.trim();
    if (!value || !password) {
      setErrorMessage("أدخل رقم الهاتف أو البريد الإلكتروني وكلمة المرور.");
      return;
    }

    let credentials;
    if (value.includes("@")) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        setErrorMessage("أدخل بريداً إلكترونياً صحيحاً.");
        return;
      }
      credentials = { email: value };
    } else {
      const phone = normalizeDigits(value).replace(/[\s()-]/g, "");
      if (!/^\+?[0-9]{8,15}$/.test(phone)) {
        setErrorMessage("أدخل رقم هاتف صحيحاً أو بريداً إلكترونياً.");
        return;
      }
      credentials = { phone: phone.replace(/^\+/, "") };
    }

    const subdomain = resolveLoginTenantSubdomain() || normalizeTenantSlug(manualSubdomain);
    if (askForSubdomain && !subdomain) {
      setErrorMessage("أدخل اسم منصتك.");
      return;
    }

    try {
      setLoading(true);
      const response = await baseUrl.post(
        "/api/login",
        appendDeviceIp({
          ...credentials,
          password,
          ...(subdomain && subdomain.length >= 2 ? { subdomain } : {}),
        }),
      );

      const payload = response.data?.token ? response.data : response.data?.data;
      const user = normalizeAuthUser(payload?.user, { token: payload?.token });
      if (!payload?.token || !user) {
        setErrorMessage("تعذر تسجيل الدخول. حاول مرة أخرى.");
        return;
      }
      if (user.role === "student") {
        setErrorMessage("هذه الصفحة مخصصة لدخول المدرس فقط. استخدم صفحة دخول الطلاب.");
        return;
      }

      const savedUser = saveAuthSession(response.data);
      const redirectTarget = new URLSearchParams(location.search).get("redirect");
      navigate(getPostLoginPath(savedUser || user, redirectTarget), { replace: true });
    } catch (error) {
      if (error.response?.data?.code === "MULTIPLE_STAFF_ACCOUNTS" && !resolvedSubdomain) {
        setAskForSubdomain(true);
      }
      setErrorMessage(getTeacherLoginError(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg={pageBg} dir="rtl" position="relative" overflow="hidden">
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
              >
                <Icon as={PiChalkboardTeacherBold} boxSize={7} />
              </Box>
              <Text as="h1" lineHeight="1.5" fontSize="2xl" fontWeight="900" color={headingColor}>
                تسجيل دخول المدرس
              </Text>
              <Text mt={2} fontSize="sm" color={subtextColor} lineHeight="tall">
                أدخل بيانات حسابك للوصول إلى لوحة تحكم المدرس.
              </Text>
            </Box>

            <Box as="form" onSubmit={handleLogin} noValidate>
              <VStack spacing={4} align="stretch">
                {askForSubdomain ? (
                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="700" color={labelColor}>
                      اسم منصة المدرس
                    </FormLabel>
                    <Input
                      {...inputProps}
                      size="lg"
                      placeholder="مثال: omar"
                      value={manualSubdomain}
                      onChange={(e) => setManualSubdomain(e.target.value.trim().toLowerCase())}
                      autoCapitalize="none"
                    />
                  </FormControl>
                ) : null}

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="700" color={labelColor}>
                    رقم الهاتف أو البريد الإلكتروني
                  </FormLabel>
                  <InputGroup size="lg">
                    <InputLeftElement h="full" pointerEvents="none">
                      <Icon as={FiUser} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      {...inputProps}
                      name="username"
                      placeholder="01xxxxxxxxx أو name@email.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      paddingInlineStart={12}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="700" color={labelColor}>
                    كلمة المرور
                  </FormLabel>
                  <InputGroup size="lg">
                    <InputLeftElement h="full" pointerEvents="none">
                      <Icon as={FiLock} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      {...inputProps}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="أدخل كلمة المرور"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      paddingInlineStart={12}
                      paddingInlineEnd={12}
                    />
                    <InputRightElement h="full">
                      <IconButton
                        type="button"
                        variant="ghost"
                        size="sm"
                        color="gray.500"
                        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                        icon={<Icon as={showPassword ? FiEyeOff : FiEye} boxSize={4} />}
                        onClick={() => setShowPassword((prev) => !prev)}
                      />
                    </InputRightElement>
                  </InputGroup>
                </FormControl>

                {errorMessage ? (
                  <Alert status="error" borderRadius="xl" fontSize="sm">
                    <AlertIcon />
                    {errorMessage}
                  </Alert>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  h="52px"
                  borderRadius="xl"
                  bg={ACCENT}
                  color="white"
                  _hover={{ bg: "#9a3412" }}
                  _active={{ bg: "#7c2d12" }}
                  isLoading={loading}
                  spinner={<Spinner size="sm" />}
                >
                  تسجيل الدخول
                </Button>
              </VStack>
            </Box>

            <Text fontSize="xs" color={subtextColor} textAlign="center">
              نسيت كلمة المرور؟{" "}
              <Link to="/support" style={{ fontWeight: 700, color: linkColor }}>
                تواصل مع الدعم الفني
              </Link>
            </Text>

            <Box pt={5} borderTopWidth="1px" borderColor={dividerColor}>
              <Button
                as={Link}
                to={{
                  pathname: fromCodeLogin ? "/code-login" : "/login",
                  search: location.search,
                }}
                state={{ manualSubdomain: normalizeTenantSlug(manualSubdomain) }}
                variant="outline"
                w="full"
                h="48px"
                borderRadius="xl"
                borderColor={outlineBorder}
                color={linkColor}
                fontSize="sm"
                fontWeight="700"
                leftIcon={<Icon as={fromCodeLogin ? FiHash : FiUser} boxSize={4} />}
                _hover={{ bg: outlineHoverBg, borderColor: linkColor }}
              >
                {fromCodeLogin ? "الدخول بكود الطالب" : "تسجيل الدخول كطالب"}
              </Button>
            </Box>

            <Text fontSize="xs" textAlign="center">
              <Link to="/" style={{ fontWeight: 700, color: linkColor }}>
                العودة للمنصة
              </Link>
            </Text>
          </VStack>
        </Box>
      </Box>
    </Box>
  );
}
