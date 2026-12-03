import { ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"

export default function EmptyState({ icon: Icon, title, description, actionLabel, actionTo = "/student/courses" }) {
  return (
    <div className="rounded-3xl border border-dashed border-gray-300 bg-white px-5 py-12 text-center dark:border-gray-700 dark:bg-gray-900 sm:py-16">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
        <Icon aria-hidden="true" size={26} />
      </span>
      <h2 className="mt-5 text-lg font-bold text-gray-900 dark:text-gray-100">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-600 dark:text-gray-400">{description}</p>
      {actionLabel && (
        <Link to={actionTo} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800">
          {actionLabel}<ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}
