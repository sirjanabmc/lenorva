import { ArrowUpRight, BookOpen, CheckCircle2, Clock3 } from "lucide-react"
import { Link } from "react-router-dom"
import { getMediaUrl } from "../../lib/media"

export default function CourseCard({ course, enrollment, isEnrolled = false, coursePath }) {
  const lessonCount = course.lessonCount ?? course.lessons?.length ?? 0
  const progress = enrollment?.progress || 0

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-950/5 dark:border-gray-800 dark:bg-gray-900">
      <div className="relative flex h-40 items-center justify-center overflow-hidden bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 text-white sm:h-44">
        {course.thumbnailUrl ? (
          <img src={getMediaUrl(course.thumbnailUrl)} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <>
            <div aria-hidden="true" className="absolute -right-8 -top-12 h-40 w-40 rounded-full border-[20px] border-white/10" />
            <div aria-hidden="true" className="absolute -bottom-14 -left-8 h-36 w-36 rounded-full border-[18px] border-white/10" />
            <BookOpen aria-hidden="true" className="relative h-12 w-12 opacity-90" strokeWidth={1.5} />
          </>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-violet-800 shadow-sm">
          {course.level}
        </span>
        {enrollment?.completedAt && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white">
            <CheckCircle2 size={13} /> Completed
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-violet-700 dark:text-violet-300">{course.category}</p>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
            <Clock3 size={13} /> {lessonCount} lessons
          </span>
        </div>
        <h2 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-gray-900 dark:text-gray-100">{course.title}</h2>
        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-gray-600 dark:text-gray-400">{course.description}</p>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-gray-600 dark:text-gray-400">{course.instructorName}</p>
            <p className="mt-1 text-sm font-bold text-gray-900 dark:text-gray-100">
              {course.priceNpr > 0
                ? new Intl.NumberFormat("en-NP", { style: "currency", currency: "NPR", maximumFractionDigits: 0 }).format(course.priceNpr)
                : "Free"}
            </p>
          </div>
          <Link
            to={coursePath || `/student/courses/${course.id}`}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-violet-50 px-3 text-xs font-bold text-violet-800 transition hover:bg-violet-100 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-950"
          >
            {enrollment
              ? (enrollment.completedAt ? "Revisit course" : "Continue")
              : isEnrolled ? "Continue" : "View course"}
            <ArrowUpRight size={14} />
          </Link>
        </div>
        {enrollment && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-gray-600 dark:text-gray-300">
              <span>{enrollment.completedAt ? "Course complete" : "Your progress"}</span><span>{progress}%</span>
            </div>
            <div role="progressbar" aria-label={`${course.title} progress`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
