import { useEffect, useRef, useState } from "react"
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react"
import { toastEventName } from "./showToast"
const toastStyles = {
  success: {
    icon: CheckCircle2,
    accent: "border-emerald-500",
    iconColor: "text-emerald-600",
    progress: "bg-emerald-500",
    title: "Success",
  },
  error: {
    icon: AlertCircle,
    accent: "border-red-500",
    iconColor: "text-red-600",
    progress: "bg-red-500",
    title: "Something went wrong",
  },
  info: {
    icon: Info,
    accent: "border-violet-500",
    iconColor: "text-violet-600",
    progress: "bg-violet-500",
    title: "Notice",
  },
}

export default function ToastViewport() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  function dismissToast(id) {
    const timer = timers.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }

  useEffect(() => {
    const activeTimers = timers.current

    function handleToast(event) {
      const { message, title, type, duration } = event.detail
      const id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`

      setToasts((current) => {
        const next = [...current, { id, message, title, type, duration }]
        const removed = next.length > 4 ? next.slice(0, next.length - 4) : []
        removed.forEach(({ id: removedId }) => {
          window.clearTimeout(activeTimers.get(removedId))
          activeTimers.delete(removedId)
        })
        return next.slice(-4)
      })
      activeTimers.set(id, window.setTimeout(() => dismissToast(id), duration))
    }

    window.addEventListener(toastEventName, handleToast)
    return () => {
      window.removeEventListener(toastEventName, handleToast)
      activeTimers.forEach((timer) => window.clearTimeout(timer))
      activeTimers.clear()
    }
  }, [])

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-3 px-3 pt-[max(1rem,env(safe-area-inset-top))] sm:inset-x-auto sm:right-5 sm:items-end sm:px-0"
      aria-live="polite"
      aria-relevant="additions"
      aria-atomic="false"
    >
      {toasts.map(({ id, message, title, type, duration }) => {
        const style = toastStyles[type] || toastStyles.info
        const Icon = style.icon

        return (
          <div
            key={id}
            role={type === "error" ? "alert" : "status"}
            className={`pointer-events-auto relative w-full max-w-[26rem] overflow-hidden rounded-2xl border border-l-4 border-gray-200 ${style.accent} bg-white/95 p-4 pr-3 shadow-[0_12px_40px_-12px_rgba(31,20,51,0.28)] backdrop-blur transition duration-300 animate-in fade-in slide-in-from-top-2 dark:border-gray-700 dark:bg-gray-900/95 dark:shadow-black/40 sm:w-[26rem]`}
          >
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-50 ${style.iconColor} dark:bg-gray-800`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{title || style.title}</p>
                <p className="mt-0.5 break-words text-sm leading-5 text-gray-600 dark:text-gray-300">{message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gray-100 dark:bg-gray-800" aria-hidden="true">
              <div
                className={`toast-progress h-full origin-left ${style.progress}`}
                style={{ animationDuration: `${duration}ms` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
