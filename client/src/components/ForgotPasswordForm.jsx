import { useState } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react"
import { Link } from "react-router-dom"
import { requestPasswordReset } from "../lib/auth"

const inputClassName =
  "h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900/50"

export default function ForgotPasswordForm() {
  const [emailAddress, setEmailAddress] = useState("")
  const [message, setMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage("")
    setErrorMessage("")
    setIsSubmitting(true)
    try {
      const result = await requestPasswordReset(emailAddress.trim())
      setMessage(result.message)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to request a reset link.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (message) {
    return (
      <div role="status" aria-live="polite" className="rounded-2xl border border-violet-100 bg-violet-50/70 p-6 text-center dark:border-violet-900/50 dark:bg-violet-950/30">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-violet-700 shadow-sm dark:bg-gray-900 dark:text-violet-300">
          <CheckCircle2 size={28} aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">Check your inbox</h3>
        <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
          {message}
        </p>
        <p className="mt-3 break-all rounded-lg bg-white/80 px-3 py-2 text-sm font-medium text-gray-700 dark:bg-gray-900/70 dark:text-gray-200">
          {emailAddress}
        </p>
        <button
          type="button"
          onClick={() => setMessage("")}
          className="mt-5 text-sm font-semibold text-violet-700 underline-offset-4 hover:underline dark:text-violet-300"
        >
          Use a different email
        </button>
      </div>
    )
  }

  return (
    <div className="w-full">
      <div className="mb-5 flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50/70 px-4 py-3 dark:border-violet-900/50 dark:bg-violet-950/30">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-violet-700 shadow-sm dark:bg-gray-900 dark:text-violet-300">
          <ShieldCheck size={20} aria-hidden="true" />
        </span>
        <p className="text-xs leading-5 text-gray-600 dark:text-gray-300">
          We’ll send a secure, one-time link. Your password is never included in an email.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-email" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Account email address
          </label>
          <div className="relative">
            <Mail size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              id="reset-email"
              name="emailAddress"
              type="email"
              autoComplete="email"
              autoFocus
              required
              maxLength={254}
              value={emailAddress}
              onChange={(event) => setEmailAddress(event.target.value)}
              className={`${inputClassName} pl-11`}
              placeholder="you@example.com"
            />
          </div>
        </div>
        {errorMessage && (
          <p role="alert" aria-live="assertive" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            {errorMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-700/15 transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-violet-800"
        >
          {isSubmitting ? "Sending secure link..." : "Send reset link"}
          {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
        <Link to="/sign-in" className="inline-flex items-center gap-1.5 font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
