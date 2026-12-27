import { useCallback } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../api/centerMgmtApi";

export const centerMgmtKeys = {
  all: ["teacher-center"],
  dashboard: (params) => [...centerMgmtKeys.all, "dashboard", params],
  grades: () => [...centerMgmtKeys.all, "grades"],
  groups: (params) => [...centerMgmtKeys.all, "groups", params],
  group: (groupId) => [...centerMgmtKeys.all, "group", String(groupId)],
  groupStudents: (groupId) => [...centerMgmtKeys.all, "group-students", String(groupId)],
  groupExams: (groupId) => [...centerMgmtKeys.all, "group-exams", String(groupId)],
  groupExamSheet: (groupId, examId) => [
    ...centerMgmtKeys.all,
    "group-exam-sheet",
    String(groupId),
    String(examId),
  ],
  studentExams: (studentId) => [...centerMgmtKeys.all, "student-exams", String(studentId)],
  students: (params) => [...centerMgmtKeys.all, "students", params],
  student: (studentId) => [...centerMgmtKeys.all, "student", String(studentId)],
  studentQr: (studentId) => [...centerMgmtKeys.all, "student-qr", String(studentId)],
  studentAttendance: (studentId, params) => [
    ...centerMgmtKeys.all,
    "student-attendance",
    String(studentId),
    params,
  ],
  studentAttendanceReport: (studentId, params) => [
    ...centerMgmtKeys.all,
    "student-attendance-report",
    String(studentId),
    params,
  ],
  groupAttendanceReport: (groupId, params) => [
    ...centerMgmtKeys.all,
    "group-attendance-report",
    String(groupId),
    params,
  ],
  attendance: (params) => [...centerMgmtKeys.all, "attendance", params],
  months: () => [...centerMgmtKeys.all, "months"],
  billingMonth: (year, month, params) => [
    ...centerMgmtKeys.all,
    "billing-month",
    String(year),
    String(month),
    params,
  ],
  payments: (params) => [...centerMgmtKeys.all, "payments", params],
  settings: () => [...centerMgmtKeys.all, "settings"],
  weeklyAttendance: (params) => [...centerMgmtKeys.all, "weekly-attendance", params],
  attendanceStats: (params) => [...centerMgmtKeys.all, "attendance-stats", params],
  attendanceRankings: (params) => [...centerMgmtKeys.all, "attendance-rankings", params],
};

function invalidateCore(qc) {
  qc.invalidateQueries({ queryKey: centerMgmtKeys.all });
}

export function usePlatformGrades() {
  return useQuery({
    queryKey: centerMgmtKeys.grades(),
    queryFn: api.fetchPlatformGrades,
  });
}

export function useDashboard(params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.dashboard(params),
    queryFn: () => api.fetchDashboard(params),
  });
}

export function useGroups(params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.groups(params),
    queryFn: () => api.fetchGroups(params),
    placeholderData: keepPreviousData,
  });
}

export function useGroup(groupId) {
  return useQuery({
    queryKey: centerMgmtKeys.group(groupId),
    queryFn: () => api.fetchGroup(groupId),
    enabled: Boolean(groupId),
  });
}

export function useGroupStudents(groupId) {
  return useQuery({
    queryKey: centerMgmtKeys.groupStudents(groupId),
    queryFn: () => api.fetchGroupStudents(groupId),
    enabled: Boolean(groupId),
  });
}

export function useGroupExams(groupId) {
  return useQuery({
    queryKey: centerMgmtKeys.groupExams(groupId),
    queryFn: () => api.fetchGroupExams(groupId),
    enabled: Boolean(groupId),
  });
}

export function useGroupExamSheet(groupId, examId) {
  return useQuery({
    queryKey: centerMgmtKeys.groupExamSheet(groupId, examId),
    queryFn: () => api.fetchGroupExamSheet(groupId, examId),
    enabled: Boolean(groupId && examId),
  });
}

export function useStudentExams(studentId) {
  return useQuery({
    queryKey: centerMgmtKeys.studentExams(studentId),
    queryFn: () => api.fetchStudentExams(studentId),
    enabled: Boolean(studentId),
  });
}

export function useStudents(params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.students(params),
    queryFn: () => api.fetchStudents(params),
    placeholderData: keepPreviousData,
  });
}

export function useStudent(studentId) {
  return useQuery({
    queryKey: centerMgmtKeys.student(studentId),
    queryFn: () => api.fetchStudent(studentId),
    enabled: Boolean(studentId),
  });
}

