import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, PlayCircle } from "lucide-react"
import { Link } from "react-router-dom"
import Navbar from "../components/Navbar"

const highlights = [
  "Learn at your own pace",
  "Track your lesson progress",
  "Earn certificates when you finish",
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-gray-950 dark:bg-gray-950 dark:text-white">
      <Navbar />
      <main>
        <section className="relative isolate overflow-hidden bg-[#faf9fc] dark:bg-gray-950">
          <div aria-hidden="true" className="pointer-events-none absolute -right-36 -top-32 -z-10 h-[34rem] w-[34rem] rounded-full bg-violet-200/50 blur-3xl dark:bg-violet-900/20" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -left-36 -z-10 h-[30rem] w-[30rem] rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-950/30" />
          <div className="mx-auto grid min-h-[580px] max-w-7xl items-center gap-12 px-4 py-16 sm:px-7 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/80 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.12em] text-violet-800 shadow-sm dark:border-violet-800 dark:bg-gray-900/80 dark:text-violet-200">
                <GraduationCap size={15} aria-hidden="true" />
                Learnova · Learning platform
              </p>
              <h1 className="mt-6 text-4xl font-black leading-[1.08] tracking-tight text-gray-950 dark:text-white sm:text-5xl lg:text-6xl">
                Learn something new. Build what comes next.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-gray-600 dark:text-gray-300 sm:text-lg sm:leading-8">
                Explore practical courses, learn from expert instructors, and keep your progress and achievements together.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/courses" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white shadow-lg shadow-violet-900/15 transition hover:-translate-y-0.5 hover:bg-violet-800">
                  Explore courses <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link to="/sign-up" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 text-sm font-bold text-gray-800 transition hover:border-violet-200 hover:bg-violet-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-violet-800 dark:hover:bg-gray-800">
                  Create an account
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-violet-200/70 via-white to-indigo-200/70 blur-xl dark:from-violet-900/30 dark:via-gray-900 dark:to-indigo-900/30" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-white/80 bg-white p-5 shadow-2xl shadow-violet-950/10 dark:border-gray-800 dark:bg-gray-900 sm:p-7">
                <div className="flex items-center justify-between border-b border-gray-100 pb-5 dark:border-gray-800">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Your learning workspace</p>
                    <h2 className="mt-1 text-xl font-bold">Make progress every day.</h2>
                  </div>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-200"><BookOpen size={23} /></span>
                </div>
                <div className="mt-5 rounded-2xl bg-gradient-to-br from-violet-800 via-violet-700 to-indigo-800 p-5 text-white sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold">LEARN · PRACTICE · GROW</span>
                    <PlayCircle size={21} className="text-violet-100" />
                  </div>
                  <p className="mt-8 max-w-sm text-2xl font-bold leading-tight sm:text-3xl">Pick a course and start learning.</p>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-violet-100">Lessons, progress tracking, and course certificates in one place.</p>
                  <Link to="/courses" className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-violet-800 hover:bg-violet-50">Browse courses <ArrowRight size={15} /></Link>
                </div>
                <ul className="mt-5 grid gap-3 sm:grid-cols-3">
                  {highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2 rounded-xl border border-gray-100 p-3 text-xs font-semibold leading-5 text-gray-700 dark:border-gray-800 dark:text-gray-300">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-5 px-4 py-14 sm:grid-cols-3 sm:px-7 sm:py-16 lg:px-8">
          {[
            { icon: BookOpen, title: "Courses that fit your goals", description: "Find courses by topic and skill level, then learn at your own pace." },
            { icon: PlayCircle, title: "A clear learning path", description: "Follow lessons in order and pick up right where you left off." },
            { icon: GraduationCap, title: "Celebrate what you finish", description: "Track your achievements and access certificates for completed courses." },
          ].map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-200"><Icon size={20} aria-hidden="true" /></span>
              <h2 className="mt-4 text-base font-bold text-gray-900 dark:text-gray-100">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">{description}</p>
            </article>
          ))}
        </section>
      </main>
      <footer className="border-t border-gray-100 py-6 text-center text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">© 2026 Learnova. Learn, practice, grow.</footer>
    </div>
  )
}
