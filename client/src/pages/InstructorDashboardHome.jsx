import { useEffect, useState } from "react"
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, MessageSquareText, Plus, RefreshCw, Star, Users, Wallet } from "lucide-react"
import { Link } from "react-router-dom"
import PageHeading from "../components/student/PageHeading"
import TrendChart from "../components/instructor/TrendChart"
import { getInstructorCourses, getInstructorDashboard, getInstructorReviews } from "../lib/instructor"
import { getMediaUrl } from "../lib/media"

function getStudentInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "S"
}

function formatReviewDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date)
}

export default function InstructorDashboardHome() {
  const [summary, setSummary] = useState(null)
  const [courses, setCourses] = useState([])
  const [reviews, setReviews] = useState([])
  const [reviewSummary, setReviewSummary] = useState({ count: 0, averageRating: 0 })
  const [courseActivity, setCourseActivity] = useState([])
  const [activityDistribution, setActivityDistribution] = useState({ high: 0, moderate: 0, low: 0 })
  const [trend, setTrend] = useState([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [days, setDays] = useState(30)

  useEffect(() => {
    let active = true
    Promise.all([getInstructorDashboard(days), getInstructorCourses(), getInstructorReviews()])
      .then(([dashboard, instructorCourses, reviewData]) => {
        if (active) {
          setSummary(dashboard.summary)
          setTrend(dashboard.trend || [])
          setCourseActivity(dashboard.courseActivity || [])
          setActivityDistribution(dashboard.activityDistribution || { high: 0, moderate: 0, low: 0 })
          setCourses(instructorCourses)
          setReviews(reviewData.reviews || [])
          setReviewSummary(reviewData.summary || { count: 0, averageRating: 0 })
          setError("")
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retry, days])

  const revenueFormatter = new Intl.NumberFormat("en-NP", { style: "currency", currency: "NPR", maximumFractionDigits: 0 })

  const stats = [
    { label: "Total courses", value: summary?.totalCourses ?? 0, icon: BookOpen, color: "violet" },
    { label: "Published courses", value: summary?.publishedCourses ?? 0, icon: CheckCircle2, color: "emerald" },
    { label: "Total learners", value: summary?.enrolledStudents ?? 0, icon: Users, color: "blue" },
    { label: "Course completions", value: summary?.completedEnrollments ?? 0, icon: GraduationCap, color: "amber" },
    { label: "Total revenue", value: revenueFormatter.format(summary?.totalRevenueNpr ?? 0), icon: Wallet, color: "emerald" },
  ]
  const activityCourses = [...courseActivity]
    .sort((first, second) => second.enrollments - first.enrollments)
    .slice(0, 6)
  const maxCourseEnrollments = Math.max(...activityCourses.map((course) => course.enrollments), 1)
  const activityTotal = activityDistribution.high + activityDistribution.moderate + activityDistribution.low
  const highPercent = activityTotal ? Math.round((activityDistribution.high / activityTotal) * 100) : 0
  const moderatePercent = activityTotal ? Math.round((activityDistribution.moderate / activityTotal) * 100) : 0
  const lowPercent = Math.max(0, 100 - highPercent - moderatePercent)
  const highEnd = highPercent
  const moderateEnd = highPercent + moderatePercent
  const activityDonut = activityTotal
    ? `conic-gradient(#4f46e5 0 ${highEnd}%, #8b5cf6 ${highEnd}% ${moderateEnd}%, #d1d5db ${moderateEnd}% 100%)`
    : "#e5e7eb"

  function refreshDashboard() {
    setLoading(true)
    setRetry((value) => value + 1)
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading
          eyebrow="LEARNOVA · INSTRUCTOR ANALYTICS"
          title="Course Activity Analytics"
          description={`Track enrollment activity over the last ${days} days.`}
        >
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={refreshDashboard} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-violet-800 shadow-sm transition hover:bg-violet-50">
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <Link to="/instructor/create-course" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20">
              <Plus size={17} /> Create a course
            </Link>
          </div>
        </PageHeading>

        {error && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span><button type="button" onClick={refreshDashboard} className="font-semibold underline">Try again</button>
          </div>
        )}

        <section aria-label="Teaching overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <article key={label} className="flex min-w-0 items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${color === "violet" ? "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
                : color === "emerald" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : color === "blue" ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                }`}><Icon size={21} /></span>
              <div className="min-w-0"><p className="truncate text-xl font-bold text-gray-900 dark:text-gray-100">{loading ? "—" : value}</p><p className="mt-0.5 text-xs font-medium leading-4 text-gray-600 dark:text-gray-400">{label}</p></div>
            </article>
          ))}
        </section>

        <section className="mt-9" aria-labelledby="course-reviews-title">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Learner feedback</p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="course-reviews-title" className="text-xl font-bold text-gray-900 dark:text-gray-100">Ratings &amp; reviews</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Feedback from learners enrolled in your courses.</p>
              </div>
              {reviewSummary.count > 0 && (
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  Showing {reviews.length} most recent {reviews.length === 1 ? "review" : "reviews"}
                </span>
              )}
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(15rem,0.72fr)_minmax(0,2fr)]">
            <aside className="relative overflow-hidden rounded-2xl border border-violet-100 bg-white p-5 shadow-sm dark:border-violet-950 dark:bg-gray-900 sm:p-6">
              <div aria-hidden="true" className="absolute -right-7 -top-8 h-28 w-28 rounded-full bg-violet-50 dark:bg-violet-950/50" />
              <div className="relative">
                <div>
                  <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">Average course rating</p>
                  <div className="mt-4 flex items-end gap-2">
                    <span className="text-5xl font-bold tracking-tight text-gray-950 dark:text-white">{reviewSummary.count ? reviewSummary.averageRating.toFixed(1) : "—"}</span>
                    <span className="mb-1 text-sm text-gray-500 dark:text-gray-400">/ 5</span>
                  </div>
                  <div role="img" aria-label={reviewSummary.count ? `${reviewSummary.averageRating} out of 5 stars` : "No ratings yet"} className="mt-3 flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={18} className={star <= Math.round(reviewSummary.averageRating) ? "fill-amber-400 text-amber-500" : "text-gray-200 dark:text-gray-700"} aria-hidden="true" />
                    ))}
                  </div>
                </div>
                <div className="mt-6 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{reviewSummary.count} {reviewSummary.count === 1 ? "learner review" : "learner reviews"}</p>
                  <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">Based on feedback across all your courses.</p>
                </div>
              </div>
            </aside>

            {reviews.length ? (
              <div className="grid content-start gap-3 sm:grid-cols-2">
                {reviews.map((review) => (
                  <article key={review.id} className="min-w-0 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition hover:border-violet-200 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-violet-900 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                        {getStudentInitials(review.studentName || "Student")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{review.studentName || "Student"}</p>
                            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{formatReviewDate(review.updatedAt)}</p>
                          </div>
                          <span role="img" aria-label={`${review.rating} out of 5 stars`} className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                            <Star size={12} className="fill-current" aria-hidden="true" /> {review.rating}
                          </span>
                        </div>
                        <p className="mt-3 line-clamp-2 text-xs font-semibold text-violet-700 dark:text-violet-300">{review.courseTitle}</p>
                        <p className="mt-2 line-clamp-4 break-words text-sm leading-6 text-gray-700 dark:text-gray-300">{review.comment}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center dark:border-gray-700 dark:bg-gray-900">
                <MessageSquareText className="h-8 w-8 text-violet-500" aria-hidden="true" />
                <p className="mt-2 font-semibold text-gray-900 dark:text-gray-100">No course reviews yet</p>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Student ratings and feedback will show here when they submit a review.</p>
              </div>
            )}
          </div>
        </section>

        <section className="mt-8" aria-labelledby="course-activity-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Overview</p>
              <h2 id="course-activity-title" className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">Course activity</h2>
            </div>
            <label className="text-sm font-medium text-gray-600 dark:text-gray-300">
              Period
              <select value={days} onChange={(event) => { setLoading(true); setDays(Number(event.target.value)) }} className="ml-2 min-h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
                <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option>
              </select>
            </label>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
              <h3 className="font-bold text-gray-900 dark:text-gray-100">Course Activity Comparison</h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">New enrollments in the selected period</p>
              {activityCourses.length ? (
                <div className="mt-5 space-y-4">
                  {activityCourses.map((course) => (
                    <div key={course.courseId}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-medium text-gray-700 dark:text-gray-300">{course.title}</span>
                        <span className="shrink-0 font-bold text-gray-900 dark:text-gray-100">{course.enrollments}</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className="h-full rounded-full bg-indigo-600 transition-[width]" style={{ width: `${(course.enrollments / maxCourseEnrollments) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-8 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                  {loading ? "Loading course activity..." : "No courses to compare yet."}
                </p>
              )}
            </article>

            <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
              <h3 className="font-bold text-gray-900 dark:text-gray-100">Activity Distribution</h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Relative to your average enrollments in this period</p>
              <div className="mt-5 flex flex-col items-center justify-center gap-6 sm:flex-row">
                <div
                  role="img"
                  aria-label={`Activity distribution: ${highPercent}% high, ${moderatePercent}% moderate, ${lowPercent}% low`}
                  className="relative grid h-40 w-40 shrink-0 place-items-center rounded-full"
                  style={{ background: activityDonut }}
                >
                  <div className="grid h-20 w-20 place-items-center rounded-full bg-white text-center dark:bg-gray-900">
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">{activityTotal} courses</span>
                  </div>
                </div>
                <div className="w-full space-y-3">
                  {[
                    { label: "High activity", key: "high", percent: highPercent, color: "bg-indigo-600" },
                    { label: "Moderate activity", key: "moderate", percent: moderatePercent, color: "bg-violet-500" },
                    { label: "Low activity", key: "low", percent: lowPercent, color: "bg-gray-300 dark:bg-gray-600" },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
                      <span className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-400">
                        <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                        {item.label}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-gray-100">
                        {item.percent}% ({activityDistribution[item.key]})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="mt-8" aria-label="Course analytics">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Trends</p>
              <h2 className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">Enrollments & revenue</h2>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendChart data={trend} metric="enrollments" color="#7c3aed" title="New enrollments" days={days} />
            <TrendChart data={trend} metric="revenueNpr" color="#059669" title="Paid revenue" days={days} />
          </div>
          {!loading && summary && summary.paidTransactions === 0 && (
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Revenue includes verified paid transactions only. No paid transactions have been recorded yet.</p>
          )}
        </section>

        <section className="mt-9 sm:mt-11">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Your teaching workspace</p>
              <h2 className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">Recent courses</h2>
            </div>
            <Link to="/instructor/courses" className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-gray-900">
              All courses <ArrowRight size={15} />
            </Link>
          </div>
          {loading && !courses.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />)}</div>
          ) : courses.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {courses.slice(0, 3).map((course) => (
                <article key={course.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                  <div className="relative flex h-28 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-600 to-indigo-800 text-white">
                    {course.thumbnailUrl
                      ? <img src={getMediaUrl(course.thumbnailUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      : <BookOpen size={34} strokeWidth={1.5} />}
                    <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${course.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{course.published ? "Published" : "Draft"}</span>
                  </div>
                  <div className="mt-4 flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">{course.lessonCount} lessons</span>
                  </div>
                  <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">{course.category} · {course.level}</p>
                  <h3 className="mt-1 line-clamp-1 text-lg font-bold text-gray-900 dark:text-gray-100">{course.title}</h3>
                  <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-gray-600 dark:text-gray-400">{course.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    <span>{course.enrollmentCount} learners</span><span>{course.lessonCount} lessons</span>
                  </div>
                  <Link to={`/instructor/courses/${course.id}/edit`} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-violet-200 text-sm font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/50">Manage course <ArrowRight size={15} /></Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-10 text-center dark:border-gray-700 dark:bg-gray-900">
              <BookOpen className="mx-auto h-9 w-9 text-violet-600 dark:text-violet-300" />
              <h3 className="mt-3 font-bold text-gray-900 dark:text-gray-100">Your first course starts here</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Create a course and share your knowledge with learners.</p>
              <Link to="/instructor/create-course" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-4 text-sm font-semibold text-white hover:bg-violet-800"><Plus size={16} /> Create a course</Link>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
