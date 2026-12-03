import { useEffect, useState } from "react"
import { ArrowRight, BookCopy, BookOpen, Clock3, LibraryBig, Users } from "lucide-react"
import { Link, useOutletContext } from "react-router-dom"
import { getLibraryDashboard, getMyLibraryLoans } from "../lib/library"

const cardClass = "rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
const statStyles = {
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300",
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
  emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300",
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

export default function StudentDashboardHome() {
  const { user } = useOutletContext()
  const isAdmin = user?.role === "admin" || user?.role === "instructor"
  const [data, setData] = useState(null)
  const [error, setError] = useState("")
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    const load = isAdmin ? getLibraryDashboard() : getMyLibraryLoans()
    load.then((result) => {
      if (active) {
        setData(result)
        setError("")
      }
    }).catch((requestError) => {
      if (active) setError(requestError.message)
    })
    return () => { active = false }
  }, [isAdmin, reload])

  const loans = isAdmin ? data?.recentLoans || [] : data || []
  const activeLoans = isAdmin
    ? data?.summary?.activeLoans || 0
    : loans.filter((loan) => loan.status === "issued").length
  const overdueLoans = isAdmin
    ? data?.summary?.overdueLoans || 0
    : loans.filter((loan) => loan.status === "issued" && new Date(loan.dueAt) < new Date()).length
  const cards = isAdmin ? [
    { label: "Books in catalogue", value: data?.summary?.bookCount, icon: BookOpen, tone: "violet" },
    { label: "Book categories", value: data?.summary?.categoryCount, icon: LibraryBig, tone: "blue" },
    { label: "Library members", value: data?.summary?.memberCount, icon: Users, tone: "emerald" },
    { label: "Books currently issued", value: activeLoans, icon: BookCopy, tone: "amber" },
  ] : [
    { label: "Books borrowed", value: loans.length, icon: BookOpen, tone: "violet" },
    { label: "Currently borrowed", value: activeLoans, icon: BookCopy, tone: "blue" },
    { label: "Overdue books", value: overdueLoans, icon: Clock3, tone: "amber" },
  ]

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">
            My workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Good morning, {user?.firstName || (isAdmin ? "Librarian" : "Reader")}
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            {isAdmin ? "A clear view of your books, members, and circulation." : "Discover books and keep track of your borrowing."}
          </p>
        </div>
        <Link to={isAdmin ? "/instructor/catalog" : "/student/catalog"} className="hidden h-11 w-full max-w-xs items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-500 shadow-sm transition hover:border-violet-200 md:flex dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
          <BookOpen size={16} aria-hidden="true" />
          {isAdmin ? "Browse the catalogue" : "Search books"}
        </Link>
      </div>

      <section
        className="relative isolate mt-6 overflow-hidden rounded-[1.5rem] px-5 py-7 text-white shadow-[0_18px_45px_-28px_rgba(79,70,229,0.75)] sm:px-8 sm:py-8 lg:px-10"
        style={{ background: "linear-gradient(112deg, #6965df 0%, #8583e8 58%, #6967dc 100%)" }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full border-[44px] border-white/[0.035]" />
        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.10] px-3 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-white">
              <BookOpen size={14} aria-hidden="true" />
              {isAdmin ? "LIBRARY MANAGEMENT" : "YOUR LIBRARY"}
            </p>
            <h2 className="mt-4 max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-[2.35rem]">
              {isAdmin ? "Your library, all in one place." : "A new story is waiting for you."}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/80 sm:text-base">
              {isAdmin
                ? "Manage the catalogue, members, and circulation from your library workspace."
                : activeLoans
                  ? `You currently have ${activeLoans} book${activeLoans === 1 ? "" : "s"} on loan. Check your due dates and keep reading.`
                  : "Explore the catalogue, discover a favourite, and keep track of your borrowing."}
            </p>
            <Link
              to={isAdmin ? "/instructor/books" : "/student/catalog"}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#17151f] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-black"
            >
              {isAdmin ? "Manage books" : "Explore books"} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <div className="relative h-28 w-28 rounded-full border border-white/25 bg-white/10">
              <div className="absolute inset-3 flex items-center justify-center rounded-full bg-white text-3xl font-bold text-indigo-600 shadow-lg">
                {user?.firstName?.charAt(0)?.toUpperCase() || "L"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setReload((value) => value + 1)} className="font-bold underline">Try again</button>
        </div>
      )}

      <section
        aria-label="Library statistics, scroll horizontally to see all statistics"
        tabIndex={0}
        className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="flex min-h-28 min-w-[220px] flex-1 snap-start items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-violet-900">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${statStyles[tone]}`}><Icon size={21} /></span>
            <div className="min-w-0">
              <p className="text-3xl font-bold leading-none tracking-tight text-gray-900 dark:text-gray-100">{value ?? "—"}</p>
              <p className="mt-2 text-xs font-medium text-gray-600 dark:text-gray-400">{label}</p>
            </div>
          </article>
        ))}
      </section>

      <section className={`${cardClass} mt-8`}>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-black">{isAdmin ? "Recent circulation" : "Your borrowing history"}</h2>
            <p className="mt-1 text-sm text-gray-500">{isAdmin ? "Latest books issued to library members." : "See due dates and recently returned books."}</p>
          </div>
          <Link to={isAdmin ? "/instructor/loans" : "/student/loans"} className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">View all</Link>
        </div>
        {loans.length ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {loans.slice(0, 6).map((loan) => {
              const isOverdue = loan.status === "issued" && new Date(loan.dueAt) < new Date()
              return (
                <article key={loan.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"><BookOpen size={18} /></div>
                  <div className="min-w-[140px] flex-1">
                    <p className="font-bold">{loan.book?.title || "Book no longer available"}</p>
                    <p className="text-xs text-gray-500">{isAdmin ? `${loan.member?.firstName || ""} ${loan.member?.lastName || ""}` : `Due ${formatDate(loan.dueAt)}`}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${loan.status === "returned" ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" : isOverdue ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"}`}>
                    {loan.status === "returned" ? "Returned" : isOverdue ? "Overdue" : "Issued"}
                  </span>
                  {isAdmin && <span className="text-xs text-gray-500">Due {formatDate(loan.dueAt)}</span>}
                </article>
              )
            })}
          </div>
        ) : !error && <p className="py-10 text-center text-sm text-gray-500">No borrowing activity yet.</p>}
      </section>

      {isAdmin && (
        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["Manage books", "/instructor/books", "Add titles, update copies, and maintain the catalogue."],
            ["Manage categories", "/instructor/categories", "Keep related books organized by subject."],
            ["Manage members", "/instructor/members", "Create member accounts and manage access."],
          ].map(([title, to, description]) => (
            <Link key={to} to={to} className={`${cardClass} transition hover:-translate-y-0.5 hover:border-violet-300`}>
              <h3 className="font-black">{title}</h3><p className="mt-2 text-sm text-gray-500">{description}</p>
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
