/**
 * يخدم /manifest.webmanifest باسم وأيقونة منصة المدرس حسب الـ Host
 * (يعمل في vite / preview — وفي الإنتاج يعتمد الـ SW على نفس الهوية).
 */
function parseSubdomainFromHost(host, rootDomain) {
  const hostname = String(host || "")
    .split(":")[0]
    .toLowerCase();

  if (!hostname || hostname === "localhost" || hostname === "127.0.0.1") {
    return null;
  }

  if (hostname.endsWith(".localhost")) {
    const sub = hostname.slice(0, -".localhost".length);
    return sub && sub !== "www" ? sub : null;
  }

  const roots = String(rootDomain || "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  for (const fallback of ["emlectures.com", "em-online.online"]) {
    if (!roots.includes(fallback)) roots.push(fallback);
  }

  for (const root of roots) {
    if (hostname === root) return null;
    if (hostname.endsWith(`.${root}`)) {
      const sub = hostname.slice(0, -(`.${root}`).length);
      if (!sub || sub === "www" || sub.includes(".")) return null;
      return sub;
    }
  }
  return null;
}

function shortAppName(name, fallback = "منصتي") {
  const raw = String(name || "").trim() || fallback;
  if (raw.length <= 12) return raw;
  return `${raw.slice(0, 11)}…`;
}

function absoluteUrl(url, origin) {
  if (!url) return "";
  const raw = String(url).trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:")) return raw;
  try {
    return new URL(raw.startsWith("/") ? raw : `/${raw}`, origin).href;
  } catch {
    return raw;
  }
}

function buildIcons(iconUrl, origin) {
  const defaults = [
    { src: `${origin}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
    { src: `${origin}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
    { src: `${origin}/icons/maskable-192.png`, sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: `${origin}/icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
  ];
  if (!iconUrl) return defaults;
  const abs = absoluteUrl(iconUrl, origin);
  return [
    { src: abs, sizes: "192x192", type: "image/png", purpose: "any" },
    { src: abs, sizes: "512x512", type: "image/png", purpose: "any" },
    { src: abs, sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: abs, sizes: "512x512", type: "image/png", purpose: "maskable" },
  ];
}

function buildManifest({ subdomain, name, description, iconUrl, themeColor, origin }) {
  const appName = String(name || "").trim() || subdomain.replace(/[-_]+/g, " ") || "منصتي";
  const shortName = shortAppName(appName);
  const icons = buildIcons(iconUrl, origin);
  return {
    id: `${origin}/?pwa=${encodeURIComponent(subdomain || "app")}`,
    name: appName,
    short_name: shortName,
    description:
      String(description || "").trim() ||
      `منصة ${appName} التعليمية — كورسات ومحاضرات وامتحانات أونلاين.`,
    lang: "ar",
    dir: "rtl",
    start_url: `${origin}/`,
    scope: `${origin}/`,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#ffffff",
    theme_color: themeColor || "#3182CE",
    categories: ["education", "productivity"],
    icons,
    shortcuts: [
      {
        name: "الصفحة الرئيسية",
        short_name: "الرئيسية",
        url: `${origin}/home`,
        icons: [{ src: icons[0]?.src, sizes: "192x192" }],
      },
      {
        name: "كورساتي",
        short_name: "كورساتي",
        url: `${origin}/my-courses`,
        icons: [{ src: icons[0]?.src, sizes: "192x192" }],
      },
    ],
  };
}

async function fetchTenantPublic(subdomain, apiBase) {
  const base = String(apiBase || "http://127.0.0.1:8000").replace(/\/$/, "");
  const response = await fetch(
    `${base}/api/tenants/public/${encodeURIComponent(subdomain)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok) return null;
  const payload = await response.json();
  return payload?.data ?? payload ?? null;
}

function resolveBranding(data, subdomain) {
  const tenant = data?.tenant || data;
  const teacher = data?.teacher;
  const name =
    tenant?.display_name ||
    tenant?.name ||
    teacher?.name ||
    subdomain.replace(/[-_]+/g, " ");
  const iconUrl =
    tenant?.favicon_url ||
    tenant?.icon_url ||
    tenant?.logo_url ||
    tenant?.brand_logo_url ||
    tenant?.avatar_url ||
    teacher?.avatar ||
    teacher?.image ||
    null;
  const themeColor =
    tenant?.primary_color || tenant?.theme?.primary_color || "#3182CE";
  const description =
    tenant?.bio || teacher?.description || `منصة ${name} التعليمية`;
  return { name, iconUrl, themeColor, description };
}

function createManifestMiddleware({ apiBase, rootDomain }) {
  return async (req, res, next) => {
    try {
      if (req.method !== "GET") return next();
      const pathname = String(req.url || "").split("?")[0];
      if (pathname !== "/manifest.webmanifest") return next();

      const host = req.headers.host || "";
      const qsTenant = new URL(req.url || "/", "http://local").searchParams.get("tenant");
      const subdomain =
        (qsTenant && qsTenant !== "app" ? qsTenant : null) ||
        parseSubdomainFromHost(host, rootDomain);

      if (!subdomain) return next();

      const proto = req.headers["x-forwarded-proto"] || "http";
      const origin = `${proto}://${host}`;
      const data = await fetchTenantPublic(subdomain, apiBase);
      const branding = data
        ? resolveBranding(data, subdomain)
        : {
            name: subdomain.replace(/[-_]+/g, " "),
            iconUrl: null,
            themeColor: "#3182CE",
            description: "",
          };

      const manifest = buildManifest({
        subdomain,
        ...branding,
        origin,
      });

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(manifest));
    } catch {
      next();
    }
  };
}

export default function tenantPwaManifestPlugin(options = {}) {
  const apiBase =
    options.apiBase ||
    process.env.VITE_API_PROXY_TARGET ||
    process.env.VITE_API_BASE_URL ||
    "http://127.0.0.1:8000";
  const rootDomain = options.rootDomain || process.env.VITE_TENANT_ROOT_DOMAIN || "";

  const attach = (server) => {
    server.middlewares.use(createManifestMiddleware({ apiBase, rootDomain }));
  };

  return {
    name: "tenant-pwa-manifest",
    configureServer(server) {
      attach(server);
    },
    configurePreviewServer(server) {
      attach(server);
    },
  };
}
