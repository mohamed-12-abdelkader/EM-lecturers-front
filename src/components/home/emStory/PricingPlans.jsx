import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useInView } from "framer-motion";
import {
  FaArrowLeft,
  FaBolt,
  FaBuilding,
  FaChalkboardTeacher,
  FaChartLine,
  FaCheckCircle,
  FaCrown,
  FaSeedling,
  FaStar,
  FaTimesCircle,
  FaUser,
  FaUserGraduate,
} from "react-icons/fa";
import { EM, emFont, easeOutExpo } from "./theme";

const FEATURES = [
  { id: "support", label: "دعم فني" },
  { id: "courses", label: "إدارة الكورسات" },
  { id: "bank", label: "بنك أسئلة" },
  { id: "live", label: "لايف في الشهر" },
  { id: "aiExams", label: "إنشاء الامتحانات بالـ AI" },
  { id: "aiAcademic", label: "دعم علمي بالـ AI" },
  { id: "aiAnalytics", label: "محلل مستوى الطلاب بالـ AI" },
  { id: "aiSocial", label: "مساعد السوشيال ميديا بالـ AI" },
];

const PLANS = [
  {
    id: "bronze",
    name: "الانطلاقة",
    tagline: "ابدأ رحلتك بثقة",
    icon: FaSeedling,
    accent: EM.blue,
    liveSessions: 6,
    availableFeatures: ["support", "courses", "bank", "live"],
    individual: { price: "1,000", students: "100 طالب" },
    center: { price: "2,000", students: "150 طالب", teachers: "10 معلمين" },
  },
  {
    id: "silver",
    name: "التوسّع",
    tagline: "انمو بسرعة وبذكاء",
    icon: FaChartLine,
    accent: EM.orange,
    liveSessions: 10,
    availableFeatures: ["support", "courses", "bank", "live"],
    individual: { price: "2,000", students: "200 طالب" },
    center: { price: "4,000", students: "300 طالب", teachers: "15 معلم" },
  },
  {
    id: "gold",
    name: "الاحتراف",
    tagline: "الخيار الأقوى للمدرسين",
    icon: FaStar,
    accent: EM.blue,
    featured: true,
    liveSessions: 16,
    availableFeatures: ["support", "courses", "bank", "live", "aiExams", "aiAcademic"],
    individual: { price: "2,500", students: "300 طالب" },
    center: { price: "5,000", students: "500 طالب", teachers: "50 معلم" },
  },
  {
    id: "diamond",
    name: "التميّز",
    tagline: "للعلامات الرائدة",
    icon: FaCrown,
    accent: EM.orange,
    liveSessions: "unlimited",
    availableFeatures: [
      "support",
      "courses",
      "bank",
      "live",
      "aiExams",
      "aiAcademic",
      "aiAnalytics",
      "aiSocial",
    ],
    individual: { price: "3,000", students: "غير محدود" },
    center: {
      price: "6,000",
      students: "عدد غير محدود",
      teachers: "عدد غير محدود",
    },
  },
];

const PLAN_TYPES = [
  { id: "individual", label: "باقات أفراد", Icon: FaUser },
  { id: "center", label: "باقات السناتر", Icon: FaBuilding },
];

function liveLabel(plan) {
  if (plan.liveSessions === "unlimited") return "لايف غير محدود";
  if (plan.liveSessions) return `${plan.liveSessions} لايف في الشهر`;
  return "لايف في الشهر";
}

