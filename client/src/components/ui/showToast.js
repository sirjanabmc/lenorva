const toastEventName = "learnova:toast"
const defaultDuration = 4500

export function showToast(message, options = {}) {
  if (typeof window !== "undefined" && typeof message === "string" && message.trim()) {
    const type = ["success", "error", "info"].includes(options.type)
      ? options.type
      : "success"
    const duration = Number.isFinite(options.duration)
      ? Math.max(1000, options.duration)
      : defaultDuration

    window.dispatchEvent(new CustomEvent(toastEventName, {
      detail: {
        message: message.trim(),
        title: options.title,
        type,
        duration,
      },
    }))
  }
}

export { toastEventName }
