import baseUrl from "./baseUrl";

const API = "/api/whatsapp/sales-agent/campaigns";

async function call(method, path, { data, params } = {}) {
  const res = await baseUrl.request({
    method,
    url: `${API}${path}`,
    data,
    params,
    headers: { "X-Tenant-Subdomain": "default" },
  });
  return res.data?.data;
}

function form(file, fields = {}) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  });
  fd.append("file", file);
  return fd;
}

async function download(path, fileName) {
  const res = await baseUrl.get(`${API}${path}`, {
    responseType: "blob",
    headers: { "X-Tenant-Subdomain": "default" },
  });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const campaignsApi = {
  options: () => call("get", "/options"),
  list: (params) => call("get", "", { params }),
  get: (id) => call("get", `/${id}`),
  create: (data) => call("post", "", { data }),
  update: (id, data) => call("patch", `/${id}`, { data }),
  remove: (id) => call("delete", `/${id}`),
  previewImport: (file, fields) => call("post", "/import/preview", { data: form(file, fields) }),
  importRecipients: (id, file, fields) => call("post", `/${id}/recipients`, { data: form(file, fields) }),
  recipients: (id, params) => call("get", `/${id}/recipients`, { params }),
  uploadImage: (id, file) => call("post", `/${id}/image`, { data: form(file) }),
  removeImage: (id) => call("delete", `/${id}/image`),
  start: (id) => call("post", `/${id}/start`, { data: { consent_confirmed: true } }),
  pause: (id) => call("post", `/${id}/pause`, { data: {} }),
  resume: (id) => call("post", `/${id}/resume`, { data: {} }),
  cancel: (id) => call("post", `/${id}/cancel`, { data: {} }),
  events: (id) => call("get", `/${id}/events`),
  exportReport: (id) => download(`/${id}/export`, `campaign-${id}-report.xlsx`),
  downloadTemplate: () => download("/template", "campaign-template.xlsx"),
  optOuts: (params) => call("get", "/opt-outs", { params }),
  addOptOut: (data) => call("post", "/opt-outs", { data }),
  removeOptOut: (phone) => call("delete", `/opt-outs/${phone}`),
};
