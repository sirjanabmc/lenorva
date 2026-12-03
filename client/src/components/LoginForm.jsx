import { useState } from "react"
import { useDispatch } from "react-redux"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { getAuthErrorMessage } from "../lib/auth"
import { getUserRoles } from "../lib/userRoles"
import { login } from "../store/authSlice"
import { showToast } from "./ui/showToast"

const inputClassName =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900"

export default function LoginForm() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email || "")
  const [password, setPassword] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage("")
    setNeedsEmailVerification(false)

    if (!event.currentTarget.checkValidity()) {
      const invalidInput = event.currentTarget.querySelector(":invalid")
      showToast(invalidInput?.validationMessage || "Please check your email and password.", {
        type: "error",
        title: "Check your details",
      })
      invalidInput?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      const result = await dispatch(login({ emailAddress: email.trim(), password })).unwrap()
      if (result.requiresEmailVerification) {
        navigate(`/verify-email?login=1&email=${encodeURIComponent(result.emailAddress)}`, {
          replace: true,
          state: {
            email: result.emailAddress,
            loginPending: true,
            message: result.message,
          },
        })
        return
      }

      const user = result
      showToast(`Welcome back, ${user.emailAddress || email.trim()}!`, {
        title: "Login successful",
      })
      const roles = getUserRoles(user)
      const dashboardPath = roles.includes("instructor") || roles.includes("admin")
        ? "/instructor/dashboard"
        : "/student/dashboard"
      navigate(location.state?.from || dashboardPath, {
        replace: true,
      })
    } catch (error) {
      const message = getAuthErrorMessage(error, "Unable to log in.")
      setErrorMessage(message)
      setNeedsEmailVerification(/verify your email/i.test(message))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {location.state?.message && (
          <p role="status" className="text-sm text-green-700">
            {location.state.message}
          </p>
        )}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClassName}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClassName}
            placeholder="Enter your password"
          />
          <div className="mt-2 text-right">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200"
            >
              Forgot password?
            </Link>
          </div>
        </div>
        {errorMessage && (
          <div role="alert" className="space-y-1 text-sm text-red-600">
            <p>{errorMessage}</p>
            {needsEmailVerification && (
              <Link
                to="/verify-email"
                state={{ email: email.trim() }}
                className="inline-block font-semibold underline underline-offset-2"
              >
                Request a new verification link
              </Link>
            )}
          </div>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full rounded-xl bg-violet-700 text-sm font-semibold text-white shadow-md transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
        Don’t have an account?{" "}
        <Link to="/sign-up" className="font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200">
          Create account
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">
        <Link
          to="/verify-email"
          state={{ email: email.trim() }}
          className="font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200"
        >
          Need to verify or resend your email?
        </Link>
      </p>
    </div>
  )
}
