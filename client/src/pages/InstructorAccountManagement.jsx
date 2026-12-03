import { useEffect, useState } from "react"
import { Navigate, useOutletContext } from "react-router-dom"
import { LoaderCircle, ShieldAlert, Trash2, Users } from "lucide-react"
import PageHeading from "../components/student/PageHeading"
import { deleteAdminInstructor, getAdminInstructors } from "../lib/commerce"
import { getUserRoles } from "../lib/userRoles"

export default function InstructorAccountManagement() {
  const { user } = useOutletContext()
  const isAdmin = getUserRoles(user).includes("admin")
  const [instructors, setInstructors] = useState([])
  const [loading, setLoading] = useState(isAdmin)
  const [busyInstructorId, setBusyInstructorId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!isAdmin) return undefined
    let active = true
    getAdminInstructors()
      .then((result) => {
        if (active) {
          setInstructors(result)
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
  }, [isAdmin, reloadKey])

  if (!isAdmin) return <Navigate to="/instructor/dashboard" replace />

  async function handleDelete(instructor) {
    const name = `${instructor.firstName} ${instructor.lastName}`.trim()
    const confirmed = window.confirm(
      `Permanently delete ${name || instructor.emailAddress} and all their courses, student enrollments/progress, reviews, payment records, and uploaded course media? This cannot be undone.`
    )
    if (!confirmed) return

    setBusyInstructorId(instructor.id)
    setError("")
    setNotice("")
    try {
      const result = await deleteAdminInstructor(instructor.id)
      setInstructors((current) => current.filter((item) => item.id !== instructor.id))
      setNotice(result.warning || `Deleted ${name || instructor.emailAddress} and related learning data.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyInstructorId("")
    }
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading
          eyebrow="ADMINISTRATOR WORKSPACE"
          title="Manage instructor accounts"
          description="Remove an instructor account and permanently clean up its learning records."
        />

        <div role="note" className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          <ShieldAlert className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
          <p>Deleting an instructor also deletes their owned courses, student enrollments and progress, reviews, course payments, and managed course/profile uploads. This is permanent. Shared course categories are kept.</p>
        </div>

        {error && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <button type="button" onClick={() => { setLoading(true); setReloadKey((value) => value + 1) }} className="font-semibold underline">Try again</button>
          </div>
        )}
        {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}

        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between border-b border-gray-100 p-5 dark:border-gray-800">
            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">Instructor accounts</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{loading ? "Loading accounts…" : `${instructors.length} ${instructors.length === 1 ? "account" : "accounts"}`}</p>
            </div>
            <Users className="text-violet-600 dark:text-violet-300" aria-hidden="true" />
          </div>

          {loading ? (
            <div role="status" className="flex justify-center p-10"><LoaderCircle className="animate-spin text-violet-700 dark:text-violet-300" /><span className="sr-only">Loading instructor accounts</span></div>
          ) : instructors.length ? (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {instructors.map((instructor) => (
                <li key={instructor.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900 dark:text-gray-100">{instructor.firstName} {instructor.lastName}</p>
                    <p className="mt-1 break-all text-sm text-gray-500 dark:text-gray-400">{instructor.emailAddress}</p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{instructor.courseCount} {instructor.courseCount === 1 ? "course" : "courses"} · {instructor.active ? "Active" : "Deactivated"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(instructor)}
                    disabled={Boolean(busyInstructorId)}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                  >
                    {busyInstructorId === instructor.id ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    {busyInstructorId === instructor.id ? "Deleting…" : "Delete account and data"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">No instructor accounts found.</p>
          )}
        </section>
      </main>
    </div>
  )
}
