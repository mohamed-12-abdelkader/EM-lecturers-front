import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Avatar,
  Box,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerOverlay,
  Flex,
  HStack,
  Icon,
  IconButton,
  Text,
  useColorMode,
  useColorModeValue,
  useDisclosure,
  VStack,
} from "@chakra-ui/react";
import { FaBars, FaGraduationCap, FaHome, FaMoon, FaSun, FaTimes } from "react-icons/fa";
import { ACCENT, ACCENT_HOVER, BRAND_ORANGE, CENTER_NAV } from "../centerMgmtUtils";

export const SIDEBAR_W = "260px";

function readUserName() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return user?.name || user?.full_name || user?.fullName || "سنتر المدرس";
  } catch {
    return "سنتر المدرس";
  }
}

function NavItem({ item, activePath, onNavigate }) {
  const path = item.to ? `/center-mgmt/${item.to}` : "/center-mgmt";
  const isActive = item.end
    ? activePath === "/center-mgmt"
    : activePath === path || activePath.startsWith(`${path}/`);

  const inactive = useColorModeValue("gray.600", "gray.400");
  const hoverBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const activeSoft = useColorModeValue(`${ACCENT}14`, "whiteAlpha.100");

  return (
    <NavLink
      to={path}
      end={item.end}
      style={{ textDecoration: "none", width: "100%" }}
      onClick={onNavigate}
    >
      <HStack
        spacing={3}
        px={3}
        py={2.5}
        borderRadius="xl"
        fontSize="sm"
        fontWeight={isActive ? "bold" : "semibold"}
        bg={isActive ? ACCENT : "transparent"}
        color={isActive ? "white" : inactive}
        borderWidth="1px"
        borderColor={isActive ? ACCENT : "transparent"}
        transition="all 0.15s ease"
        position="relative"
        _hover={{
          bg: isActive ? ACCENT_HOVER : hoverBg,
          color: isActive ? "white" : ACCENT,
        }}
        _before={
          isActive
            ? undefined
            : {
                content: '""',
                position: "absolute",
                insetInlineStart: 0,
                top: "20%",
                bottom: "20%",
                w: "3px",
                borderRadius: "full",
                bg: "transparent",
              }
        }
      >
        <Flex
          w={8}
          h={8}
          borderRadius="lg"
          align="center"
          justify="center"
          flexShrink={0}
          bg={isActive ? "whiteAlpha.200" : activeSoft}
        >
          <Icon as={item.icon} boxSize={3.5} color={isActive ? "white" : ACCENT} />
        </Flex>
        <Text flex={1}>{item.fullLabel || item.label}</Text>
      </HStack>
    </NavLink>
  );
}

function SidebarBody({ activePath, onNavigate, userName }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  const titleColor = useColorModeValue("gray.900", "white");
  const border = useColorModeValue("gray.100", "gray.700");
  const profileBg = useColorModeValue("gray.50", "whiteAlpha.100");
  const homeHover = useColorModeValue("blue.50", "whiteAlpha.100");
  const homeColor = useColorModeValue("gray.600", "gray.400");
  const homeIconBg = useColorModeValue("gray.100", "whiteAlpha.100");

  return (
    <Flex direction="column" h="full" py={4} px={3}>
      <HStack spacing={3} px={2} mb={6} align="center">
        <Flex
          w={11}
          h={11}
          borderRadius="xl"
          bg={`${ACCENT}14`}
          align="center"
          justify="center"
          flexShrink={0}
          borderWidth="1px"
          borderColor={`${ACCENT}33`}
        >
          <Icon as={FaGraduationCap} color={ACCENT} boxSize={5} />
        </Flex>
        <Box minW={0}>
          <Text fontWeight="black" fontSize="md" color={titleColor} lineHeight="1.2" noOfLines={1}>
            إدارة السنتر
          </Text>
          <Text fontSize="xs" color={muted} mt={0.5} noOfLines={1}>
            لوحة تشغيل المجموعات
          </Text>
        </Box>
      </HStack>

      <Text
        fontSize="10px"
        fontWeight="bold"
        color={muted}
        letterSpacing="0.06em"
        textTransform="uppercase"
        px={3}
        mb={2}
      >
        القائمة
      </Text>

      <VStack align="stretch" spacing={1} flex={1} overflowY="auto" pb={4}>
        {CENTER_NAV.map((item) => (
          <NavItem
            key={item.to || "home"}
            item={item}
            activePath={activePath}
            onNavigate={onNavigate}
          />
        ))}
      </VStack>

      <Box borderTopWidth="1px" borderColor={border} pt={3} mt={1}>
        <HStack
          as={RouterLink}
          to="/home"
          spacing={3}
          px={3}
          py={2.5}
          borderRadius="xl"
          color={homeColor}
          fontWeight="semibold"
          fontSize="sm"
          mb={2}
          _hover={{ bg: homeHover, color: ACCENT }}
          onClick={onNavigate}
        >
          <Flex w={8} h={8} borderRadius="lg" align="center" justify="center" bg={homeIconBg}>
            <Icon as={FaHome} boxSize={3.5} />
          </Flex>
          <Text>العودة للمنصة</Text>
        </HStack>

        <HStack
          spacing={2.5}
          px={3}
          py={2.5}
          borderRadius="xl"
          bg={profileBg}
          borderWidth="1px"
          borderColor={border}
        >
          <Avatar name={userName} size="sm" bg={ACCENT} color="white" />
          <Box minW={0}>
            <Text fontSize="sm" fontWeight="bold" noOfLines={1} lineHeight="1.2">
              {userName}
            </Text>
            <Text fontSize="10px" color={muted} fontWeight="semibold">
              مدير السنتر
            </Text>
          </Box>
        </HStack>
      </Box>
    </Flex>
  );
}

