import { useEffect, useState } from "react"
import { Search } from "lucide-react"
import { useOutletContext } from "react-router-dom"
import Navbar from "../components/Navbar"
import CourseCard from "../components/student/CourseCard"
import EmptyState from "../components/student/EmptyState"
import PageHeading from "../components/student/PageHeading"
import { getCourseCategories, getCourses, getStudentDashboard } from "../lib/student"

export default function ExploreCourses({ publicMode = false }) {
  useOutletContext()
  const hasSession = Boolean(localStorage.getItem("learnova_token"))
  const [courses, setCourses] = useState([])
  const [categories, setCategories] = useState([])
  const [enrollmentIds, setEnrollmentIds] = useState(new Set())
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All")
  const [error, setError] = useState("")
  const [categoryError, setCategoryError] = useState("")
  const [enrollmentError, setEnrollmentError] = useState("")
  const [enrollmentLoading, setEnrollmentLoading] = useState(hasSession)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getCourseCategories()
      .then((result) => {
        if (active) {
          setCategories(result)
          setCategoryError("")
        }
      })
      .catch((requestError) => {
        if (active) setCategoryError(requestError.message)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (!hasSession) {
      return undefined
    }
    let active = true
    getStudentDashboard()
      .then((result) => {
        if (active) {
          setEnrollmentIds(new Set(result.enrollments.map((enrollment) => String(enrollment.course.id))))
          setEnrollmentError("")
        }
      })
      .catch((requestError) => {
        if (active) setEnrollmentError(requestError.message)
      })
      .finally(() => {
        if (active) setEnrollmentLoading(false)
      })
    return () => {
      active = false
    }
  }, [hasSession])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      getCourses({ search, category })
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
    }, search.trim() ? 250 : 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search, category, reloadKey])

  const availableCategories = new Map()
  for (const name of [
    ...categories.map((item) => item.name),
    ...courses.map((course) => course.category),
    ...(category === "All" ? [] : [category]),
  ]) {
    if (name) availableCategories.set(name.toLocaleLowerCase(), name)
  }
  const categoryOptions = ["All", ...[...availableCategories.values()].sort((first, second) => first.localeCompare(second))]

  function retryCourses() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  function updateSearch(value) {
    setLoading(true)
    setSearch(value)
  }

  function updateCategory(value) {
    setLoading(true)
    setCategory(value)
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      {publicMode && <Navbar />}
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading
          eyebrow={publicMode ? "LEARNOVA · COURSE CATALOGUE" : undefined}
          title="Explore courses"
          description="Discover practical courses, build new skills, and learn at a pace that works for you."
        />
        <section aria-label="Search and filter courses">
          <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <span className="sr-only">Search courses</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="Search by course, skill, or instructor"
                  className="h-12 w-full rounded-xl border border-gray-200 bg-gray-50 pl-11 pr-4 text-sm text-gray-900 outline-none transition focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:bg-gray-950 dark:focus:ring-violet-900"
                />
              </label>
              <label className="sr-only" htmlFor="course-category">Filter by category</label>
              <select id="course-category" value={category} onChange={(event) => updateCategory(event.target.value)} className="h-12 rounded-xl border border-gray-200 bg-gray-50 px-4 text-sm font-medium text-gray-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 sm:min-w-52">
                {categoryOptions.map((option) => <option key={option} value={option}>{option === "All" ? "All categories" : option}</option>)}
              </select>
            </div>
          </div>
        </section>
        <div className="mb-4 mt-6 flex items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm font-medium text-gray-600 dark:text-gray-400">{loading ? "Finding courses…" : `${courses.length} ${courses.length === 1 ? "course" : "courses"} available`}</p>
          {search && <button type="button" onClick={() => updateSearch("")} className="rounded-lg px-3 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-gray-900">Clear search</button>}
        </div>
        {enrollmentError && <p role="status" className="mb-4 text-sm text-amber-700 dark:text-amber-300">Could not load your enrollment status: {enrollmentError}</p>}
        {categoryError && <p role="status" className="mb-4 text-sm text-amber-700 dark:text-amber-300">Could not load all course categories: {categoryError}</p>}
        {error && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span><button type="button" onClick={retryCourses} className="font-semibold underline">Try again</button>
          </div>
        )}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-80 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />)}</div>
        ) : courses.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{courses.map((course) => <CourseCard key={course.id} course={course} coursePath={publicMode ? `/courses/${course.id}` : undefined} isEnrolled={!enrollmentLoading && enrollmentIds.has(String(course.id))} />)}</div>
        ) : (
          <EmptyState icon={Search} title="No courses found" description="Try a different search or category. New courses will appear here when published." />
        )}
      </main>
    </div>
  )
}
