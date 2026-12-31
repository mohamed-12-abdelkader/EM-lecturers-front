import baseUrl from "./baseUrl";
import { resolvePublicImageUrl } from "../utils/highQualityImageUrl";

const API = "/api/sahhli";

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function sahhliFileUrl(path) {
  if (!path) return "";
  const raw = String(path).trim();
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:")) {
    return resolvePublicImageUrl(raw) || raw;
  }
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  return resolvePublicImageUrl(normalized) || normalized;
}

export async function fetchSahhliHomeworks(token) {
  const { data } = await baseUrl.get(`${API}/homeworks`, { headers: authHeaders(token) });
  return Array.isArray(data?.homeworks) ? data.homeworks : [];
}

export async function createSahhliHomework({ title, totalScore, files }, token) {
  const form = new FormData();
  form.append("title", title);
  if (totalScore) form.append("total_score", String(totalScore));
  for (const file of files) form.append("files", file);
  const { data } = await baseUrl.post(`${API}/homeworks`, form, { headers: authHeaders(token) });
  return data?.homework;
}

export async function fetchSahhliHomework(id, token) {
  const { data } = await baseUrl.get(`${API}/homeworks/${id}`, { headers: authHeaders(token) });
  return data;
}

export async function patchSahhliHomework(id, payload, token) {
  const { data } = await baseUrl.patch(`${API}/homeworks/${id}`, payload, {
    headers: authHeaders(token),
  });
  return data?.homework;
}

export async function replaceSahhliKeyPages(id, files, token) {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  const { data } = await baseUrl.post(`${API}/homeworks/${id}/key-pages`, form, {
    headers: authHeaders(token),
  });
  return data;
}

export async function reextractSahhliKey(id, token) {
  const { data } = await baseUrl.post(
    `${API}/homeworks/${id}/reextract`,
    {},
    { headers: authHeaders(token) },
  );
  return data;
}

export async function deleteSahhliHomework(id, token) {
  const { data } = await baseUrl.delete(`${API}/homeworks/${id}`, { headers: authHeaders(token) });
  return data;
}

export async function fetchSahhliCorrections(homeworkId, token) {
  const { data } = await baseUrl.get(`${API}/homeworks/${homeworkId}/corrections`, {
    headers: authHeaders(token),
  });
  return Array.isArray(data?.corrections) ? data.corrections : [];
}

export async function createSahhliCorrection(homeworkId, { studentName, files }, token) {
  const form = new FormData();
  if (studentName) form.append("student_name", studentName);
  for (const file of files) form.append("files", file);
  const { data } = await baseUrl.post(`${API}/homeworks/${homeworkId}/corrections`, form, {
    headers: authHeaders(token),
  });
  return data?.correction;
}

export async function fetchSahhliCorrection(id, token) {
  const { data } = await baseUrl.get(`${API}/corrections/${id}`, { headers: authHeaders(token) });
  return data;
}

export async function patchSahhliGrade(gradeId, payload, token) {
  const { data } = await baseUrl.patch(`${API}/grades/${gradeId}`, payload, {
    headers: authHeaders(token),
  });
  return data;
}
