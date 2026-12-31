import React from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Progress,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import { FiArrowRight, FiCheckCircle } from "react-icons/fi";

export function SahhliPage({ children, maxW = "5xl" }) {
  const bg = useColorModeValue("gray.50", "gray.900");
  return (
    <Box
      dir="rtl"
      bg={bg}
      minH="100vh"
      pt={{ base: "88px", md: "104px" }}
      pb={{ base: 6, md: 10 }}
      px={{ base: 3, md: 6 }}
    >
      <Box maxW={maxW} mx="auto">
        {children}
      </Box>
    </Box>
  );
}

export function SahhliHeader({ title, subtitle, icon, backTo, backLabel = "رجوع", actions }) {
  return (
    <Box
      bgGradient="linear(to-l, orange.400, orange.600)"
      color="white"
      borderRadius="2xl"
      p={{ base: 5, md: 7 }}
      mb={6}
      boxShadow="lg"
      position="relative"
      overflow="hidden"
    >
      <Box
        position="absolute"
        left="-40px"
        top="-40px"
        boxSize="160px"
        borderRadius="full"
        bg="whiteAlpha.200"
      />
      {backTo && (
        <Button
          as={RouterLink}
          to={backTo}
          size="sm"
          variant="ghost"
          color="white"
          _hover={{ bg: "whiteAlpha.300" }}
          leftIcon={<FiArrowRight />}
          mb={3}
          px={2}
        >
          {backLabel}
        </Button>
      )}
      <Flex justify="space-between" align="center" gap={4} wrap="wrap" position="relative">
        <HStack spacing={4} align="center">
          {icon && (
            <Flex boxSize={{ base: 12, md: 14 }} borderRadius="xl" bg="whiteAlpha.300" align="center" justify="center">
              <Icon as={icon} boxSize={{ base: 6, md: 7 }} />
            </Flex>
          )}
          <Box>
            <Heading size={{ base: "md", md: "lg" }}>{title}</Heading>
            {subtitle && (
              <Text mt={1} opacity={0.9} fontSize={{ base: "sm", md: "md" }}>
                {subtitle}
              </Text>
            )}
          </Box>
        </HStack>
        {actions}
      </Flex>
    </Box>
  );
}

export function SahhliCard({ children, ...props }) {
  const bg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.100", "gray.700");
  return (
    <Box bg={bg} border="1px solid" borderColor={border} borderRadius="2xl" p={{ base: 4, md: 6 }} boxShadow="sm" {...props}>
      {children}
    </Box>
  );
}

export function StepTitle({ n, title, desc, done }) {
  const muted = useColorModeValue("gray.500", "gray.400");
  return (
    <HStack align="flex-start" spacing={3} mb={4}>
      <Flex
        boxSize={8}
        flexShrink={0}
        borderRadius="full"
        align="center"
        justify="center"
        fontWeight="bold"
        bg={done ? "green.500" : "orange.500"}
        color="white"
      >
        {done ? <Icon as={FiCheckCircle} /> : n}
      </Flex>
      <Box>
        <Text fontWeight="bold" fontSize="lg">
          {title}
        </Text>
        {desc && (
          <Text fontSize="sm" color={muted}>
            {desc}
          </Text>
        )}
      </Box>
    </HStack>
  );
}

const KEY_STAGES = [
  { id: "queued", label: "في الانتظار" },
  { id: "ocr", label: "قراءة الصفحات" },
  { id: "extract", label: "استخراج الإجابات" },
  { id: "done", label: "تم" },
];

const GRADE_STAGES = [
  { id: "queued", label: "في الانتظار" },
  { id: "ocr", label: "قراءة ورقة الطالب" },
  { id: "extract", label: "استخراج إجابات الطالب" },
  { id: "grade", label: "مقارنة بنموذج المدرس" },
  { id: "done", label: "تم" },
];

export function StageProgress({ stage, kind = "grade" }) {
  const stages = kind === "key" ? KEY_STAGES : GRADE_STAGES;
  const idx = Math.max(0, stages.findIndex((s) => s.id === stage));
  const value = Math.round(((idx + 0.5) / stages.length) * 100);
  const muted = useColorModeValue("gray.500", "gray.400");
  return (
    <Box>
      <Flex justify="space-between" mb={2} gap={2}>
        <Text fontWeight="semibold">{stages[idx]?.label || "جاري المعالجة"}...</Text>
        <Text fontSize="sm" color={muted}>
          خطوة {Math.min(idx + 1, stages.length)} من {stages.length}
        </Text>
      </Flex>
      <Progress value={value} colorScheme="orange" borderRadius="full" size="sm" hasStripe isAnimated />
    </Box>
  );
}

export const homeworkStatus = {
  processing: { label: "جاري قراءة النموذج", color: "orange" },
  ready: { label: "جاهز للتصحيح", color: "green" },
  failed: { label: "فشل قراءة النموذج", color: "red" },
};

export function HomeworkStatusBadge({ status }) {
  const st = homeworkStatus[status] || homeworkStatus.processing;
  return (
    <Badge colorScheme={st.color} variant="subtle" px={2} py={1} borderRadius="md">
      {st.label}
    </Badge>
  );
}

export function scoreColor(awarded, max) {
  const pct = Number(max) > 0 ? Number(awarded) / Number(max) : 0;
  if (pct >= 0.85) return "green";
  if (pct >= 0.5) return "orange";
  return "red";
}