function PlanFeatures({ plan }) {
  return (
    <ul className="space-y-1">
      {FEATURES.map((feature) => {
        const available = plan.availableFeatures.includes(feature.id);
        const label = feature.id === "live" ? liveLabel(plan) : feature.label;
        return (
          <li
            key={feature.id}
            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[13px]"
            style={{
              color: available ? EM.text : EM.textSoft,
              opacity: available ? 1 : 0.65,
            }}
          >
            <span>{label}</span>
            {available ? (
              <FaCheckCircle className="shrink-0" style={{ color: plan.accent }} />
            ) : (
              <FaTimesCircle className="shrink-0 opacity-40" style={{ color: EM.textSoft }} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function PricingPlans() {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.12 });
  const [planType, setPlanType] = useState("individual");
  const isCenter = planType === "center";

  return (
    <section
      id="pricing"
      ref={ref}
      dir="rtl"
      className="relative overflow-x-clip py-12 sm:py-20 md:py-28 lg:py-32"
      style={{ ...emFont, background: EM.bg }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background: `radial-gradient(ellipse 55% 40% at 50% 0%, ${EM.blueSoft}, transparent 65%)`,
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          className="mx-auto mb-8 max-w-3xl text-center sm:mb-12"
          initial={{ opacity: 0, y: 18 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, ease: easeOutExpo }}
        >
          <p
            className="inline-flex items-center gap-2 text-[11px] font-extrabold tracking-widest sm:text-xs"
            style={{ color: EM.orange }}
          >
            <FaBolt />
            الباقات
          </p>
          <h2 className="mt-3 text-[clamp(1.4rem,4.5vw,2.7rem)] font-black leading-tight text-white">
            اختر باقة{" "}
            <span style={{ color: EM.blue }}>تناسب حجم شغلك</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm font-medium sm:mt-4 sm:text-base" style={{ color: EM.textMuted }}>
            باقات للأفراد وباقات للسناتر — نفس الأدوات، بأسعار تناسب مرحلتك. ترقية في أي وقت بدون فقدان بيانات.
          </p>
        </motion.div>

        <div className="mb-8 flex justify-center sm:mb-10">
          <div
            className="inline-flex rounded-2xl border p-1"
            style={{ borderColor: EM.line, background: EM.bgElevated }}
            role="tablist"
            aria-label="نوع الباقة"
          >
            {PLAN_TYPES.map(({ id, label, Icon }) => {
              const active = planType === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlanType(id)}
                  className="relative flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-colors sm:px-5 sm:text-sm"
                  style={{ color: active ? "#fff" : EM.textMuted }}
                >
                  {active ? (
                    <motion.span
                      layoutId="emPricingTypePill"
                      className="absolute inset-0 rounded-xl"
                      style={{
                        background: id === "center" ? EM.orange : EM.blue,
                      }}
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  ) : null}
                  <Icon className="relative z-[1] text-[12px]" />
                  <span className="relative z-[1]">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={planType}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4 xl:gap-5"
          >
            {PLANS.map((plan, idx) => {
              const Icon = plan.icon;
              const pricing = isCenter ? plan.center : plan.individual;
              const featured = Boolean(plan.featured);

              return (
                <motion.article
                  key={`${planType}-${plan.id}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={inView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.4, delay: idx * 0.06, ease: easeOutExpo }}
                  className={`relative flex flex-col overflow-hidden rounded-[22px] border ${
                    featured ? "z-10 xl:-mt-2 xl:mb-2" : ""
                  }`}
                  style={{
                    borderColor: featured ? `${plan.accent}66` : EM.line,
                    background: EM.bgElevated,
                    boxShadow: featured ? `0 24px 48px -28px ${plan.accent}88` : "none",
                  }}
                >
                  {featured ? (
                    <div
                      className="py-2 text-center text-[11px] font-bold text-white"
                      style={{
                        background: `linear-gradient(90deg, ${EM.blue}, ${EM.orange})`,
                      }}
                    >
                      الأكثر طلباً
                    </div>
                  ) : (
                    <div className="h-1" style={{ background: plan.accent }} />
                  )}

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="mb-4 flex items-start justify-between gap-2">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                        style={{
                          background: plan.accent,
                          boxShadow: `0 10px 22px -10px ${plan.accent}99`,
                        }}
                      >
                        <Icon className="text-lg" />
                      </div>
                      <span
                        className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                        style={{ background: EM.bgCard, color: EM.textMuted }}
                      >
                        {isCenter ? "سنتر" : "فرد"}
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-white sm:text-xl">{plan.name}</h3>
                    <p className="mt-1 text-sm" style={{ color: EM.textMuted }}>
                      {plan.tagline}
                    </p>

                    <div className="my-4 flex flex-wrap gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white"
                        style={{ background: EM.bgCard }}
                      >
                        <FaUserGraduate className="text-[10px]" style={{ color: plan.accent }} />
                        {pricing.students}
                      </span>
                      {isCenter ? (
                        <span
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white"
                          style={{ background: EM.bgCard }}
                        >
                          <FaChalkboardTeacher className="text-[10px]" style={{ color: plan.accent }} />
                          {pricing.teachers}
                        </span>
                      ) : null}
                    </div>

                    <div className="mb-5 border-t pt-5" style={{ borderColor: EM.line }}>
                      <div className="flex items-end gap-1">
                        <span className="text-3xl font-extrabold text-white sm:text-4xl">
                          {pricing.price}
                        </span>
                        <span className="mb-1 text-sm" style={{ color: EM.textMuted }}>
                          جنيه/شهر
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex-1 rounded-xl border p-3"
                      style={{ borderColor: EM.line, background: EM.bgCard }}
                    >
                      <p className="mb-2 text-[11px] font-bold" style={{ color: EM.textMuted }}>
                        يشمل اشتراكك
                      </p>
                      <PlanFeatures plan={plan} />
                    </div>

                    <Link to="/create-platform" className="mt-5 block">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white"
                        style={{
                          background: featured
                            ? `linear-gradient(90deg, ${EM.blue}, ${EM.orange})`
                            : plan.accent,
                          boxShadow: `0 12px 28px -12px ${plan.accent}88`,
                        }}
                      >
                        {featured ? "ابدأ بالاحتراف" : "اختر الباقة"}
                        <FaArrowLeft className="text-xs" />
                      </motion.button>
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        </AnimatePresence>

        <p className="mt-10 text-center text-sm font-semibold" style={{ color: EM.textSoft }}>
          ترقية في أي وقت · بدون فقدان بيانات · دعم فني مستمر
        </p>
      </div>
    </section>
  );
}
