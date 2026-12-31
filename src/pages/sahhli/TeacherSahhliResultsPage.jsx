import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  LinkBox,
  LinkOverlay,
  Progress,
  SimpleGrid,
  Skeleton,
  Spinner,
  Stack,
  Text,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { FiBarChart2, FiCamera, FiChevronLeft, FiUser } from "react-icons/fi";
import { fetchSahhliCorrections, fetchSahhliHomework } from "../../api/sahhliApi";
import { SahhliCard, SahhliHeader, SahhliPage, scoreColor } from "./SahhliUi";

const statusInfo = {
  uploaded: { label: "في الانتظار", color: "gray" },
  processing: { label: "جاري التصحيح", color: "blue" },
  done: { label: "مكتمل", color: "green" },
  failed: { label: "فشل", color: "red" },
};

const fmt = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? String(Number(v.toFixed(2))) : "0";
};

export default function TeacherSahhliResultsPage() {
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const toast = useToast();
  const [homework, setHomework] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const muted = useColorModeValue("gray.500", "gray.400");

  const load = useCallback(async () => {
    const [hw, corrections] = await Promise.all([fetchSahhliHomework(id, token), fetchSahhliCorrections(id, token)]);
    setHomework(hw?.homework || null);
    setRows(corrections);
  }, [id, token]);

  useEffect(() => {
    load()
      .catch(() => toast({ title: "تعذر تحميل النتائج", status: "error" }))
      .finally(() => setLoading(false));
  }, [load, toast]);

  useEffect(() => {
    if (!rows.some((r) => r.status === "processing" || r.status === "uploaded")) return undefined;
    const t = setInterval(() => load().catch(() => undefined), 2500);
    return () => clearInterval(t);
  }, [rows, load]);

  const done = rows.filter((r) => r.status === "done");
  const pct = (r) => (Number(r.total_max) > 0 ? Number(r.total_awarded) / Number(r.total_max) : 0);
  const avg = done.length ? done.reduce((a, r) => a + pct(r), 0) / done.length : 0;
  const best = done.length ? Math.max(...done.map(pct)) : 0;

  return (
    <SahhliPage maxW="4xl">
      <SahhliHeader
        title="نتائج التصحيح"
        subtitle={homework?.title || "..."}
        icon={FiBarChart2}
        backTo="/sahhli"
        actions={
          homework?.key_status === "ready" && (
            <Button
              as={RouterLink}
              to={`/sahhli/${id}/correct`}
              leftIcon={<FiCamera />}
              bg="white"
              color="orange.600"
              _hover={{ bg: "orange.50" }}
            >
              صحح ورقة جديدة
            </Button>
          )
        }
      />

      {loading ? (
        <Stack spacing={3}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} h="80px" borderRadius="xl" />
          ))}
        </Stack>
      ) : rows.length === 0 ? (
        <SahhliCard textAlign="center" py={10}>
          <Icon as={FiCamera} boxSize={10} color="orange.400" mb={3} />
          <Heading size="md" mb={2}>
            لسه مفيش أوراق متصححة
          </Heading>
          <Text color={muted} mb={5}>
            صوّر ورقة أول طالب وابدأ التصحيح
          </Text>
          <Button as={RouterLink} to={`/sahhli/${id}/correct`} colorScheme="orange" leftIcon={<FiCamera />}>
            صحح ورقة طالب
          </Button>
        </SahhliCard>
      ) : (
        <>
          <SimpleGrid columns={{ base: 3 }} spacing={3} mb={5}>
            {[
              { label: "الأوراق", value: rows.length },
              { label: "متوسط الدرجات", value: done.length ? `${Math.round(avg * 100)}%` : "—" },
              { label: "أعلى درجة", value: done.length ? `${Math.round(best * 100)}%` : "—" },
            ].map((s) => (
              <SahhliCard key={s.label} p={4} textAlign="center">
                <Text fontSize="sm" color={muted}>
                  {s.label}
                </Text>
                <Text fontSize="2xl" fontWeight="bold" dir="ltr">
                  {s.value}
                </Text>
              </SahhliCard>
            ))}
          </SimpleGrid>

          <Stack spacing={3}>
            {rows.map((row) => {
              const st = statusInfo[row.status] || statusInfo.uploaded;
              const isDone = row.status === "done";
              const color = scoreColor(row.total_awarded, row.total_max);
              return (
                <LinkBox key={row.id} as={SahhliCard} p={4} _hover={{ boxShadow: "md" }} transition="box-shadow .15s">
                  <Flex align="center" gap={4}>
                    <Flex boxSize={10} borderRadius="full" bg="orange.50" color="orange.500" align="center" justify="center" flexShrink={0}>
                      <Icon as={FiUser} />
                    </Flex>
                    <Box flex={1} minW={0}>
                      <HStack spacing={2} mb={isDone ? 2 : 0} flexWrap="wrap">
                        <LinkOverlay as={RouterLink} to={`/sahhli/${id}/results/${row.id}`}>
                          <Text fontWeight="bold" noOfLines={1}>
                            {row.student_name || "بدون اسم"}
                          </Text>
                        </LinkOverlay>
                        <Badge colorScheme={st.color} variant="subtle">
                          {st.label}
                        </Badge>
                        {!isDone && row.status !== "failed" && <Spinner size="xs" color="blue.400" />}
                      </HStack>
                      {isDone && (
                        <Progress value={pct(row) * 100} colorScheme={color} size="sm" borderRadius="full" />
                      )}
                    </Box>
                    <Box textAlign="center" minW="70px">
                      {isDone ? (
                        <Text fontWeight="bold" fontSize="lg" color={`${color}.500`} dir="ltr">
                          {fmt(row.total_awarded)} / {fmt(row.total_max)}
                        </Text>
                      ) : (
                        <Text color={muted}>—</Text>
                      )}
                    </Box>
                    <Icon as={FiChevronLeft} color={muted} />
                  </Flex>
                </LinkBox>
              );
            })}
          </Stack>
        </>
      )}
    </SahhliPage>
  );
}
