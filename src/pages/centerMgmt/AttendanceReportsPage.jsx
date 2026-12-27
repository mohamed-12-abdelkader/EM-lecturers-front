import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Flex,
  Input,
  Select,
  SimpleGrid,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import {
  useAttendanceRankings,
  useAttendanceStats,
  useGroups,
  useWeeklyAttendance,
  useCenterSettings,
} from "../../Hooks/centerMgmt/useCenterMgmtQueries";
import { apiErrorMessage } from "../../api/centerMgmtApi";
import { formatDate, toLocalISO, todayISO } from "./centerMgmtUtils";
import {
  EmptyState,
  FilterBar,
  KpiCard,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  Surface,
} from "./components/UiBits";

function monthRange(offset = 0) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  const y = d.getFullYear();
  const m = d.getMonth();
  const from = new Date(y, m, 1);
  const to = new Date(y, m + 1, 0);
  return { from: toLocalISO(from), to: toLocalISO(to) };
}

function LoadFailed({ query }) {
  return (
    <EmptyState
      title="تعذر تحميل البيانات"
      description={apiErrorMessage(query.error)}
      action={
        <Button size="sm" isLoading={query.isFetching} onClick={() => query.refetch()}>
          إعادة المحاولة
        </Button>
      }
    />
  );
}

