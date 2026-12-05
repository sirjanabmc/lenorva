import { useEffect, useState } from "react"
import { ArrowLeft, ArrowRight, Award, Check, CheckCircle2, FileText, LoaderCircle, LockKeyhole, MessageSquareText, Play } from "lucide-react"
import { useSelector } from "react-redux"
import { Link, useOutletContext, useParams } from "react-router-dom"
import Navbar from "../components/Navbar"
import CourseReviewDialog from "../components/student/CourseReviewDialog"
import CourseCard from "../components/student/CourseCard"
import EmptyState from "../components/student/EmptyState"
import StudentAssessments from "../components/student/StudentAssessments"
import { completeLesson, enrollInCourse, getCourse, getCourseRecommendations, getStudentDashboard, getStudentReviews } from "../lib/student"
import { getMediaUrl } from "../lib/media"
import { getUserRoles } from "../lib/userRoles"

export default function StudentCourse({ publicPage = false }) {
  useOutletContext()
  const user = useSelector((state) => state.auth.user)
  const canUseStudentActions = getUserRoles(user).includes("student")
  const { courseId } = useParams()
  const hasSession = Boolean(localStorage.getItem("learnova_token"))
  const cataloguePath = publicPage ? "/courses" : "/student/courses"
  const [course, setCourse] = useState(null)
  const [enrollment, setEnrollment] = useState(null)
  const [courseReview, setCourseReview] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false)
  const [reviewError, setReviewError] = useState("")
  const [selectedLessonId, setSelectedLessonId] = useState(null)
  const [activeTab, setActiveTab] = useState("about")
  const [loading, setLoading] = useState(true)
  const [loadedCourseId, setLoadedCourseId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    Promise.allSettled([
      getCourse(courseId),
      hasSession ? getStudentDashboard() : Promise.resolve({ enrollments: [] }),
      hasSession && canUseStudentActions ? getStudentReviews() : Promise.resolve([]),
      getCourseRecommendations(courseId),
    ])
      .then(([courseResult, dashboardResult, reviewsResult, recommendationsResult]) => {
        if (!active) return

        if (courseResult.status === "rejected") {
          setCourse(null)
          setEnrollment(null)
          setSelectedLessonId(null)
          setError(courseResult.reason.message)
          return
        }

        setCourse(courseResult.value)
        setSelectedLessonId(courseResult.value.lessons[0]?.id || null)
        if (dashboardResult.status === "rejected") {
          setEnrollment(null)
          setError(`Could not load your enrollment status: ${dashboardResult.reason.message}`)
          return
        }

        const foundEnrollment = dashboardResult.value.enrollments.find(
          (item) => String(item.course.id) === String(courseResult.value.id)
        )
        setEnrollment(foundEnrollment || null)
        setRecommendations(recommendationsResult.status === "fulfilled" ? recommendationsResult.value : [])
        if (reviewsResult.status === "fulfilled") {
          setCourseReview(reviewsResult.value.find((review) => String(review.courseId) === String(courseResult.value.id)) || null)
          setReviewError("")
        } else {
          setCourseReview(null)
          setReviewError(`Could not load your review: ${reviewsResult.reason.message}`)
        }
        setError("")
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) {
          setLoadedCourseId(courseId)
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [canUseStudentActions, courseId, hasSession])

  async function handleEnroll() {
    setBusy(true)
    setError("")
    try {
      const newEnrollment = await enrollInCourse(course.id)
      setEnrollment(newEnrollment)
      setCourse(newEnrollment.course)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleCompleteLesson(lessonId) {
    setBusy(true)
    setError("")
    try {
      const updatedEnrollment = await completeLesson(enrollment.id, lessonId)
      setEnrollment(updatedEnrollment)
      setCourse(updatedEnrollment.course)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading || loadedCourseId !== courseId) {
    return (
      <div className="grid min-h-[55vh] place-items-center bg-gray-50 dark:bg-gray-950">
        <LoaderCircle className="h-8 w-8 animate-spin text-violet-700 dark:text-violet-300" aria-label="Loading course" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="min-h-full bg-gray-50 px-4 py-10 dark:bg-gray-950">
        <main className="mx-auto max-w-3xl">
          {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
          <EmptyState icon={LockKeyhole} title="Course is not available" description="This course may have been removed or is temporarily unavailable." actionLabel="Back to courses" />
        </main>
      </div>
    )
  }

  const completedLessons = new Set(enrollment?.completedLessons || [])
  const completedCount = enrollment?.completedLessonCount || 0
  const activeLesson = course.lessons.find((lesson) => lesson.id === selectedLessonId) || course.lessons[0]
  const activeIndex = course.lessons.findIndex((lesson) => lesson.id === activeLesson?.id)
  const activeIsComplete = Boolean(activeLesson && completedLessons.has(activeLesson.id))
  const activeCanAccess = Boolean(enrollment) || activeIndex === 0
  const nextLesson = course.lessons[activeIndex + 1]

  return (
    <div className="min-h-full bg-[#f7f7fb] dark:bg-gray-950">
      {publicPage && <Navbar />}
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <Link to={cataloguePath} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-gray-600 transition hover:bg-white hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-900 dark:hover:text-violet-200">
          <ArrowLeft size={17} /> Back to courses
        </Link>
        <header className="mb-6 border-b border-gray-300 pb-4 dark:border-gray-700">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {course.lessons.length} lessons · {course.category} · {course.level}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                {course.title}
              </h1>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">By {course.instructorName}</p>
            </div>
            <div className="min-w-40 text-right">
              <p className="font-semibold text-violet-700 dark:text-violet-300">
                {enrollment ? `${enrollment.progress}% complete` : "Free lesson preview"}
              </p>
              {enrollment && (
                <div
                  role="progressbar"
                  aria-label="Course progress"
                  aria-valuenow={enrollment.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
                >
                  <div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${enrollment.progress}%` }} />
                </div>
              )}
            </div>
          </div>
        </header>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

        {enrollment && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{completedCount} of {course.lessons.length} lessons completed</p>
              </div>
              {enrollment.completedAt && <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Award size={15} /> Certificate earned</span>}
            </div>
            {enrollment.certificateCode && <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Certificate ID: <span className="font-mono font-semibold">{enrollment.certificateCode}</span> · <Link to="/student/certificates" className="font-semibold text-violet-700 hover:underline dark:text-violet-300">View certificates</Link></p>}
          </div>
        )}

        {canUseStudentActions && enrollment && (
          <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 dark:border-violet-900 dark:bg-violet-950/30">
            <div className="flex items-start gap-3">
              <MessageSquareText size={18} className="mt-0.5 shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {courseReview ? "Thanks for sharing your feedback" : "Share your course feedback"}
                </h2>
                <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  {courseReview
                    ? `Your rating: ${courseReview.rating} out of 5. You can update your review anytime.`
                    : "Let the instructor know what you think about this course."}
                </p>
                {reviewError && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{reviewError}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsReviewDialogOpen(true)}
              className="min-h-10 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-violet-800"
            >
              {courseReview ? "Update review" : "Write a review"}
            </button>
            <Link
              to={`/student/messages${course.instructorId ? `?instructorId=${course.instructorId}` : ""}`}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-violet-300 px-4 py-2 text-sm font-bold text-violet-800 transition hover:bg-white dark:border-violet-800 dark:text-violet-200 dark:hover:bg-gray-900"
            >
              Message instructor
            </Link>
          </section>
        )}

        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.8fr)]">
          <div className="min-w-0">
            <div className="aspect-video overflow-hidden rounded-xl bg-black shadow-lg">
              {activeCanAccess && activeLesson?.videoUrl ? (
                <video
                  key={activeLesson.id}
                  className="h-full w-full"
                  controls
                  preload="metadata"
                  src={getMediaUrl(activeLesson.videoUrl)}
                  aria-label={`${activeLesson.title} video`}
                />
              ) : (
                <div className="grid h-full place-items-center px-6 text-center text-white">
                  {activeCanAccess ? (
                    <div>
                      <Play className="mx-auto h-12 w-12 fill-white" aria-hidden="true" />
                      <p className="mt-4 text-sm font-medium">No video is available for this lesson yet.</p>
                    </div>
                  ) : (
                    <div>
                      <LockKeyhole className="mx-auto h-10 w-10 text-white/80" aria-hidden="true" />
                      <p className="mt-3 font-semibold">This lesson is locked</p>
                      <p className="mt-1 text-sm text-white/70">Enroll to continue watching the course.</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2" role="tablist" aria-label="Course information">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "about"}
                  onClick={() => setActiveTab("about")}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === "about" ? "bg-white text-violet-700 shadow-sm dark:bg-gray-900 dark:text-violet-300" : "text-gray-600 hover:bg-white/70 dark:text-gray-300 dark:hover:bg-gray-900"}`}
                >
                  About
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "lesson"}
                  onClick={() => setActiveTab("lesson")}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === "lesson" ? "bg-white text-violet-700 shadow-sm dark:bg-gray-900 dark:text-violet-300" : "text-gray-600 hover:bg-white/70 dark:text-gray-300 dark:hover:bg-gray-900"}`}
                >
                  Lesson content
                </button>
              </div>
              {nextLesson && (
                <button
                  type="button"
                  onClick={() => { setSelectedLessonId(nextLesson.id); setActiveTab("lesson") }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-700 transition hover:bg-white dark:text-gray-200 dark:hover:bg-gray-900"
                >
                  Next lesson <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>

            <article role="tabpanel" className="mt-3 min-h-32 rounded-xl bg-white p-5 dark:bg-gray-900 sm:p-6">
              {activeTab === "about" ? (
                <>
                  <h2 className="font-bold text-gray-900 dark:text-gray-100">About this course</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7 text-gray-600 dark:text-gray-300">{course.description}</p>
                </>
              ) : activeCanAccess ? (
                <>
                  <div className="flex items-center gap-2">
                    <FileText size={17} className="text-violet-700 dark:text-violet-300" aria-hidden="true" />
                    <h2 className="font-bold text-gray-900 dark:text-gray-100">{activeLesson?.title || "Lesson content"}</h2>
                  </div>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{activeLesson?.description}</p>
                  {activeLesson?.content
                    ? <p className="mt-4 whitespace-pre-line border-t border-gray-100 pt-4 text-sm leading-7 text-gray-700 dark:border-gray-800 dark:text-gray-300">{activeLesson.content}</p>
                    : <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">No additional lesson content is available.</p>}
                </>
              ) : (
                <>
                  <h2 className="font-bold text-gray-900 dark:text-gray-100">Enroll to unlock this lesson</h2>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{activeLesson?.description}</p>
                </>
              )}
            </article>

            {canUseStudentActions && enrollment && activeLesson && !activeIsComplete && !enrollment.completedAt && activeCanAccess && (
              <button
                type="button"
                onClick={() => handleCompleteLesson(activeLesson.id)}
                disabled={busy}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 transition hover:bg-violet-50 disabled:opacity-60 dark:border-violet-800 dark:bg-gray-900 dark:text-violet-300 dark:hover:bg-violet-950/50"
              >
                {busy ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={16} aria-hidden="true" />}
                Mark lesson complete
              </button>
            )}

            {!enrollment && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
                <div>
                  <p className="font-semibold text-gray-900 dark:text-gray-100">
                    {course.priceNpr > 0
                      ? new Intl.NumberFormat("en-NP", { style: "currency", currency: "NPR", maximumFractionDigits: 0 }).format(course.priceNpr)
                      : "Free course"}
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Enroll to save progress and unlock every lesson.</p>
                </div>
                {user && !canUseStudentActions ? (
                  <p className="max-w-56 text-right text-xs leading-5 text-gray-500 dark:text-gray-400">
                    Instructor workspace is read-only here. Use a student account to enroll.
                  </p>
                ) : publicPage && !hasSession ? (
                  <Link to="/sign-in" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white hover:bg-violet-800">
                    Sign in to enroll <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : course.priceNpr > 0 ? (
                  <Link to={`/student/checkout/${course.id}`} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white hover:bg-violet-800">
                    Continue to checkout
                  </Link>
                ) : (
                  <button type="button" onClick={handleEnroll} disabled={busy} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-60">
                    {busy && <LoaderCircle size={15} className="animate-spin" />} Enroll in course
                  </button>
                )}
              </div>
            )}
          </div>

          <aside className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-4 dark:border-gray-800">
              <h2 className="font-bold text-gray-900 dark:text-gray-100">Course content</h2>
              <span className="text-xs text-gray-500 dark:text-gray-400">{course.lessons.length} lessons</span>
            </div>
            <ol className="max-h-[650px] overflow-y-auto">
              {course.lessons.map((lesson, index) => {
                const isComplete = completedLessons.has(lesson.id)
                const isSelected = lesson.id === activeLesson?.id
                const isLocked = !enrollment && index > 0
                return (
                  <li key={lesson.id} className="border-b border-gray-100 last:border-b-0 dark:border-gray-800">
                    <button
                      type="button"
                      onClick={() => { setSelectedLessonId(lesson.id); setActiveTab("about") }}
                      aria-current={isSelected ? "step" : undefined}
                      className={`flex w-full items-center gap-3 px-4 py-4 text-left transition ${isSelected ? "bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300" : "text-gray-800 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-800"}`}
                    >
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${isComplete ? "bg-emerald-500 text-white" : isSelected ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>
                        {isComplete ? <Check size={15} aria-hidden="true" /> : isLocked ? <LockKeyhole size={13} aria-hidden="true" /> : <Play size={13} fill="currentColor" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-5">{index + 1}. {lesson.title}</span>
                        {index === 0 && <span className="mt-1 block text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Free preview</span>}
                      </span>
                      {isComplete && <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Done</span>}
                    </button>
                  </li>
                )
              })}
            </ol>
          </aside>
        </section>

        {canUseStudentActions && enrollment && <StudentAssessments courseId={course.id} />}

        {recommendations.length > 0 && (
          <section className="mt-10" aria-labelledby="related-courses-heading">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700 dark:text-violet-300">Keep learning</p>
                <h2 id="related-courses-heading" className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">Related courses</h2>
              </div>
              <Link to={cataloguePath} className="text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300">View all courses</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {recommendations.map((recommendedCourse) => (
                <CourseCard
                  key={recommendedCourse.id}
                  course={recommendedCourse}
                  coursePath={publicPage ? `/courses/${recommendedCourse.id}` : `/student/courses/${recommendedCourse.id}`}
                  isEnrolled={false}
                />
              ))}
            </div>
          </section>
        )}
      </main>
      {isReviewDialogOpen && (
        <CourseReviewDialog
          course={course}
          review={courseReview}
          onClose={() => setIsReviewDialogOpen(false)}
          onSaved={(savedReview) => {
            setCourseReview(savedReview)
            setIsReviewDialogOpen(false)
          }}
        />
      )}
    </div>
  )
}
