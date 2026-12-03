import { Sparkles } from "lucide-react"

export default function PageHeading({ eyebrow = "LEARNOVA · STUDENT SPACE", title, description, children }) {
  return (
    <div className="relative mb-8 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-violet-800 via-violet-700 to-indigo-900 px-5 py-7 text-white shadow-xl shadow-violet-950/10 ring-1 ring-white/15 sm:mb-10 sm:px-8 sm:py-9">
      <div aria-hidden="true" className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[32px] border-white/10 sm:-right-5 sm:-top-28 sm:h-72 sm:w-72" />
      <div aria-hidden="true" className="absolute -bottom-28 right-1/4 h-48 w-48 rounded-full bg-fuchsia-300/20 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-violet-100 sm:text-xs">
            <Sparkles size={14} aria-hidden="true" />
            {eyebrow}
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-violet-100 sm:text-base">{description}</p>
        </div>
        {children && <div className="relative">{children}</div>}
      </div>
    </div>
  )
}
