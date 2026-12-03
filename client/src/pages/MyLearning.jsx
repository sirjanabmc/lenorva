import { useEffect, useState } from "react"
import { ArrowRight, BookOpen, CheckCircle2, Clock3 } from "lucide-react"
import { Link, useOutletContext } from "react-router-dom"
import CourseCard from "../components/student/CourseCard"
import EmptyState from "../components/student/EmptyState"
import PageHeading from "../components/student/PageHeading"
import { getStudentDashboard } from "../lib/student"

export default function MyLearning() {
  const { user } = useOutletContext()
  const [enrollments, setEnrollments] = useState([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getStudentDashboard()
      .then((result) => {
        if (active) {
          setEnrollments(result.enrollments)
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
  }, [reloadKey])

  const inProgress = enrollments.filter((enrollment) => !enrollment.completedAt)
  const completed = enrollments.filter((enrollment) => enrollment.completedAt)

  function retryDashboard() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  return (
    <div className="min-h-full bg-[#f7f7fb] dark:bg-gray-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading
          title="My learning"
          description={`Your courses, progress, and achievements${user?.firstName ? `, ${user.firstName}` : ""}.`}
        >
          <Link
            to="/student/courses"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-violet-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Explore courses <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </PageHeading>

        <section aria-label="Learning overview" className="mb-9 grid gap-4 sm:grid-cols-2">
          <article className="flex min-h-28 items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-900">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                <Clock3 size={21} aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">In progress</p>
            </div>
            <p className="text-3xl font-bold leading-none tracking-tight text-gray-900 dark:text-gray-100">
              {inProgress.length}
            </p>
          </article>
          <article className="flex min-h-28 items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-emerald-900">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                <CheckCircle2 size={21} aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Completed</p>
            </div>
            <p className="text-3xl font-bold leading-none tracking-tight text-gray-900 dark:text-gray-100">
              {completed.length}
            </p>
          </article>
        </section>
        {error && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={retryDashboard}
              className="rounded-md px-2 py-1 font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              Try again
            </button>
          </div>
        )}
        {loading ? (
          <div role="status" aria-label="Loading your courses" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <div className="h-40 animate-pulse bg-gray-200 dark:bg-gray-800 sm:h-44" />
                <div className="space-y-4 p-5">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
                  <div className="h-4 w-full animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
                    <div className="h-9 w-full animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
                  </div>
                </div>
              </div>
            ))}
            <span className="sr-only">Loading your courses...</span>
          </div>
        ) : enrollments.length ? (
          <>
            {inProgress.length > 0 && (
              <section aria-labelledby="in-progress-heading">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700 dark:text-violet-300">Pick up where you left off</p>
                    <h2 id="in-progress-heading" className="mt-1.5 text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 sm:text-2xl">In progress</h2>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    {inProgress.length} {inProgress.length === 1 ? "course" : "courses"}
                  </span>
                </div>
                <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">{inProgress.map((enrollment) => <CourseCard key={enrollment.id} course={enrollment.course} enrollment={enrollment} />)}</div>
              </section>
            )}
            {completed.length > 0 && (
              <section aria-labelledby="completed-heading" className={inProgress.length ? "mt-10 sm:mt-12" : ""}>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">Look how far you have come</p>
                    <h2 id="completed-heading" className="mt-1.5 text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 sm:text-2xl">Completed courses</h2>
                  </div>
                  <Link
                    to="/student/certificates"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:bg-gray-900"
                  >
                    View certificates <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
                <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">{completed.map((enrollment) => <CourseCard key={enrollment.id} course={enrollment.course} enrollment={enrollment} />)}</div>
              </section>
            )}
          </>
        ) : (
          <EmptyState icon={BookOpen} title="Your learning journey starts here" description="Enroll in a course to find it here. Your progress will be saved as you complete each lesson." actionLabel="Explore courses" />
        )}
      </main>
    </div>
  )
}
