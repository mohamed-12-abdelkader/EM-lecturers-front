import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaChevronLeft } from "react-icons/fa";
import baseUrl from "../../../api/baseUrl";
import { readAuthToken } from "../../../utils/authStorage";
import { hpContainer, hpEyebrow, hpSectionTitle } from "../homeTheme";
import HomeProCourseCard, { HomeProCourseCardSkeleton } from "./HomeProCourseCard";

export default function HomeProMyCourses({ teacherName, limit = 4, refreshKey = 0 }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const authHeader = useMemo(() => {
    const token = readAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await baseUrl.get("/api/course/my-enrollments", {
          headers: authHeader,
        });
        const root = res?.data?.data ?? res?.data;
        const items = Array.isArray(root?.items) ? root.items : [];
        if (mounted) setCourses(items.slice(0, limit));
      } catch {
        if (mounted) setCourses([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [authHeader, limit, refreshKey]);

  return (
    <section className="pb-1 pt-1 sm:pb-2" dir="rtl" data-tour-id="home-my-courses">
      <div className={hpContainer}>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <span className={hpEyebrow}>محتواك</span>
            <h2 className={`mt-2 ${hpSectionTitle}`}>كورساتي</h2>
            <p className="mt-1 font-cairo text-sm text-slate-500 dark:text-slate-400">
              المحتوى الذي اشتركت به
            </p>
          </div>
          <Link
            to="/my-courses"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:no-underline dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            عرض الكل
            <FaChevronLeft className="text-[10px]" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: Math.min(limit, 3) }).map((_, i) => (
              <HomeProCourseCardSkeleton key={i} />
            ))}
          </div>
        ) : courses.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <HomeProCourseCard
                key={`${course.type || "course"}-${course.id}`}
                course={course}
                teacherName={teacherName}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white/70 py-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <div className="mx-auto flex aspect-square w-40 items-center justify-center overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 sm:w-48">
              <img
                src="/images/my-courses-empty-v2.jpg"
                alt="لا توجد كورسات مسجلة بعد"
                className="h-full w-full object-contain"
                loading="lazy"
                decoding="async"
              />
            </div>
            <h3 className="mt-3 font-cairo text-base font-extrabold text-slate-900 dark:text-white">
              لست مشتركاً بعد
            </h3>
            <p className="mt-1 max-w-sm font-cairo text-sm leading-7 text-slate-500 dark:text-slate-400">
              فعّل كورساً من الاختصارات أو تصفّح كورسات المنصة بالأسفل.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
