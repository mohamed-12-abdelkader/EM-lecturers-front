import baseUrl from "./baseUrl";

export const SCIENTIFIC_SUPPORT_API = "/api/scientific-support";

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Admin */
export async function fetchAdminScientificSubjects(token) {
  const { data } = await baseUrl.get(`${SCIENTIFIC_SUPPORT_API}/admin/subjects`, {
    headers: authHeaders(token),
  });
  return Array.isArray(data?.subjects) ? data.subjects : [];
}

export async function setSubjectActive(subjectId, isActive, token) {
  const { data } = await baseUrl.patch(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/active`,
    { is_active: isActive },
    { headers: authHeaders(token) }
  );
  return data?.subject;
}

export async function fetchSubjectTeachers(subjectId, token) {
  const { data } = await baseUrl.get(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/teachers`,
    { headers: authHeaders(token) }
  );
  return Array.isArray(data?.teachers) ? data.teachers : [];
}

export async function assignTeacherToSubject(subjectId, teacherId, token) {
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/teachers`,
    { teacher_id: teacherId },
    { headers: authHeaders(token) }
  );
  return data?.assignment;
}

export async function removeTeacherFromSubject(subjectId, teacherId, token) {
  const { data } = await baseUrl.delete(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/teachers/${teacherId}`,
    { headers: authHeaders(token) }
  );
  return data;
}

export async function fetchAdminLessons(subjectId, token) {
  const { data } = await baseUrl.get(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/lessons`,
    { headers: authHeaders(token) }
  );
  return Array.isArray(data?.lessons) ? data.lessons : [];
}

export async function createAdminLesson(subjectId, payload, token) {
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/admin/subjects/${subjectId}/lessons`,
    payload,
    { headers: authHeaders(token) }
  );
  return data?.lesson;
}

export async function updateAdminLesson(lessonId, payload, token) {
  const { data } = await baseUrl.patch(
    `${SCIENTIFIC_SUPPORT_API}/admin/lessons/${lessonId}`,
    payload,
    { headers: authHeaders(token) }
  );
  return data?.lesson;
}

export async function deleteAdminLesson(lessonId, token) {
  const { data } = await baseUrl.delete(
    `${SCIENTIFIC_SUPPORT_API}/admin/lessons/${lessonId}`,
    { headers: authHeaders(token) }
  );
  return data;
}

export async function fetchAdminLessonFiles(lessonId, token) {
  const { data } = await baseUrl.get(
    `${SCIENTIFIC_SUPPORT_API}/admin/lessons/${lessonId}/files`,
    { headers: authHeaders(token) }
  );
  return Array.isArray(data?.files) ? data.files : [];
}

export async function uploadAdminLessonFiles(lessonId, files, token) {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/admin/lessons/${lessonId}/files`,
    form,
    { headers: authHeaders(token) }
  );
  return Array.isArray(data?.files) ? data.files : [];
}

export async function deleteAdminKnowledgeFile(fileId, token) {
  const { data } = await baseUrl.delete(
    `${SCIENTIFIC_SUPPORT_API}/admin/files/${fileId}`,
    { headers: authHeaders(token) }
  );
  return data;
}

export async function reprocessAdminKnowledgeFile(fileId, token) {
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/admin/files/${fileId}/reprocess`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

export async function migrateLegacyScientificFiles(token) {
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/admin/migrate-legacy`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/** Teacher */
export async function fetchTeacherScientificSubjects(token, teacherId) {
  const params = teacherId ? { teacher_id: teacherId } : undefined;
  const { data } = await baseUrl.get(`${SCIENTIFIC_SUPPORT_API}/teacher/subjects`, {
    params,
    headers: authHeaders(token),
  });
  return Array.isArray(data?.subjects) ? data.subjects : [];
}

export async function fetchTeacherScientificLessons(subjectId, token, teacherId) {
  const params = teacherId ? { teacher_id: teacherId } : undefined;
  const { data } = await baseUrl.get(
    `${SCIENTIFIC_SUPPORT_API}/teacher/subjects/${subjectId}/lessons`,
    { params, headers: authHeaders(token) }
  );
  return Array.isArray(data?.lessons) ? data.lessons : [];
}

export async function fetchTeacherLessonFiles(lessonId, token, teacherId) {
  const params = teacherId ? { teacher_id: teacherId } : undefined;
  const { data } = await baseUrl.get(
    `${SCIENTIFIC_SUPPORT_API}/teacher/lessons/${lessonId}/files`,
    { params, headers: authHeaders(token) }
  );
  return {
    lesson: data?.lesson || null,
    admin_files: Array.isArray(data?.admin_files) ? data.admin_files : [],
    teacher_files: Array.isArray(data?.teacher_files) ? data.teacher_files : [],
  };
}

export async function uploadTeacherLessonFiles(lessonId, files, token) {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/teacher/lessons/${lessonId}/files`,
    form,
    { headers: authHeaders(token) }
  );
  return Array.isArray(data?.files) ? data.files : [];
}

export async function deleteTeacherKnowledgeFile(fileId, token) {
  const { data } = await baseUrl.delete(
    `${SCIENTIFIC_SUPPORT_API}/teacher/files/${fileId}`,
    { headers: authHeaders(token) }
  );
  return data;
}

export async function reprocessTeacherKnowledgeFile(fileId, token) {
  const { data } = await baseUrl.post(
    `${SCIENTIFIC_SUPPORT_API}/teacher/files/${fileId}/reprocess`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

export function processingStatusMeta(status) {
  switch (status) {
    case "completed":
      return { label: "مكتمل", colorScheme: "green" };
    case "processing":
      return { label: "جارٍ المعالجة", colorScheme: "blue" };
    case "failed":
      return { label: "فشل", colorScheme: "red" };
    case "pending":
    default:
      return { label: "قيد الانتظار", colorScheme: "orange" };
  }
}
