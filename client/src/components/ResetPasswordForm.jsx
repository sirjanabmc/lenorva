import { useState } from "react"
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { getAuthErrorMessage, resetPassword } from "../lib/auth"

const inputClassName =
  "h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900/50"

export default function ResetPasswordForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") || ""
  const [emailAddress, setEmailAddress] = useState(searchParams.get("email") || "")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage("")
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setErrorMessage("This reset link is invalid or incomplete. Request a new link to continue.")
      return
    }
    if (password !== confirmPassword) {
      setErrorMessage("Your passwords don’t match. Please check and try again.")
      return
    }

    setIsSubmitting(true)
    try {
      await resetPassword({ emailAddress: emailAddress.trim(), token, password })
      navigate("/sign-in", {
        replace: true,
        state: { message: "Password reset successfully. Sign in with your new password." },
      })
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, "Unable to reset your password. Please try again."))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return (
      <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6 text-center dark:border-amber-900/50 dark:bg-amber-950/20">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-amber-700 shadow-sm dark:bg-gray-900 dark:text-amber-300">
          <KeyRound size={26} aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">Reset link unavailable</h3>
        <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
          This link is incomplete or invalid. Request a fresh reset link to choose a new password.
        </p>
        <Link
          to="/forgot-password"
          className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-violet-700 px-5 text-sm font-semibold text-white transition hover:bg-violet-800"
        >
          Request a new link
        </Link>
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
          Choose a new password with at least 8 characters to secure your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-account-email" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Account email address
          </label>
          <input
            id="reset-account-email"
            name="emailAddress"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={emailAddress}
            onChange={(event) => setEmailAddress(event.target.value)}
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            New password
          </label>
          <div className="relative">
            <KeyRound size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              id="new-password"
              name="newPassword"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClassName} pl-11 pr-12`}
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              aria-label={showPasswords ? "Hide password" : "Show password"}
              onClick={() => setShowPasswords((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 transition hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:text-gray-200"
            >
              {showPasswords ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-new-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Confirm new password
          </label>
          <input
            id="confirm-new-password"
            name="confirmPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className={inputClassName}
            placeholder="Enter your password again"
          />
        </div>
        {errorMessage && (
          <p role="alert" aria-live="assertive" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            {errorMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-700/15 transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-violet-800"
        >
          {isSubmitting ? "Updating password..." : "Save new password"}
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
