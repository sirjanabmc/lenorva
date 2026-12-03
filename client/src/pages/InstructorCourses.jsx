import { useEffect, useMemo, useState } from "react"
import { BookOpen, CheckCircle2, GraduationCap, LoaderCircle, Plus, Search, Users } from "lucide-react"
import { Link } from "react-router-dom"
import PageHeading from "../components/student/PageHeading"
import { getInstructorCourses, updateCoursePublication } from "../lib/instructor"
import { getMediaUrl } from "../lib/media"

export default function InstructorCourses() {
  const [courses, setCourses] = useState([])
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [loading, setLoading] = useState(true)
  const [busyCourseId, setBusyCourseId] = useState("")
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getInstructorCourses()
      .then((result) => {
        if (active) {
          setCourses(result)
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

  const filteredCourses = useMemo(() => courses.filter((course) => {
    const matchesText = `${course.title} ${course.description} ${course.category}`.toLowerCase().includes(search.trim().toLowerCase())
    const matchesStatus = filter === "all" || (filter === "published" ? course.published : !course.published)
    return matchesText && matchesStatus
  }), [courses, filter, search])

  const courseStats = [
    { label: "Courses managed", value: courses.length, icon: BookOpen, color: "violet" },
    { label: "Enrolled learners", value: courses.reduce((total, course) => total + (course.enrollmentCount ?? 0), 0), icon: Users, color: "blue" },
    { label: "Curriculum lessons", value: courses.reduce((total, course) => total + (course.lessonCount ?? 0), 0), icon: GraduationCap, color: "amber" },
    { label: "Published courses", value: courses.filter((course) => course.published).length, icon: CheckCircle2, color: "emerald" },
  ]

  async function togglePublication(course) {
    setBusyCourseId(course.id)
    setError("")
    try {
      const updatedCourse = await updateCoursePublication(course.id, !course.published)
      setCourses((current) => current.map((item) => item.id === course.id ? { ...item, ...updatedCourse } : item))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyCourseId("")
    }
  }

  function retry() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading eyebrow="INSTRUCTOR WORKSPACE" title="My courses" description="Create, update, and publish the learning experiences you share with students.">
          <Link to="/instructor/create-course" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-violet-800 shadow-sm transition hover:bg-violet-50"><Plus size={17} /> Create course</Link>
        </PageHeading>

        {!loading && (
          <section aria-label="Teaching overview" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {courseStats.map(({ label, value, icon: Icon, color }) => (
              <article key={label} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color === "violet" ? "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" : color === "blue" ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : color === "amber" ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"}`}>
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
                  <p className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">{value.toLocaleString()}</p>
                </div>
              </article>
            ))}
          </section>
        )}

        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <span className="sr-only">Search my courses</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your courses" className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900" />
            </label>
            <label className="sr-only" htmlFor="course-status">Filter course status</label>
            <select id="course-status" value={filter} onChange={(event) => setFilter(event.target.value)} className="h-11 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-medium text-gray-800 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 sm:min-w-44">
              <option value="all">All courses</option><option value="published">Published</option><option value="draft">Drafts</option>
            </select>
          </div>
        </section>

        {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"><span>{error}</span><button type="button" onClick={retry} className="font-semibold underline">Try again</button></div>}

        <div className="mb-4 flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
          <p>{loading ? "Loading your courses…" : `${filteredCourses.length} ${filteredCourses.length === 1 ? "course" : "courses"}`}</p>
          {!loading && courses.length > 0 && <p>{courses.filter((course) => course.published).length} published · {courses.filter((course) => !course.published).length} drafts</p>}
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />)}</div>
        ) : filteredCourses.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course) => (
              <article key={course.id} className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-800 text-white">
                  {course.thumbnailUrl ? <img src={getMediaUrl(course.thumbnailUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <BookOpen size={42} strokeWidth={1.5} />}
                  <span className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold ${course.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{course.published ? "Published" : "Draft"}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">{course.category} · {course.level}</p>
                  <h2 className="mt-1 line-clamp-1 text-lg font-bold text-gray-900 dark:text-gray-100">{course.title}</h2>
                  <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-gray-600 dark:text-gray-400">{course.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    <span className="inline-flex items-center gap-1.5"><Users size={14} /> {course.enrollmentCount} learners</span>
                    <span>{course.lessonCount} lessons</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <Link to={`/instructor/courses/${course.id}/assessments`} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-violet-200 px-2 text-center text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/50">Assessments</Link>
                    <Link to={`/instructor/courses/${course.id}/edit`} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-violet-200 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/50">Edit course</Link>
                    <button type="button" onClick={() => togglePublication(course)} disabled={busyCourseId === course.id} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-gray-100 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-60 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700">
                      {busyCourseId === course.id && <LoaderCircle size={14} className="animate-spin" />}
                      {course.published ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-gray-300 bg-white px-5 py-12 text-center dark:border-gray-700 dark:bg-gray-900">
            <BookOpen className="mx-auto h-10 w-10 text-violet-600 dark:text-violet-300" />
            <h2 className="mt-4 font-bold text-gray-900 dark:text-gray-100">{courses.length ? "No courses match your filters" : "You have not created a course yet"}</h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{courses.length ? "Try a different search or status filter." : "Create your first course and start building your classroom."}</p>
            {!courses.length && <Link to="/instructor/create-course" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-4 text-sm font-semibold text-white hover:bg-violet-800"><Plus size={16} /> Create course</Link>}
          </div>
        )}
      </main>
    </div>
  )
}
