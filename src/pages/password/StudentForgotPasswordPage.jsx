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
  Flex,
  Alert,
  AlertIcon,
  useColorModeValue,
} from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { FiPhone, FiArrowRight } from "react-icons/fi";
import { toast } from "react-toastify";
import baseUrl from "../../api/baseUrl";
import ScrollToTop from "../../components/scollToTop/ScrollToTop";
import {
  ensureTenantAuthContext,
  getTenantSubdomain,
  normalizeTenantSlug,
  resolveLoginTenantSubdomain,
  resolveTenantSubdomain,
  withTenantQuery,
} from "../../utils/tenantHost";
import { TenantPublicNavbarShell } from "../tenantPublic/components/TenantPublicNavbar";
import { isNetworkError } from "../../utils/network";

const BLUE = "#3182CE";

const StudentForgotPasswordPage = () => {
  const [tenantSubdomain, setTenantSubdomain] = useState(() => resolveTenantSubdomain());
  const hasTenantNavbar = Boolean(tenantSubdomain);
  const hostHasTenant = Boolean(getTenantSubdomain());
  const resolvedLoginSubdomain = resolveLoginTenantSubdomain();

  const [manualSubdomain, setManualSubdomain] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const needsManualSubdomain = !hostHasTenant && !resolvedLoginSubdomain;

  const pageBg = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const labelColor = useColorModeValue("gray.700", "gray.200");
  const mutedColor = useColorModeValue("gray.600", "gray.400");
  const inputBorder = useColorModeValue("gray.200", "gray.600");
  const inputBg = useColorModeValue("white", "gray.700");
  const borderColor = useColorModeValue("gray.100", "gray.700");

  useEffect(() => {
    const resolved = ensureTenantAuthContext();
    if (resolved) setTenantSubdomain(resolved);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const trimmedPhone = String(phone || "").trim();
    if (!trimmedPhone) {
      setErrorMessage("يرجى إدخال رقم الهاتف");
      return;
    }

    const slug =
      resolveLoginTenantSubdomain() ||
      tenantSubdomain ||
      getTenantSubdomain() ||
      normalizeTenantSlug(manualSubdomain) ||
      null;

    if (!slug) {
      setErrorMessage("يرجى فتح رابط منصة المدرس أو إدخال اسم المنصة (subdomain)");
      return;
    }

    try {
      setLoading(true);
      // لازم نبعت subdomain دائماً لأن طلب الـ API يروح على api.* وبدونها تُعتبر المنصة default
      const payload = {
        phone: trimmedPhone,
        subdomain: slug,
      };

      const response = await baseUrl.post("/api/auth/forgot-password", payload);
      const message =
        response?.data?.message ||
        "إذا كان الرقم مرتبطًا بحساب، سيتم إرسال كلمة مرور جديدة عبر واتساب.";
      setSuccessMessage(message);
      toast.success(message);
      setPhone("");
    } catch (error) {
      if (isNetworkError(error)) {
        const msg = "تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.";
        setErrorMessage(msg);
        toast.error(msg);
      } else {
        const msg =
          error?.response?.data?.message ||
          "تعذر إكمال الطلب حالياً. حاول مرة أخرى لاحقاً.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg={pageBg} dir="rtl">
      {hasTenantNavbar ? (
        <TenantPublicNavbarShell variant="auth" showSignup={false} />
      ) : null}

      <Flex
        minH="100vh"
        align="center"
        justify="center"
        px={{ base: 4, md: 6 }}
        pt={{ base: hasTenantNavbar ? "5.5rem" : 8, md: hasTenantNavbar ? "6rem" : 10 }}
        pb={10}
      >
        <Box
          w="100%"
          maxW="440px"
          bg={cardBg}
          borderRadius="2xl"
          borderWidth="1px"
          borderColor={borderColor}
          boxShadow="lg"
          px={{ base: 5, md: 8 }}
          py={{ base: 7, md: 9 }}
        >
          <Text fontSize={{ base: "xl", md: "2xl" }} fontWeight="bold" color={labelColor} mb={2}>
            استعادة كلمة المرور
          </Text>
          <Text fontSize="sm" color={mutedColor} mb={6} lineHeight="1.7">
            أدخل رقم هاتفك المسجل في المنصة وسيتم إرسال كلمة مرور جديدة إليك عبر واتساب.
          </Text>

          <form onSubmit={handleSubmit}>
            {needsManualSubdomain ? (
              <FormControl mb={4}>
                <FormLabel fontWeight="semibold" color={labelColor} fontSize="sm">
                  اسم المنصة
                </FormLabel>
                <Input
                  placeholder="مثال: teacher-name"
                  value={manualSubdomain}
                  onChange={(e) => setManualSubdomain(e.target.value)}
                  size="lg"
                  h="52px"
                  borderRadius="xl"
                  borderColor={inputBorder}
                  bg={inputBg}
                  isDisabled={loading}
                />
              </FormControl>
            ) : null}

            <FormControl mb={5}>
              <FormLabel fontWeight="semibold" color={labelColor} fontSize="sm">
                رقم الهاتف
              </FormLabel>
              <InputGroup size="lg">
                <InputLeftElement pointerEvents="none" h="full">
                  <Icon as={FiPhone} color="gray.400" />
                </InputLeftElement>
                <Input
                  type="tel"
                  inputMode="tel"
                  placeholder="01xxxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  pl={12}
                  h="52px"
                  borderRadius="xl"
                  borderColor={inputBorder}
                  bg={inputBg}
                  fontSize="sm"
                  isDisabled={loading}
                  _focus={{
                    borderColor: BLUE,
                    boxShadow: `0 0 0 3px rgba(49,130,206,0.15)`,
                  }}
                />
              </InputGroup>
            </FormControl>

            {successMessage ? (
              <Alert status="success" borderRadius="xl" mb={4} fontSize="sm">
                <AlertIcon />
                {successMessage}
              </Alert>
            ) : null}

            {errorMessage ? (
              <Alert status="error" borderRadius="xl" mb={4} fontSize="sm">
                <AlertIcon />
                {errorMessage}
              </Alert>
            ) : null}

            <Button
              type="submit"
              w="100%"
              h="52px"
              borderRadius="xl"
              bg={BLUE}
              color="white"
              fontWeight="bold"
              isDisabled={loading || !phone.trim()}
              _hover={{ bg: "#2B6CB0" }}
              _active={{ bg: "#2C5282" }}
            >
              {loading ? <Spinner size="sm" /> : "إرسال كلمة المرور الجديدة"}
            </Button>
          </form>

          <Flex mt={5} justify="center">
            <Link
              to={withTenantQuery("/login", tenantSubdomain || resolvedLoginSubdomain)}
              style={{
                fontSize: "0.875rem",
                color: BLUE,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
              }}
            >
              <Icon as={FiArrowRight} />
              العودة لتسجيل الدخول
            </Link>
          </Flex>
        </Box>
      </Flex>
      <ScrollToTop />
    </Box>
  );
};

export default StudentForgotPasswordPage;