export default function CenterLayout() {
  const location = useLocation();
  const { colorMode, toggleColorMode } = useColorMode();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [scrolled, setScrolled] = useState(false);

  const pageBg = useColorModeValue("#F4F7FB", "gray.950");
  const cardBg = useColorModeValue("white", "gray.900");
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.500", "gray.400");
  const titleColor = useColorModeValue("gray.900", "white");
  const profileChipBg = useColorModeValue("gray.50", "whiteAlpha.100");
  const sidebarShadow = useColorModeValue(
    "4px 0 24px rgba(15,23,42,0.04)",
    "-4px 0 24px rgba(0,0,0,0.35)",
  );
  const topShadow = useColorModeValue(
    "0 8px 24px rgba(15,23,42,0.06)",
    "0 8px 24px rgba(0,0,0,0.35)",
  );
  const userName = readUserName();
  const activePath = location.pathname.replace(/\/$/, "") || "/center-mgmt";

  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <Box
      minH="100vh"
      bg={pageBg}
      dir="rtl"
      fontFamily="'Noto Sans Arabic', system-ui, sans-serif"
    >
      {/* Desktop sidebar */}
      <Box
        as="aside"
        display={{ base: "none", md: "block" }}
        position="fixed"
        top={0}
        insetInlineStart={0}
        w={SIDEBAR_W}
        h="100vh"
        bg={cardBg}
        borderInlineEndWidth="1px"
        borderColor={border}
        boxShadow={sidebarShadow}
        zIndex={30}
      >
        <Box h="3px" bg={`linear-gradient(90deg, ${ACCENT}, ${BRAND_ORANGE})`} />
        <SidebarBody activePath={activePath} userName={userName} />
      </Box>

      {/* Mobile drawer */}
      <Drawer isOpen={isOpen} placement="right" onClose={onClose} size="xs">
        <DrawerOverlay bg="blackAlpha.400" backdropFilter="blur(4px)" />
        <DrawerContent maxW="280px" bg={cardBg}>
          <Box h="3px" bg={`linear-gradient(90deg, ${ACCENT}, ${BRAND_ORANGE})`} />
          <Flex justify="flex-end" px={3} pt={3}>
            <IconButton
              aria-label="إغلاق القائمة"
              icon={<FaTimes />}
              size="sm"
              variant="ghost"
              borderRadius="lg"
              onClick={onClose}
            />
          </Flex>
          <DrawerBody px={0} pt={0}>
            <SidebarBody activePath={activePath} onNavigate={onClose} userName={userName} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* Main column */}
      <Box ms={{ base: 0, md: SIDEBAR_W }} minH="100vh" display="flex" flexDirection="column">
        <Box
          as="header"
          position="sticky"
          top={0}
          zIndex={20}
          bg={cardBg}
          borderBottomWidth="1px"
          borderColor={border}
          boxShadow={scrolled ? topShadow : "none"}
          transition="box-shadow 0.2s"
        >
          <Flex
            align="center"
            justify="space-between"
            gap={3}
            px={{ base: 3, md: 6 }}
            py={{ base: 2.5, md: 3 }}
          >
            <HStack spacing={2.5} minW={0}>
              <IconButton
                aria-label="فتح القائمة"
                icon={<FaBars />}
                onClick={onOpen}
                size="sm"
                borderRadius="xl"
                bg={`${ACCENT}14`}
                color={ACCENT}
                display={{ base: "inline-flex", md: "none" }}
                _hover={{ bg: `${ACCENT}22` }}
              />
              <Box minW={0} display={{ base: "block", md: "none" }}>
                <Text fontWeight="black" fontSize="md" color={titleColor} noOfLines={1}>
                  إدارة السنتر
                </Text>
              </Box>
              <Text
                fontSize="sm"
                fontWeight="semibold"
                color={muted}
                display={{ base: "none", md: "block" }}
                noOfLines={1}
              >
                نظام تشغيل السنتر
              </Text>
            </HStack>

            <HStack spacing={2}>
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
                spacing={2}
                px={2}
                py={1}
                borderRadius="xl"
                bg={profileChipBg}
                borderWidth="1px"
                borderColor={border}
                display={{ base: "none", sm: "flex" }}
              >
                <Avatar name={userName} size="xs" bg={ACCENT} color="white" />
                <Text
                  fontSize="sm"
                  fontWeight="bold"
                  noOfLines={1}
                  maxW="120px"
                  display={{ base: "none", lg: "block" }}
                >
                  {userName}
                </Text>
              </HStack>
            </HStack>
          </Flex>
        </Box>

        <Box as="main" flex="1" px={{ base: 3, md: 6 }} py={{ base: 4, md: 6 }} maxW="7xl" w="full" mx="auto">
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
