import { useEffect, useState } from "react"
import { FolderPlus, LoaderCircle, Tags } from "lucide-react"
import PageHeading from "../components/student/PageHeading"
import { createInstructorCategory, getInstructorCategories } from "../lib/instructor"

export default function InstructorCategories() {
  const [categories, setCategories] = useState([])
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getInstructorCategories()
      .then((result) => {
        if (active) {
          setCategories(result)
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

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setNotice("")
    setSaving(true)
    try {
      const category = await createInstructorCategory(name)
      setCategories((current) => [...current, category].sort((first, second) => first.name.localeCompare(second.name)))
      setName("")
      setNotice(`${category.name} category added.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <PageHeading
          eyebrow="INSTRUCTOR WORKSPACE"
          title="Course categories"
          description="Create categories to organize your courses and help students find what they want to learn."
        />

        <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
          <label htmlFor="category-name" className="block text-sm font-semibold text-gray-800 dark:text-gray-200">New category</label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="category-name"
              required
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Web development"
              className="h-11 min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3.5 text-sm text-gray-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-violet-900"
            />
            <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60">
              {saving ? <LoaderCircle size={16} className="animate-spin" /> : <FolderPlus size={16} />}
              Add category
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Category names can be up to 60 characters. Categories already used by courses are kept available.</p>
        </form>

        {error && (
          <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <button type="button" onClick={() => { setLoading(true); setReloadKey((value) => value + 1) }} className="font-semibold underline">Try again</button>
          </div>
        )}
        {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}

        <section className="mt-7 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">Available categories</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{loading ? "Loading categories…" : `${categories.length} ${categories.length === 1 ? "category" : "categories"}`}</p>
            </div>
            <Tags aria-hidden="true" className="text-violet-600 dark:text-violet-300" />
          </div>
          {loading ? (
            <div role="status" className="mt-5 flex justify-center py-8"><LoaderCircle className="animate-spin text-violet-700 dark:text-violet-300" /><span className="sr-only">Loading categories</span></div>
          ) : categories.length ? (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-800 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200">
                  <Tags size={16} className="shrink-0 text-violet-600 dark:text-violet-300" />
                  {category.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700">No categories yet. Add one above to get started.</p>
          )}
        </section>
      </main>
    </div>
  )
}
