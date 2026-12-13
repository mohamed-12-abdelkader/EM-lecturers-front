import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Avatar,
  Box,
  Collapse,
  Container,
  Flex,
  HStack,
  Icon,
  IconButton,
  Text,
  useColorMode,
  useColorModeValue,
  VStack,
} from "@chakra-ui/react";
import { FaBars, FaGraduationCap, FaHome, FaMoon, FaSun, FaTimes } from "react-icons/fa";
import { ACCENT, ACCENT_HOVER, BRAND_ORANGE, CENTER_NAV } from "../centerMgmtUtils";

function readUserName() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return user?.name || user?.full_name || user?.fullName || "سنتر المدرس";
  } catch {
    return "سنتر المدرس";
  }
}

export default function CenterLayout() {
  const location = useLocation();
  const { colorMode, toggleColorMode } = useColorMode();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageBg = useColorModeValue("#F4F7FB", "gray.950");
  const cardBg = useColorModeValue("white", "gray.900");
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");
  const navInactive = useColorModeValue("gray.600", "gray.400");
  const navHoverBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const stickyShadow = useColorModeValue(
    "0 10px 30px rgba(15,23,42,0.07)",
    "0 10px 30px rgba(0,0,0,0.4)",
  );
  const profileBg = useColorModeValue("gray.50", "whiteAlpha.100");
  const titleColor = useColorModeValue("gray.900", "white");
  const collapseBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const userName = readUserName();

  const activePath = location.pathname.replace(/\/$/, "") || "/center-mgmt";

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const renderNavItem = (item, { mobile = false } = {}) => {
    const path = item.to ? `/center-mgmt/${item.to}` : "/center-mgmt";
    const isActive = item.end
      ? activePath === "/center-mgmt"
      : activePath === path || activePath.startsWith(`${path}/`);

    return (
      <NavLink
        key={item.to || "home"}
        to={path}
        end={item.end}
        style={{ textDecoration: "none", width: mobile ? "100%" : undefined }}
        onClick={() => setMobileOpen(false)}
      >
        <HStack
          spacing={2.5}
          px={mobile ? 3.5 : { md: 3, lg: 3.5 }}
          py={mobile ? 3 : 2}
          borderRadius="xl"
          fontSize="sm"
          fontWeight={isActive ? "bold" : "semibold"}
          whiteSpace="nowrap"
          bg={isActive ? ACCENT : mobile ? cardBg : "transparent"}
          color={isActive ? "white" : navInactive}
          borderWidth={mobile ? "1px" : "0"}
          borderColor={isActive ? ACCENT : border}
          transition="all 0.15s"
          w={mobile ? "full" : undefined}
          _hover={{
            bg: isActive ? ACCENT_HOVER : navHoverBg,
            color: isActive ? "white" : ACCENT,
          }}
        >
          <Icon as={item.icon} boxSize={mobile ? 4 : 3.5} />
          <Text flex={1}>{item.fullLabel || item.label}</Text>
        </HStack>
      </NavLink>
    );
  };

  return (
    <Box
      minH="100vh"
      bg={pageBg}
      dir="rtl"
      fontFamily="'Noto Sans Arabic', system-ui, sans-serif"
    >
      <Box
        bg={cardBg}
        borderBottomWidth="1px"
        borderColor={border}
        position="sticky"
        top={0}
        zIndex={40}
        boxShadow={stickyShadow}
      >
        <Box h="3px" bg={`linear-gradient(90deg, ${ACCENT}, ${BRAND_ORANGE})`} />
        <Container maxW="7xl" py={{ base: 3, md: 3.5 }} px={{ base: 3, md: 6 }}>
          <Flex align="center" justify="space-between" gap={{ base: 2, md: 4 }}>
            <HStack spacing={3} align="center" minW={0} flexShrink={0}>
              <Flex
                w={{ base: 10, md: 11 }}
                h={{ base: 10, md: 11 }}
                borderRadius="xl"
                bg={`${ACCENT}14`}
                align="center"
                justify="center"
                flexShrink={0}
                borderWidth="1px"
                borderColor={`${ACCENT}33`}
              >
                <Icon as={FaGraduationCap} color={ACCENT} boxSize={{ base: 4, md: 5 }} />
              </Flex>
              <Box minW={0}>
                <Text
                  fontWeight="black"
                  fontSize={{ base: "md", md: "lg" }}
                  lineHeight="1.2"
                  noOfLines={1}
                  color={titleColor}
                >
                  إدارة السنتر
                </Text>
                <Text
                  fontSize="xs"
                  color={muted}
                  mt={0.5}
                  display={{ base: "none", sm: "block" }}
                  noOfLines={1}
                >
                  مجموعات · طلاب · حضور · مدفوعات
                </Text>
              </Box>
            </HStack>

            <Flex
              display={{ base: "none", md: "flex" }}
              gap={1}
              overflowX="auto"
              flex={1}
              justify="center"
              px={2}
              sx={{ "&::-webkit-scrollbar": { height: "0px" } }}
            >
              {CENTER_NAV.map((item) => renderNavItem(item))}
            </Flex>

            <HStack spacing={2} flexShrink={0}>
              <IconButton
                as={RouterLink}
                to="/home"
                aria-label="العودة للمنصة"
                icon={<FaHome />}
                size="sm"
                variant="ghost"
                borderRadius="xl"
                color={muted}
                display={{ base: "none", sm: "inline-flex" }}
              />
              <IconButton
                aria-label={colorMode === "light" ? "الوضع الداكن" : "الوضع الفاتح"}
                icon={<Icon as={colorMode === "light" ? FaMoon : FaSun} />}
                onClick={toggleColorMode}
                size="sm"
                variant="ghost"
                borderRadius="xl"
                color={muted}
              />
              <HStack
                spacing={2.5}
                px={2.5}
                py={1.5}
                borderRadius="xl"
                bg={profileBg}
                borderWidth="1px"
                borderColor={border}
                display={{ base: "none", sm: "flex" }}
              >
                <Avatar name={userName} size="sm" bg={ACCENT} color="white" />
                <Box minW={0} display={{ base: "none", lg: "block" }}>
                  <Text fontSize="sm" fontWeight="bold" noOfLines={1} lineHeight="1.2">
                    {userName}
                  </Text>
                  <Text fontSize="10px" color={muted} fontWeight="semibold">
                    مدير السنتر
                  </Text>
                </Box>
              </HStack>

              <IconButton
                aria-label={mobileOpen ? "إغلاق القائمة" : "فتح القائمة"}
                aria-expanded={mobileOpen}
                icon={<Icon as={mobileOpen ? FaTimes : FaBars} />}
                onClick={() => setMobileOpen((v) => !v)}
                size="sm"
                borderRadius="xl"
                bg={mobileOpen ? ACCENT : `${ACCENT}14`}
                color={mobileOpen ? "white" : ACCENT}
                _hover={{ bg: mobileOpen ? ACCENT_HOVER : `${ACCENT}22` }}
                display={{ base: "inline-flex", md: "none" }}
              />
            </HStack>
          </Flex>
        </Container>

        {/* Mobile collapse menu */}
        <Collapse in={mobileOpen} animateOpacity>
          <Box
            display={{ base: "block", md: "none" }}
            borderTopWidth="1px"
            borderColor={border}
            bg={collapseBg}
            px={3}
            py={3}
          >
            <VStack align="stretch" spacing={2}>
              <HStack
                spacing={2.5}
                px={3.5}
                py={2.5}
                borderRadius="xl"
                bg={cardBg}
                borderWidth="1px"
                borderColor={border}
              >
                <Avatar name={userName} size="sm" bg={ACCENT} color="white" />
                <Box minW={0}>
                  <Text fontSize="sm" fontWeight="bold" noOfLines={1}>
                    {userName}
                  </Text>
                  <Text fontSize="10px" color={muted} fontWeight="semibold">
                    مدير السنتر
                  </Text>
                </Box>
              </HStack>

              {CENTER_NAV.map((item) => renderNavItem(item, { mobile: true }))}

              <ButtonLikeHome />
            </VStack>
          </Box>
        </Collapse>
      </Box>

      <Container maxW="7xl" py={{ base: 4, md: 7 }} px={{ base: 3, md: 6 }}>
        <Outlet />
      </Container>
    </Box>
  );
}

function ButtonLikeHome() {
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.600", "gray.400");
  const hoverBg = useColorModeValue("blue.50", "whiteAlpha.100");

  return (
    <HStack
      as={RouterLink}
      to="/home"
      spacing={2.5}
      px={3.5}
      py={3}
      borderRadius="xl"
      borderWidth="1px"
      borderColor={border}
      color={muted}
      fontWeight="semibold"
      fontSize="sm"
      _hover={{ bg: hoverBg, color: ACCENT }}
    >
      <Icon as={FaHome} boxSize={4} />
      <Text>العودة للمنصة</Text>
    </HStack>
  );
}
