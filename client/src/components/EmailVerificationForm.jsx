import { useEffect, useState } from "react"
import { useDispatch } from "react-redux"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { getUserRoles } from "../lib/userRoles"
import { confirmEmailLogin, resendEmailVerification, verifyEmailAddress } from "../lib/auth"
import { setUser } from "../store/authSlice"

const inputClassName =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900"

export default function EmailVerificationForm() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const token = searchParams.get("token") || ""
  const loginToken = searchParams.get("loginToken") || ""
  const queryEmail = searchParams.get("email") || ""
  const loginPending = searchParams.get("login") === "1" || location.state?.loginPending
  const missingEmail = Boolean((token || loginToken) && !queryEmail)
  const [email, setEmail] = useState(queryEmail || location.state?.email || "")
  const [status, setStatus] = useState(loginToken
    ? queryEmail ? "verifying-login" : "failed"
    : token ? queryEmail ? "verifying" : "failed" : "waiting")
  const [message, setMessage] = useState(location.state?.message || "")
  const [error, setError] = useState(missingEmail ? "The verification link is missing its email address." : "")
  const [busy, setBusy] = useState(Boolean((token || loginToken) && queryEmail))

  useEffect(() => {
    if (loginToken && queryEmail) {
      let active = true
      confirmEmailLogin({ emailAddress: queryEmail, token: loginToken })
        .then((user) => {
          if (!active) return
          dispatch(setUser(user))
          const roles = getUserRoles(user)
          navigate(
            roles.includes("instructor") || roles.includes("admin")
              ? "/instructor/dashboard"
              : "/student/dashboard",
            { replace: true }
          )
        })
        .catch((requestError) => {
          if (!active) return
          setStatus("failed")
          setError(requestError.message)
        })
        .finally(() => {
          if (active) setBusy(false)
        })
      return () => {
        active = false
      }
    }

    if (!token || !queryEmail) {
      return
    }

    let active = true
    verifyEmailAddress({ emailAddress: queryEmail, token })
      .then((result) => {
        if (!active) return
        setStatus("verified")
        setMessage(result.message)
      })
      .catch((requestError) => {
        if (!active) return
        setStatus("failed")
        setError(requestError.message)
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [dispatch, loginToken, navigate, queryEmail, token])

  async function resend(event) {
    event.preventDefault()
    setError("")
    setMessage("")
    setBusy(true)
    try {
      const result = await resendEmailVerification(email.trim())
      setMessage(result.message)
      setStatus("waiting")
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {status === "verified" ? (
        <>
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {message || "Email verified. You can now sign in."}
          </p>
          <Link
            to="/sign-in"
            state={{ email: email.trim() || queryEmail }}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-violet-700 text-sm font-semibold text-white hover:bg-violet-800"
          >
            Continue to sign in
          </Link>
        </>
      ) : (
        <>
          <p role="status" className="text-sm text-gray-600 dark:text-gray-300">
            {message || (status === "verifying-login"
              ? "Confirming your sign-in…"
              : status === "verifying"
                ? "Verifying your email address…"
                : loginPending
                  ? `A one-time sign-in link was sent to ${email || "your email"}. Open that link to finish signing in.`
                  : "Check your inbox for the verification link. If it did not arrive, request another one below.")}
          </p>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {status !== "verifying" && status !== "verifying-login" && !loginPending && (
            <form onSubmit={resend} className="space-y-3">
              <label htmlFor="verification-email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Email address
                <input
                  id="verification-email"
                  name="emailAddress"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`${inputClassName} mt-1.5`}
                  placeholder="you@example.com"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl bg-violet-700 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Sending…" : "Resend verification email"}
              </button>
            </form>
          )}
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            <Link
              to="/sign-in"
              state={{ email: email.trim() || queryEmail }}
              className="font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-300"
            >
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </div>
  )
}