export function useStudentQr(studentId) {
  return useQuery({
    queryKey: centerMgmtKeys.studentQr(studentId),
    queryFn: () => api.fetchStudentQr(studentId),
    enabled: Boolean(studentId),
  });
}

export function useStudentAttendanceReport(studentId, params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.studentAttendanceReport(studentId, params),
    queryFn: () => api.fetchStudentAttendanceReport(studentId, params),
    enabled: Boolean(studentId),
  });
}

export function useGroupAttendanceReport(groupId, params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.groupAttendanceReport(groupId, params),
    queryFn: () => api.fetchGroupAttendanceReport(groupId, params),
    enabled: Boolean(groupId),
  });
}

/** صفوف الحضور من أي شكل يرجّعه الـ API. */
export function attendanceRows(data) {
  if (Array.isArray(data)) return data;
  return data?.items || data?.records || data?.attendance || [];
}

export function useAttendance(params = {}, options = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.attendance(params),
    queryFn: () => api.fetchAttendance(params),
    enabled: Boolean((params.group_id || params.groupId) && params.date),
    ...options,
  });
}

/**
 * يحدّث كاش حضور الحصة بالصفوف المسجّلة بدل إعادة تحميل القائمة بعد كل كارت.
 * يلغي أي تحميل جارٍ لأنه بدأ قبل التسجيل وكان سيمسحه من الشاشة.
 */
export function useAttendanceCache() {
  const qc = useQueryClient();
  const patchRows = useCallback(
    async (params, rows) => {
      const key = centerMgmtKeys.attendance(params);
      if (!rows.length || qc.getQueryData(key) === undefined) return;
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData(key, (data) => {
        const byStudent = new Map(attendanceRows(data).map((r) => [Number(r.student_id), r]));
        rows.forEach((row) => {
          const id = Number(row.student_id);
          byStudent.set(id, { ...byStudent.get(id), ...row });
        });
        return [...byStudent.values()];
      });
    },
    [qc],
  );
  const refreshAll = useCallback(() => invalidateAttendance(qc), [qc]);
  return { patchRows, refreshAll };
}

export function useBillingMonths() {
  return useQuery({
    queryKey: centerMgmtKeys.months(),
    queryFn: api.fetchBillingMonths,
  });
}

export function useBillingMonth(year, month, params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.billingMonth(year, month, params),
    queryFn: () => api.fetchBillingMonth(year, month, params),
    enabled: Boolean(year && month),
  });
}

export function usePayments(params = {}) {
  return useQuery({
    queryKey: centerMgmtKeys.payments(params),
    queryFn: () => api.fetchPayments(params),
    placeholderData: keepPreviousData,
  });
}

export function useGroupMutations() {
  const qc = useQueryClient();
  return {
    createGroup: useMutation({
      mutationFn: api.createGroup,
      onSuccess: () => invalidateCore(qc),
    }),
    updateGroup: useMutation({
      mutationFn: ({ groupId, payload }) => api.updateGroup(groupId, payload),
      onSuccess: () => invalidateCore(qc),
    }),
    deleteGroup: useMutation({
      mutationFn: (groupId) => api.deleteGroup(groupId),
      onSuccess: () => invalidateCore(qc),
    }),
  };
}

export function useGroupExamMutations() {
  const qc = useQueryClient();
  const invalidateExams = (groupId, examId, studentId) => {
    qc.invalidateQueries({ queryKey: centerMgmtKeys.groupExams(groupId) });
    if (examId) {
      qc.invalidateQueries({ queryKey: centerMgmtKeys.groupExamSheet(groupId, examId) });
    }
    if (studentId) {
      qc.invalidateQueries({ queryKey: centerMgmtKeys.student(studentId) });
      qc.invalidateQueries({ queryKey: centerMgmtKeys.studentExams(studentId) });
    }
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "student"] });
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "student-exams"] });
  };

  return {
    createExam: useMutation({
      mutationFn: ({ groupId, payload }) => api.createGroupExam(groupId, payload),
      onSuccess: (_, { groupId }) => invalidateExams(groupId),
    }),
    bulkGrades: useMutation({
      mutationFn: ({ groupId, examId, payload }) =>
        api.updateGroupExamGrades(groupId, examId, payload),
      onSuccess: (_, { groupId, examId }) => invalidateExams(groupId, examId),
    }),
    patchGrade: useMutation({
      mutationFn: ({ groupId, examId, studentId, payload }) =>
        api.updateGroupExamStudentGrade(groupId, examId, studentId, payload),
      onSuccess: (_, { groupId, examId, studentId }) =>
        invalidateExams(groupId, examId, studentId),
    }),
  };
}

