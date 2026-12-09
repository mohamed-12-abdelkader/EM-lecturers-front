import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FaBookOpen,
  FaChevronDown,
  FaChevronLeft,
  FaClipboardList,
  FaFire,
  FaKey,
  FaTrophy,
} from "react-icons/fa";
import { MdSchedule } from "react-icons/md";
import { hpContainer, hpEyebrow, hpSectionTitle } from "../homeTheme";
import HomeProActivateCourse from "./HomeProActivateCourse";

const BLUE = "#2563EB";
const ORANGE = "#EA580C";

const ACTIONS = [
  {
    key: "activate",
    label: "تفعيل كورس",
    desc: "كود الاشتراك أو QR",
    icon: FaKey,
    featured: true,
  },
  {
    to: "/exam_grades",
    label: "امتحاناتي",
    desc: "النتائج والدرجات",
    icon: FaClipboardList,
    tone: "blue",
  },
  {
    to: "/lectures_taple",
    label: "الجدول",
    desc: "مواعيد المحاضرات",
    icon: MdSchedule,
    tone: "blue",
  },
  {
    to: "/student-daily-quizzes",
    label: "المسابقة",
    desc: "التحدي اليومي",
    icon: FaFire,
    tone: "orange",
  },
  {
    to: "/my-points",
    label: "نقاطي",
    desc: "رصيدك في الصف",
    icon: FaTrophy,
    tone: "orange",
  },
  {
    to: "/my-courses",
    label: "كورساتي",
    desc: "المحتوى المشترك",
    icon: FaBookOpen,
    tone: "blue",
  },
];

function ActionCard({ item, onActivateClick }) {
  const Icon = item.icon;
  const featured = item.featured;
  const orange = item.tone === "orange";
  const accent = featured || orange ? ORANGE : BLUE;

  const body = (
    <>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          featured
            ? "bg-white/20 text-white"
            : orange
              ? "bg-orange-50 text-[#EA580C] dark:bg-orange-950/40"
              : "bg-blue-50 text-[#2563EB] dark:bg-blue-950/40"
        }`}
      >
        <Icon className="text-sm" />
      </span>
      <div className="min-w-0 flex-1 text-right">
        <h3
          className={`font-cairo text-sm font-extrabold leading-snug ${
            featured ? "text-white" : "text-slate-900 dark:text-white"
          }`}
        >
          {item.label}
        </h3>
        <p
          className={`mt-0.5 truncate text-[11px] ${
            featured ? "text-orange-50/90" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {item.desc}
        </p>
      </div>
      <FaChevronLeft
        className={`shrink-0 text-[10px] transition group-hover:-translate-x-0.5 ${
          featured ? "text-white/80" : ""
        }`}
        style={featured ? undefined : { color: accent }}
      />
    </>
  );

  if (featured) {
    return (
      <button
        type="button"
        onClick={onActivateClick}
        className="group flex h-full min-h-[64px] w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-right transition hover:brightness-[0.98] sm:min-h-[72px]"
        style={{ background: `linear-gradient(135deg, ${ORANGE} 0%, #C2410C 100%)` }}
      >
        {body}
      </button>
    );
  }

  return (
    <Link
      to={item.to}
      className="group flex h-full min-h-[64px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 text-right shadow-[0_4px_16px_-12px_rgba(15,23,42,0.28)] transition hover:border-slate-300 hover:shadow-[0_8px_20px_-12px_rgba(15,23,42,0.3)] hover:no-underline dark:border-slate-700 dark:bg-slate-900 sm:min-h-[72px]"
    >
      {body}
    </Link>
  );
}

function ActionsGrid({ onCourseActivated, enrolledCourseIds }) {
  return (
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {ACTIONS.map((item) =>
        item.key === "activate" ? (
          <div key={item.key} className="min-w-0 w-full">
            <HomeProActivateCourse
              onActivated={onCourseActivated}
              enrolledCourseIds={enrolledCourseIds}
              renderTrigger={(open) => (
                <ActionCard item={item} onActivateClick={open} />
              )}
            />
          </div>
        ) : (
          <div key={item.to} className="min-w-0 w-full">
            <ActionCard item={item} />
          </div>
        ),
      )}
    </div>
  );
}

export default function HomeProQuickActions({ onCourseActivated, enrolledCourseIds = [] }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="w-full py-1 sm:py-2" dir="rtl" data-tour-id="home-quick-actions">
      <div className={`${hpContainer} w-full`}>
        {/* موبايل: Collapse */}
        <div className="sm:hidden">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 text-right shadow-[0_4px_16px_-12px_rgba(15,23,42,0.2)] dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="min-w-0">
              <span className={hpEyebrow}>اختصارات</span>
              <h2 className="mt-1.5 font-cairo text-base font-extrabold text-slate-900 dark:text-white">
                ابدأ من هنا
              </h2>
              <p className="mt-0.5 font-cairo text-xs text-slate-500 dark:text-slate-400">
                {open ? "اضغط للإغلاق" : "اضغط لعرض الاختصارات"}
              </p>
            </div>
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition dark:bg-slate-800 dark:text-slate-300 ${
                open ? "rotate-180" : ""
              }`}
            >
              <FaChevronDown className="text-sm" />
            </span>
          </button>

          <div
            className={`grid transition-[grid-template-rows] duration-300 ease-out ${
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            }`}
          >
            <div className="overflow-hidden">
              <div className="pt-2.5">
                <ActionsGrid
                  onCourseActivated={onCourseActivated}
                  enrolledCourseIds={enrolledCourseIds}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ديسكتوب/تابلت: ظاهر دائماً */}
        <div className="hidden sm:block">
          <div className="mb-3 flex w-full items-end justify-between gap-3">
            <div className="min-w-0">
              <span className={hpEyebrow}>اختصارات</span>
              <h2 className={`mt-2 ${hpSectionTitle}`}>ابدأ من هنا</h2>
              <p className="mt-1 font-cairo text-sm text-slate-500 dark:text-slate-400">
                وصول سريع لأهم أقسام المنصة
              </p>
            </div>
          </div>
          <ActionsGrid
            onCourseActivated={onCourseActivated}
            enrolledCourseIds={enrolledCourseIds}
          />
        </div>
      </div>
    </section>
  );
}