export default function AttendanceReportsPage() {
  const preset = monthRange(0);
  const [from, setFrom] = useState(preset.from);
  const [to, setTo] = useState(preset.to);
  const [groupId, setGroupId] = useState("");
  const [orderBy, setOrderBy] = useState("most_present");
  const [search, setSearch] = useState("");
  const [weekStart, setWeekStart] = useState(todayISO);

  const { data: settings } = useCenterSettings();
  const { data: groupsData } = useGroups({ limit: 100 });
  const groups = groupsData?.items || [];

  const rangeParams = useMemo(
    () => ({
      from,
      to,
      group_id: groupId || undefined,
    }),
    [from, to, groupId]
  );

  const rankingParams = useMemo(
    () => ({
      ...rangeParams,
      order_by: orderBy,
      search: search || undefined,
      limit: 100,
    }),
    [rangeParams, orderBy, search]
  );

  const statsQuery = useAttendanceStats(rangeParams, Boolean(from && to));
  const { data: statsData, isLoading: statsLoading } = statsQuery;
  const ranksQuery = useAttendanceRankings(rankingParams, Boolean(from && to));
  const { data: rankings = [], isLoading: ranksLoading } = ranksQuery;
  const flexible = settings?.attendance_mode === "flexible_weekly";
  const weeklyQuery = useWeeklyAttendance(
    { week_start: weekStart || undefined, group_id: groupId || undefined, search: search || undefined },
    flexible
  );
  const { data: weekly, isLoading: weeklyLoading } = weeklyQuery;

  const stats = statsData?.stats || {};

  return (
    <Box>
      <PageHeader
        title="تقارير الحضور"
        description="إحصائيات وترتيب الطلاب ومتابعة الالتزام الأسبوعي"
      />

      <FilterBar>
        <Select
          size="sm"
          maxW="180px"
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (v === "this_month") {
              const r = monthRange(0);
              setFrom(r.from);
              setTo(r.to);
            } else if (v === "prev_month") {
              const r = monthRange(-1);
              setFrom(r.from);
              setTo(r.to);
            }
          }}
          placeholder="فترة سريعة"
        >
          <option value="this_month">الشهر الحالي</option>
          <option value="prev_month">شهر سابق</option>
        </Select>
        <Input type="date" size="sm" maxW="160px" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" size="sm" maxW="160px" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select size="sm" maxW="200px" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">كل المجموعات</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Input
          size="sm"
          maxW="200px"
          placeholder="بحث بالاسم"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </FilterBar>

      {statsLoading ? (
        <LoadingBlock />
      ) : statsQuery.isError ? (
        <LoadFailed query={statsQuery} />
      ) : (
        <SimpleGrid columns={{ base: 2, md: 3, lg: 6 }} spacing={3} mb={5}>
          <KpiCard label="حضور" value={stats.present ?? 0} color="green" />
          <KpiCard label="غياب" value={stats.absent ?? 0} color="red" />
          <KpiCard label="تأخر" value={stats.late ?? 0} color="orange" />
          <KpiCard label="بعذر" value={stats.excused ?? 0} color="purple" />
          <KpiCard label="متوسط الالتزام" value={`${stats.average_attendance_rate ?? 0}%`} color="teal" />
          <KpiCard label="طلاب بسجل" value={stats.students_with_records ?? 0} color="blue" />
        </SimpleGrid>
      )}

      {flexible ? (
        <Surface mb={5}>
          <Flex justify="space-between" align="center" mb={3} gap={3} flexWrap="wrap">
            <Box>
              <Text fontWeight="bold">الالتزام الأسبوعي</Text>
              <Text fontSize="sm" color="gray.500">
                {weekly
                  ? `${formatDate(weekly.week_start)} → ${formatDate(weekly.week_end)} · المطلوب ${weekly.settings?.weekly_required_sessions ?? "—"}`
                  : "—"}
              </Text>
            </Box>
            <Input
              type="date"
              size="sm"
              maxW="170px"
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
            />
          </Flex>
          {weeklyLoading ? (
            <LoadingBlock />
          ) : weeklyQuery.isError ? (
            <LoadFailed query={weeklyQuery} />
          ) : !weekly?.students?.length ? (
            <EmptyState title="لا توجد بيانات لهذا الأسبوع" />
          ) : (
            <>
              <SimpleGrid columns={{ base: 2, md: 3 }} spacing={3} mb={4}>
                <KpiCard label="الطلاب" value={weekly.summary?.students_count ?? 0} />
                <KpiCard label="مكتمل" value={weekly.summary?.completed_count ?? 0} color="green" />
                <KpiCard label="غير مكتمل" value={weekly.summary?.incomplete_count ?? 0} color="orange" />
              </SimpleGrid>
              <TableContainer>
                <Table size="sm">
                  <Thead>
                    <Tr>
                      <Th>الطالب</Th>
                      <Th>حضر</Th>
                      <Th>المطلوب</Th>
                      <Th>المتبقي</Th>
                      <Th>الحالة</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {weekly.students.map((s) => (
                      <Tr key={s.student_id}>
                        <Td>{s.student_name}</Td>
                        <Td>{s.attended}</Td>
                        <Td>{s.required}</Td>
                        <Td>{s.remaining}</Td>
                        <Td>
                          <StatusBadge scheme={s.completed ? "green" : "orange"}>
                            {s.completed ? "مكتمل" : "غير مكتمل"}
                          </StatusBadge>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </>
          )}
        </Surface>
      ) : null}

      <Surface>
        <Flex justify="space-between" align="center" mb={3} gap={3} flexWrap="wrap">
          <Text fontWeight="bold">ترتيب الطلاب</Text>
          <Select size="sm" maxW="220px" value={orderBy} onChange={(e) => setOrderBy(e.target.value)}>
            <option value="most_present">الأكثر حضوراً</option>
            <option value="most_absent">الأكثر غياباً</option>
            <option value="highest_rate">أعلى نسبة التزام</option>
            <option value="lowest_rate">أقل نسبة التزام</option>
          </Select>
        </Flex>

        {ranksLoading ? (
          <LoadingBlock />
        ) : ranksQuery.isError ? (
          <LoadFailed query={ranksQuery} />
        ) : !rankings.length ? (
          <EmptyState title="لا توجد سجلات في هذه الفترة" />
        ) : (
          <TableContainer>
            <Table size="sm">
              <Thead>
                <Tr>
                  <Th>#</Th>
                  <Th>الطالب</Th>
                  <Th>حضور</Th>
                  <Th>غياب</Th>
                  <Th>تأخر</Th>
                  <Th>نسبة الالتزام</Th>
                </Tr>
              </Thead>
              <Tbody>
                {rankings.map((r, idx) => (
                  <Tr key={r.student_id}>
                    <Td>{idx + 1}</Td>
                    <Td>
                      <Text fontWeight="semibold">{r.student_name}</Text>
                      <Text fontSize="xs" color="gray.500">
                        {r.student_code}
                      </Text>
                    </Td>
                    <Td>{r.present}</Td>
                    <Td>{r.absent}</Td>
                    <Td>{r.late}</Td>
                    <Td>{r.total_days ? `${r.attendance_rate}%` : "—"}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Surface>
    </Box>
  );
}