export function useStudentMutations() {
  const qc = useQueryClient();
  return {
    addStudentToGroup: useMutation({
      mutationFn: ({ groupId, payload }) => api.addStudentToGroup(groupId, payload),
      onSuccess: () => invalidateCore(qc),
    }),
    updateStudent: useMutation({
      mutationFn: ({ studentId, payload }) => api.updateStudent(studentId, payload),
      onSuccess: () => invalidateCore(qc),
    }),
    deleteStudent: useMutation({
      mutationFn: (studentId) => api.deleteStudent(studentId),
      onSuccess: () => invalidateCore(qc),
    }),
    enrollStudent: useMutation({
      mutationFn: ({ studentId, groupId }) => api.enrollStudent(studentId, groupId),
      onSuccess: () => invalidateCore(qc),
    }),
    unenrollStudent: useMutation({
      mutationFn: ({ studentId, groupId }) => api.unenrollStudent(studentId, groupId),
      onSuccess: () => invalidateCore(qc),
    }),
  };
}

export function useCenterSettings() {
  return useQuery({
    queryKey: centerMgmtKeys.settings(),
    queryFn: api.fetchCenterSettings,
  });
}

export function useWeeklyAttendance(params = {}, enabled = true) {
  return useQuery({
    queryKey: centerMgmtKeys.weeklyAttendance(params),
    queryFn: () => api.fetchWeeklyAttendance(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAttendanceStats(params = {}, enabled = true) {
  return useQuery({
    queryKey: centerMgmtKeys.attendanceStats(params),
    queryFn: () => api.fetchAttendanceStats(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAttendanceRankings(params = {}, enabled = true) {
  return useQuery({
    queryKey: centerMgmtKeys.attendanceRankings(params),
    queryFn: () => api.fetchAttendanceRankings(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

const ATTENDANCE_KEYS = [
  "attendance",
  "dashboard",
  "student-attendance",
  "student-attendance-report",
  "group-attendance-report",
  "weekly-attendance",
  "attendance-stats",
  "attendance-rankings",
];

function invalidateAttendance(qc) {
  ATTENDANCE_KEYS.forEach((key) =>
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, key] }),
  );
}

export function useAttendanceMutations() {
  const qc = useQueryClient();
  const invalidate = () => invalidateAttendance(qc);

  return {
    record: useMutation({
      mutationFn: api.recordManualAttendance,
      onSuccess: invalidate,
    }),
    /** الصفحة تحدّث الكاش بالنتيجة ثم تستدعي refreshAll بنفسها. */
    bulk: useMutation({ mutationFn: api.bulkRecordAttendance }),
  };
}

export function useSettingsMutations() {
  const qc = useQueryClient();
  return {
    updateSettings: useMutation({
      mutationFn: api.updateCenterSettings,
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: centerMgmtKeys.settings() });
        qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "dashboard"] });
        qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "weekly-attendance"] });
      },
    }),
  };
}

export function useBillingMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "billing-month"] });
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "months"] });
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "dashboard"] });
    qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "payments"] });
  };

  return {
    openMonth: useMutation({
      mutationFn: api.openBillingMonth,
      onSuccess: invalidate,
    }),
    closeMonth: useMutation({
      mutationFn: ({ year, month }) => api.closeBillingMonth(year, month),
      onSuccess: invalidate,
    }),
    closeAndOpenNext: useMutation({
      mutationFn: api.closeAndOpenNextBillingMonth,
      onSuccess: invalidate,
    }),
    updateSubscription: useMutation({
      mutationFn: ({ subscriptionId, payload }) =>
        api.updateSubscription(subscriptionId, payload),
      onSuccess: invalidate,
    }),
    bulkUpdate: useMutation({
      mutationFn: api.bulkUpdateSubscriptions,
      onSuccess: invalidate,
    }),
  };
}

export function usePaymentMutations() {
  const qc = useQueryClient();
  return {
    createPayment: useMutation({
      mutationFn: api.createPayment,
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "payments"] });
        qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "billing-month"] });
        qc.invalidateQueries({ queryKey: [...centerMgmtKeys.all, "dashboard"] });
      },
    }),
  };
}
