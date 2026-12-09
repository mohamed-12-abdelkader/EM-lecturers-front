import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaCopy, FaKey, FaTrophy } from "react-icons/fa";
import { motion, useReducedMotion } from "framer-motion";
import { useToast } from "@chakra-ui/react";
import { hpContainer } from "../homeTheme";
import HomeProActivateCourse from "./HomeProActivateCourse";
import { fetchStudentPointsSummary } from "../../../api/teacherPointsApi";
import useTeacherPlatformBrand from "../../../Hooks/teacher/useTeacherPlatformBrand";

const EASE = [0.22, 1, 0.36, 1];
const FALLBACK_BLUE = "#2563EB";
const FALLBACK_ORANGE = "#EA580C";

function greetingForHour() {
  const hour = new Date().getHours();
  if (hour < 12) return "صباح الخير";
  if (hour < 17) return "أهلاً بك";
  return "مساء الخير";
}

function HeroPointsCard({ accent = FALLBACK_ORANGE }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetchStudentPointsSummary()
      .then((data) => {
        if (mounted) setSummary(data);
      })
      .catch(() => {
        if (mounted) setSummary({ totalPoints: 0, rank: 0 });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const points = Number(summary?.totalPoints || 0);
  const rank = Number(summary?.rank || 0);
  const showRank = rank >= 1 && rank <= 10;

  return (
    <Link
      to="/my-points"
      data-tour-id="home-points"
      className="group relative w-full shrink-0 overflow-hidden rounded-xl border border-white/20 bg-white/12 p-3 text-right backdrop-blur-md transition hover:bg-white/18 hover:no-underline sm:w-[260px] sm:rounded-2xl sm:p-5"
    >
      <div className="relative z-[1]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-white/80 sm:text-[11px]">نقاطك</p>
            <p className="mt-0.5 hidden text-xs font-medium text-white/65 sm:block">رصيدك الحالي</p>
          </div>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white sm:h-9 sm:w-9 sm:rounded-xl"
            style={{ background: accent }}
          >
            <FaTrophy className="text-xs sm:text-sm" />
          </span>
        </div>

        {loading ? (
          <div className="mt-2 h-7 w-20 animate-pulse rounded-lg bg-white/20 sm:mt-3 sm:h-9 sm:w-24" />
        ) : (
          <p className="mt-1.5 font-cairo text-2xl font-extrabold tabular-nums tracking-tight text-white sm:mt-2 sm:text-4xl">
            {points.toLocaleString("ar-EG")}
          </p>
        )}

        <p className="mt-1 text-[10px] font-semibold leading-snug text-white/75 sm:mt-1.5 sm:text-[11px]">
          {showRank ? `ترتيبك بين المتفوقين: ${rank}` : "تابع تقدّمك يومياً"}
        </p>
      </div>
    </Link>
  );
}

export default function HomeProHero({
  studentName,
  studentId,
  enrolledCount = 0,
  availableToJoin = 0,
  onCourseActivated,
  enrolledCourseIds = [],
}) {
  const reduceMotion = useReducedMotion();
  const toast = useToast();
  const platformBrand = useTeacherPlatformBrand();

  const accent = platformBrand.accent || FALLBACK_BLUE;
  const accentSoft = platformBrand.accentSoft || FALLBACK_ORANGE;
  const heroGradient =
    platformBrand.heroGradient ||
    `linear-gradient(135deg, #1E40AF 0%, ${FALLBACK_BLUE} 48%, #1E3A8A 100%)`;

  const displayId = studentId != null && studentId !== "" ? String(studentId) : null;
  const firstName = (studentName || "عزيزي الطالب").split(" ")[0];
  const greeting = greetingForHour();
  const todayLabel = new Date().toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const copyStudentId = async () => {
    if (!displayId) return;
    try {
      await navigator.clipboard.writeText(displayId);
      toast({ title: "تم نسخ كود الطالب", status: "success", duration: 2000, isClosable: true });
    } catch {
      toast({ title: "تعذّر النسخ", status: "error", duration: 2000, isClosable: true });
    }
  };

  return (
    <section className="w-full pt-1 sm:pt-3" dir="rtl">
      <div className={hpContainer}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="relative overflow-hidden rounded-xl px-3 py-3.5 sm:rounded-3xl sm:px-7 sm:py-7"
          style={{ background: heroGradient }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 60% 70% at 100% 0%, rgba(255,255,255,0.14), transparent 55%), radial-gradient(ellipse 45% 50% at 0% 100%, rgba(0,0,0,0.12), transparent 50%)",
            }}
          />

          <div className="relative z-[1] flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="min-w-0 flex-1">
              <span className="mb-1.5 inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-white/90 backdrop-blur-sm sm:mb-2.5 sm:px-3 sm:py-1 sm:text-[11px]">
                {todayLabel}
              </span>
              <h1 className="font-cairo text-lg font-extrabold leading-snug tracking-tight text-white sm:text-3xl">
                {greeting}، {firstName}
              </h1>
              <p className="mt-1 hidden max-w-lg font-cairo text-sm font-medium leading-7 text-white/85 sm:mt-2 sm:block">
                {platformBrand.specialty
                  ? `منصة ${platformBrand.specialty} — كورساتك ونقاطك في مكان واحد`
                  : `تابع كورساتك ونقاطك في منصة ${platformBrand.brandName || "المدرس"}`}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:mt-5 sm:gap-2.5">
                <HomeProActivateCourse
                  onActivated={onCourseActivated}
                  enrolledCourseIds={enrolledCourseIds}
                  renderTrigger={(open) => (
                    <button
                      type="button"
                      onClick={open}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white transition hover:brightness-95 sm:gap-2 sm:rounded-xl sm:px-4 sm:py-2.5 sm:text-sm"
                      style={{
                        background:
                          platformBrand.layout === "ember" ? accent : FALLBACK_ORANGE,
                      }}
                    >
                      <FaKey className="text-xs sm:text-sm" />
                      تفعيل كورس
                    </button>
                  )}
                />

                {displayId ? (
                  <button
                    type="button"
                    onClick={copyStudentId}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20 sm:gap-2 sm:rounded-xl sm:px-3.5 sm:py-2.5 sm:text-sm"
                  >
                    <span className="opacity-80">كودك</span>
                    <span className="tabular-nums tracking-wide">{displayId}</span>
                    <FaCopy className="text-[10px] opacity-75 sm:text-xs" />
                  </button>
                ) : null}

                {(enrolledCount > 0 || availableToJoin > 0) && (
                  <span className="inline-flex items-center rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white/90 sm:rounded-xl sm:px-3 sm:py-2 sm:text-xs">
                    {enrolledCount.toLocaleString("ar-EG")} مشترك
                    {availableToJoin > 0
                      ? ` · ${availableToJoin.toLocaleString("ar-EG")} متاح`
                      : ""}
                  </span>
                )}
              </div>
            </div>

            <HeroPointsCard accent={accentSoft || FALLBACK_ORANGE} />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
