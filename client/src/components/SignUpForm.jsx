import { useState } from "react"
import { useDispatch } from "react-redux"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { getAuthErrorMessage } from "../lib/auth"
import { register } from "../store/authSlice"
import { showToast } from "./ui/showToast"

const inputClassName =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900"

export default function SignUpForm() {
  const dispatch = useDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState(location.state?.email || "")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage("")

    if (!event.currentTarget.checkValidity()) {
      const invalidInput = event.currentTarget.querySelector(":invalid")
      showToast(invalidInput?.validationMessage || "Please check your registration details.", {
        type: "error",
        title: "Check your details",
      })
      invalidInput?.focus()
      return
    }

    if (password !== confirmPassword) {
      const message = "Passwords do not match."
      setErrorMessage(message)
      return
    }

    setIsSubmitting(true)
    try {
      const result = await dispatch(register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        emailAddress: email.trim(),
        password,
      })).unwrap()
      showToast(result.message || "Account created. Verify your email before signing in.")
      navigate(`/verify-email?email=${encodeURIComponent(result.emailAddress || email.trim())}`, {
        replace: true,
        state: { message: result.message },
      })
    } catch (error) {
      const message = getAuthErrorMessage(error, "Unable to create the account.")
      setErrorMessage(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="signup-first-name" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            First name
          </label>
          <input
            id="signup-first-name"
            name="firstName"
            type="text"
            autoComplete="given-name"
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className={inputClassName}
            placeholder="Your first name"
          />
        </div>
        <div>
          <label htmlFor="signup-last-name" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Last name
          </label>
          <input
            id="signup-last-name"
            name="lastName"
            type="text"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className={inputClassName}
            placeholder="Your last name"
          />
        </div>
        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email address
          </label>
          <input
            id="signup-email"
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
          <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClassName}
            placeholder="At least 8 characters"
          />
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Confirm password
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type="password"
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
          <div role="alert" className="space-y-1 text-sm text-red-600">
            <p>{errorMessage}</p>
            {/already exists/i.test(errorMessage) && (
              <div className="flex flex-wrap gap-x-3">
                <Link
                  to="/sign-in"
                  state={{ email: email.trim() }}
                  className="inline-block font-semibold underline underline-offset-2"
                >
                  Sign in
                </Link>
                <Link
                  to="/verify-email"
                  state={{ email: email.trim() }}
                  className="inline-block font-semibold underline underline-offset-2"
                >
                  Resend verification email
                </Link>
              </div>
            )}
          </div>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full rounded-xl bg-violet-700 text-sm font-semibold text-white shadow-md transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
        Already have an account?{" "}
        <Link to="/sign-in" className="font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200">
          Sign in
        </Link>
      </p>
    </div>
  )
}
