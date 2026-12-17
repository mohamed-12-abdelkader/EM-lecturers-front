/**
 * هيرو موبايل: صورة فول-بليد → تدرج للمحتوى.
 * الألوان تتبع تصميم اللاندينج (navy / ember / sky / bento) وليست ثابتة.
 */
import TenantAppLink from "../TenantAppLink";

function hexToRgb(hex) {
  const raw = String(hex || "").replace("#", "").trim();
  if (raw.length !== 6) return null;
  const n = Number.parseInt(raw, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function withAlpha(hex, alpha) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

/** يبني لوحة من design object أو colors صريحة */
export function resolveBleedColors(design, colors) {
  if (colors && (colors.bg || colors.cta)) {
    const isDark = colors.isDark ?? true;
    return {
      bg: colors.bg || (isDark ? "#0A1628" : "#F7F4EF"),
      // الثيم الفاتح: متستخدمش ctaBand الداكن عشان ما يبوّظش التباين
      bgDeep: colors.bgDeep || colors.bg || (isDark ? "#07101C" : "#FFFFFF"),
      fg: colors.fg || (isDark ? "#F8FAFC" : "#111827"),
      muted: colors.muted || (isDark ? "rgba(248,250,252,0.75)" : "#4B5563"),
      accent: colors.accent || colors.cta || "#3182CE",
      cta: colors.cta || colors.accent || "#3182CE",
      ctaFg: colors.ctaFg || "#FFFFFF",
      card: colors.card || (isDark ? withAlpha("#FFFFFF", 0.06) : "#FFFFFF"),
      isDark,
    };
  }

  if (design) {
    const isDark = design.heroTone === "dark";
    return {
      bg: design.pageBg || (isDark ? "#070D1A" : "#F7F4EF"),
      bgDeep: isDark
        ? design.ctaBand || design.surface || design.pageBg
        : design.surface || design.card || "#FFFFFF",
      fg: design.fg || (isDark ? "#F8FAFC" : "#111827"),
      muted: design.muted || (isDark ? "#94A3B8" : "#4B5563"),
      // خط ونقاط واضحة: accent الأساسي مش soft الباهت
      accent: design.accent || design.accent2,
      cta: design.accent,
      ctaFg: design.accentFg || "#FFFFFF",
      card: design.card || design.surface || (isDark ? design.pageBg : "#FFFFFF"),
      isDark,
    };
  }

  return {
    bg: "#0A1628",
    bgDeep: "#07101C",
    fg: "#F8FAFC",
    muted: "rgba(248,250,252,0.75)",
    accent: "#63B3ED",
    cta: "#3182CE",
    ctaFg: "#FFFFFF",
    card: withAlpha("#FFFFFF", 0.06),
    isDark: true,
  };
}

function buildBullets({ highlights = [], specialty, bioText, heroTagline }) {
  const fromHighlights = (highlights || [])
    .map((item) =>
      typeof item === "string"
        ? item.trim()
        : item?.title || item?.text || item?.label || "",
    )
    .filter(Boolean);

  if (fromHighlights.length) return fromHighlights.slice(0, 4);

  const tagline = String(heroTagline || "").trim();
  const bio = String(bioText || "").trim();
  if (bio) {
    const lines = bio
      .split(/\n|•|●|–|-/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);
    if (lines.length >= 2) return lines.slice(0, 4);
  }

  const fallback = [];
  if (specialty) fallback.push(`شرح منظم ومتابعة مستمرة في ${specialty}`);
  if (tagline && tagline !== specialty) fallback.push(tagline);
  fallback.push("تدريب عملي وامتحانات تقيس مستواك أولًا بأول");
  fallback.push("منصة واحدة لتعلّم ومتابعة أقوى");
  return fallback.slice(0, 4);
}

export default function MobileBleedHero({
  teacherName,
  specialty,
  heroTitle,
  heroTagline,
  bioText,
  highlights = [],
  imageUrl,
  signupHref,
  loginHref,
  hideSignup = false,
  sectionId = "home",
  design = null,
  colors = null,
}) {
  const palette = resolveBleedColors(design, colors);
  const brand = String(teacherName || "").trim() || "المدرّس";
  const badge =
    String(specialty || "").trim() ||
    String(heroTitle || "").trim() ||
    "منصة تعليمية متطورة";
  const subtitle =
    String(heroTagline || "").trim() ||
    (specialty ? `الأفضل مع ${brand}` : "شرح منظم ومتابعة مستمرة");
  const bullets = buildBullets({ highlights, specialty, bioText, heroTagline });
  const showSignup = Boolean(signupHref) && !hideSignup;

  const chipBorder = palette.isDark
    ? "rgba(255,255,255,0.22)"
    : withAlpha(palette.cta, 0.35);
  const chipBg = palette.isDark
    ? "rgba(255,255,255,0.06)"
    : withAlpha(palette.cta, 0.12);
  const boxBg = palette.isDark
    ? withAlpha(palette.bgDeep, 0.92)
    : palette.card || "#FFFFFF";
  const boxBorder = palette.isDark
    ? "rgba(148,163,184,0.28)"
    : withAlpha(palette.fg, 0.14);
  const outlineBorder = palette.isDark
    ? "rgba(255,255,255,0.4)"
    : withAlpha(palette.fg, 0.28);
  const outlineBg = palette.isDark
    ? "rgba(255,255,255,0.08)"
    : "#FFFFFF";

  return (
    <section
      id={sectionId}
      className="relative isolate overflow-hidden pt-[4.75rem]"
      dir="rtl"
      style={{ background: palette.bg }}
    >
      <div
        className="relative h-[min(48vh,400px)] w-full overflow-hidden"
        style={{ background: palette.isDark ? palette.bgDeep : withAlpha(palette.cta, 0.12) }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
            loading="eager"
            decoding="async"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center text-2xl font-black"
            style={{
              color: withAlpha(palette.fg, 0.85),
              background: `linear-gradient(160deg, ${withAlpha(palette.cta, 0.35)} 0%, ${palette.bg} 55%, ${palette.bgDeep} 100%)`,
            }}
          >
            {brand}
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%]"
          style={{
            background: `linear-gradient(to top, ${palette.bg} 0%, ${withAlpha(palette.bg, 0.94)} 30%, ${withAlpha(palette.bg, 0.5)} 62%, transparent 100%)`,
          }}
          aria-hidden
        />
      </div>

      {/* محتوى فاتح يفضل فاتح للنهاية — من غير انتقال لأسود */}
      <div
        className="relative -mt-1 px-5 pb-10 pt-2"
        style={{
          background: palette.isDark
            ? `linear-gradient(180deg, ${palette.bg} 0%, ${palette.bgDeep} 100%)`
            : palette.bg,
        }}
      >
        {badge ? (
          <div
            className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold"
            style={{
              border: `1px solid ${chipBorder}`,
              background: chipBg,
              color: palette.isDark ? palette.fg : palette.cta,
            }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                background: palette.accent,
                boxShadow: `0 0 8px ${withAlpha(palette.accent, 0.55)}`,
              }}
            />
            <span className="truncate">{badge}</span>
          </div>
        ) : null}

        <h1
          className="text-[2rem] font-black leading-[1.35] tracking-tight sm:text-[2.25rem]"
          style={{ color: palette.fg }}
        >
          {brand}
        </h1>

        <div
          className="mt-3 h-[3px] w-14 rounded-full"
          style={{ background: palette.accent }}
          aria-hidden
        />

        <p
          className="mt-4 text-[1.05rem] font-extrabold leading-8 sm:text-lg"
          style={{ color: palette.isDark ? palette.fg : palette.fg }}
        >
          {subtitle}
        </p>

        {bullets.length ? (
          <div
            className="mt-5 rounded-2xl px-4 py-3.5"
            style={{
              background: boxBg,
              border: `1.5px solid ${boxBorder}`,
              boxShadow: palette.isDark
                ? "none"
                : "0 10px 28px -16px rgba(17,24,39,0.18)",
            }}
          >
            <ul className="space-y-2.5">
              {bullets.map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-2.5 text-[13px] font-semibold leading-6"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: palette.accent }}
                  />
                  <span style={{ color: palette.fg }}>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className={`mt-6 grid gap-2.5 ${showSignup ? "grid-cols-2" : "grid-cols-1"}`}>
          {showSignup ? (
            <TenantAppLink
              href={signupHref}
              className="inline-flex items-center justify-center rounded-xl px-3 py-3.5 text-center text-sm font-extrabold shadow-lg transition hover:brightness-110"
              style={{
                background: palette.cta,
                color: palette.ctaFg,
                boxShadow: `0 14px 32px -12px ${withAlpha(palette.cta, 0.55)}`,
              }}
            >
              إنشاء حساب
            </TenantAppLink>
          ) : null}
          <TenantAppLink
            href={loginHref}
            className="inline-flex items-center justify-center rounded-xl px-3 py-3.5 text-center text-sm font-extrabold transition hover:brightness-95"
            style={
              showSignup
                ? {
                    border: `1.5px solid ${outlineBorder}`,
                    color: palette.fg,
                    background: outlineBg,
                    boxShadow: palette.isDark
                      ? "none"
                      : "0 6px 18px -10px rgba(17,24,39,0.2)",
                  }
                : {
                    background: palette.cta,
                    color: palette.ctaFg,
                    boxShadow: `0 14px 32px -12px ${withAlpha(palette.cta, 0.55)}`,
                  }
            }
          >
            تسجيل دخول
          </TenantAppLink>
        </div>
      </div>
    </section>
  );
}
