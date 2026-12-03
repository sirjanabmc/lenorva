import { useEffect, useMemo, useState } from "react"
import { Search, Users } from "lucide-react"
import PageHeading from "../components/student/PageHeading"
import { getInstructorStudents } from "../lib/instructor"

function formatDate(value) {
  if (!value) return "—"
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(new Date(value))
}

function initials(student) {
  return `${student.firstName?.[0] || ""}${student.lastName?.[0] || ""}`.toUpperCase() || "?"
}

export default function InstructorStudents() {
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getInstructorStudents()
      .then((result) => {
        if (active) {
          setStudents(result)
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

  const filteredStudents = useMemo(() => students.filter((student) => (
    `${student.firstName} ${student.lastName} ${student.emailAddress} ${student.courses.map((course) => course.title).join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )), [students, search])

  function retry() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading eyebrow="INSTRUCTOR WORKSPACE" title="My students" description="See who has enrolled in your courses and follow their learning progress." />

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <article className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Users size={21} /></span>
            <div><p className="text-xl font-bold text-gray-900 dark:text-gray-100">{loading ? "—" : students.length}</p><p className="text-xs text-gray-600 dark:text-gray-400">Unique students</p></div>
          </article>
          <article className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><Users size={21} /></span>
            <div><p className="text-xl font-bold text-gray-900 dark:text-gray-100">{loading ? "—" : students.reduce((total, student) => total + student.courses.length, 0)}</p><p className="text-xs text-gray-600 dark:text-gray-400">Course enrollments</p></div>
          </article>
        </div>

        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 dark:border-gray-800 sm:flex-row sm:items-center sm:px-5">
            <div><h2 className="font-bold text-gray-900 dark:text-gray-100">Enrolled learners</h2><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Students enrolled in at least one of your courses.</p></div>
            <label className="relative w-full sm:max-w-xs">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <span className="sr-only">Search students</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students or courses" className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500" />
            </label>
          </div>

          {error && <div role="alert" className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"><span>{error}</span><button type="button" onClick={retry} className="font-semibold underline">Try again</button></div>}

          {loading ? (
            <div className="space-y-3 p-5"><div className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" /><div className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" /><div className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" /></div>
          ) : filteredStudents.length ? (
            <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:bg-gray-950/50 dark:text-gray-400">
                    <tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Courses</th><th className="px-5 py-3">Progress</th><th className="px-5 py-3">Enrolled</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredStudents.map((student) => (
                      <tr key={student.id} className="align-top">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{initials(student)}</span>
                            <div className="min-w-0"><p className="font-semibold text-gray-900 dark:text-gray-100">{student.firstName} {student.lastName}</p><p className="mt-0.5 break-all text-xs text-gray-500 dark:text-gray-400">{student.emailAddress}</p></div>
                          </div>
                        </td>
                        <td className="max-w-72 px-5 py-4"><ul className="space-y-1">{student.courses.map((course) => <li key={course.id} className="truncate text-gray-700 dark:text-gray-300">{course.title}</li>)}</ul></td>
                        <td className="min-w-44 px-5 py-4"><ul className="space-y-3">{student.courses.map((course) => <li key={course.id}><div className="mb-1 flex justify-between text-[11px] text-gray-500 dark:text-gray-400"><span className="truncate pr-2">{course.title}</span><span>{course.progress}%</span></div><div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${course.progress}%` }} /></div></li>)}</ul></td>
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600 dark:text-gray-400">{formatDate(student.courses[0]?.enrolledAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-gray-100 sm:hidden dark:divide-gray-800">
                {filteredStudents.map((student) => (
                  <article key={student.id} className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{initials(student)}</span>
                      <div className="min-w-0"><h3 className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{student.firstName} {student.lastName}</h3><p className="truncate text-xs text-gray-500 dark:text-gray-400">{student.emailAddress}</p></div>
                    </div>
                    <ul className="mt-4 space-y-3">
                      {student.courses.map((course) => <li key={course.id}><div className="mb-1 flex justify-between gap-2 text-xs"><span className="truncate font-medium text-gray-700 dark:text-gray-300">{course.title}</span><span className="shrink-0 text-gray-500">{course.progress}%</span></div><div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${course.progress}%` }} /></div></li>)}
                    </ul>
                    <p className="mt-3 text-[11px] text-gray-500 dark:text-gray-400">First enrolled {formatDate(student.courses[0]?.enrolledAt)}</p>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className="px-5 py-14 text-center">
              <Users className="mx-auto h-10 w-10 text-violet-500" />
              <h3 className="mt-4 font-bold text-gray-900 dark:text-gray-100">{students.length ? "No students match your search" : "Your learner list is empty"}</h3>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{students.length ? "Try another name, email, or course." : "Students will appear here after they enroll in one of your published courses."}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
