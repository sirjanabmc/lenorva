import { useEffect, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  XCircle,
} from "lucide-react"
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom"
import { completeSandboxPayment, getCourse, getPaymentMethods, initiatePaymentCheckout, verifyPaymentCheckout } from "../lib/student"
import { getMediaUrl } from "../lib/media"

function formatPrice(priceNpr) {
  return new Intl.NumberFormat("en-NP", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 2,
  }).format(priceNpr)
}

export default function StudentCheckout() {
  useOutletContext()
  const { courseId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const callbackData = searchParams.get("data")
  const [course, setCourse] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [methods, setMethods] = useState({ esewa: false, khalti: false, stripe: false })
  const [simulated, setSimulated] = useState({ esewa: false, khalti: false, stripe: false })
  const [environments, setEnvironments] = useState({ esewa: null, khalti: null, stripe: null })
  const [provider, setProvider] = useState(null)
  const missingGatewaySetup = [
    { id: "esewa", name: "eSewa", detail: "Set ESEWA_MODE, ESEWA_PRODUCT_CODE, and ESEWA_SECRET_KEY." },
    { id: "khalti", name: "Khalti", detail: "Register a Khalti sandbox merchant and set KHALTI_MODE=uat and KHALTI_SECRET_KEY." },
    { id: "stripe", name: "Card", detail: "Set STRIPE_MODE=test, STRIPE_SECRET_KEY, and STRIPE_NPR_PER_USD." },
  ].filter((gateway) => !methods[gateway.id] && !simulated[gateway.id])

  useEffect(() => {
    let active = true
    if (callbackData) {
      const callbackParams = new URLSearchParams(searchParams)
      if (!callbackParams.has("provider")) callbackParams.set("provider", "esewa")
      callbackParams.set("courseId", courseId)
      navigate(`/student/checkout/result?${callbackParams.toString()}`, { replace: true })
      return () => {
        active = false
      }
    }

    Promise.all([getCourse(courseId), getPaymentMethods()])
      .then(([loadedCourse, paymentOptions]) => {
        if (!active) return
        setCourse(loadedCourse)
        setMethods(paymentOptions.methods)
        setSimulated(paymentOptions.simulated)
        setEnvironments(paymentOptions.environments || { esewa: null, khalti: null, stripe: null })
        const firstReadyMethod = ["esewa", "khalti", "stripe"].find((method) => paymentOptions.methods[method])
        setProvider(firstReadyMethod || null)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [callbackData, courseId, navigate, searchParams])

  async function handleCheckout() {
    if (!provider || !methods[provider]) return
    setBusy(true)
    setError("")
    try {
      const checkout = await initiatePaymentCheckout(provider, course.id)
      if (checkout.simulation) {
        navigate(`/student/checkout/test?reference=${encodeURIComponent(checkout.reference)}&provider=${provider}&courseId=${course.id}`)
        return
      }
      if (provider === "esewa") {
        const form = document.createElement("form")
        form.method = "POST"
        form.action = checkout.actionUrl
        Object.entries(checkout.fields).forEach(([name, value]) => {
          const input = document.createElement("input")
          input.type = "hidden"
          input.name = name
          input.value = String(value)
          form.appendChild(input)
        })
        document.body.appendChild(form)
        form.submit()
        return
      }
      window.location.assign(checkout.paymentUrl)
    } catch (requestError) {
      setError(requestError.message)
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <main
        role="status"
        aria-label="Loading checkout"
        className="grid min-h-[70vh] place-items-center bg-[#f7f7fb] px-4 dark:bg-gray-950"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white px-6 py-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <LoaderCircle aria-hidden="true" className="h-6 w-6 animate-spin text-violet-700 dark:text-violet-300" />
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Preparing secure checkout</p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Loading course and payment options</p>
          </div>
        </div>
      </main>
    )
  }

  if (!course) {
    return (
      <main className="grid min-h-full place-items-center bg-[#f7f7fb] px-4 py-12 dark:bg-gray-950">
        <section className="w-full max-w-lg rounded-3xl border border-gray-200/80 bg-white p-7 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-9">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300">
            <XCircle size={26} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-xl font-bold text-gray-900 dark:text-gray-100">Checkout unavailable</h1>
          <p role="alert" className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
            {error || "This course is unavailable right now."}
          </p>
          <Link
            to="/student/courses"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:ring-offset-gray-900"
          >
            Back to courses <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="relative min-h-full overflow-hidden bg-[#f7f7fb] px-4 py-6 dark:bg-gray-950 sm:px-7 sm:py-9">
      <div className="relative mx-auto max-w-6xl">
        <Link
          to={`/student/courses/${course.id}`}
          className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-gray-600 transition hover:bg-white hover:text-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-gray-300 dark:hover:bg-gray-900"
        >
          <ArrowLeft size={17} aria-hidden="true" /> Back to course
        </Link>
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-700 dark:text-violet-300">Secure checkout</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-950 dark:text-white sm:text-3xl">Complete your enrollment</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Choose where to pay. We’ll securely redirect you to that provider and confirm payment before enrollment.</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
          <div className="space-y-4">
            <section aria-labelledby="checkout-course-title" className="rounded-xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
              <p id="checkout-course-title" className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">You’re enrolling in</p>
              <div className="mt-4 flex items-center gap-4">
                <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800">
                  {course.thumbnailUrl
                    ? <img src={getMediaUrl(course.thumbnailUrl)} alt="" className="h-full w-full object-cover" />
                    : <div className="grid h-full place-items-center text-violet-700 dark:text-violet-300"><BookOpen size={28} aria-hidden="true" /></div>}
                </div>
                <div className="min-w-0">
                  <h2 className="font-semibold leading-snug text-gray-900 dark:text-gray-100">{course.title}</h2>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">By {course.instructorName}</p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-800 ring-1 ring-violet-200/70 dark:from-violet-950 dark:to-indigo-950 dark:text-violet-200 dark:ring-violet-900"><CreditCard size={21} aria-hidden="true" /></span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-violet-700 dark:text-violet-300">Payment method</p>
                  <h2 className="mt-0.5 text-lg font-bold text-gray-900 dark:text-gray-100">Choose how to pay</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Choose a secure payment method</p>
                </div>
              </div>

              <fieldset>
                <legend className="sr-only">Choose a payment method</legend>
                <div className="space-y-3.5">
                  {[
                    { id: "esewa", name: "eSewa", description: "Pay securely with your eSewa account", color: "bg-[#60bb46]/10 text-[#26873a] dark:bg-emerald-950 dark:text-emerald-300" },
                    { id: "khalti", name: "Khalti", description: "Pay securely with Khalti wallet or banking", color: "bg-[#5c2d91]/10 text-[#5c2d91] dark:bg-purple-950 dark:text-purple-300" },
                    { id: "stripe", name: "Card", description: "Pay by card through Stripe Checkout", color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" },
                  ].map((method) => {
                    const configured = methods[method.id]
                    const selected = provider === method.id
                    const statusLabel = simulated[method.id]
                      ? "Demo only"
                      : configured && environments[method.id] === "production"
                        ? "Live gateway"
                        : configured
                          ? "Sandbox"
                          : "Setup required"
                    return (
                      <label
                        key={method.id}
                        className={`flex items-center gap-3.5 rounded-lg border p-4 transition duration-200 focus-within:ring-2 focus-within:ring-violet-500 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-900 ${configured ? "cursor-pointer" : "cursor-not-allowed opacity-60"} ${selected ? "border-violet-500 bg-gradient-to-r from-violet-50 to-indigo-50/70 shadow-sm shadow-violet-900/5 ring-1 ring-violet-200 dark:from-violet-950/50 dark:to-indigo-950/30 dark:ring-violet-900" : "border-gray-200 bg-white hover:border-violet-300 hover:bg-violet-50/30 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-violet-800 dark:hover:bg-gray-800"}`}
                      >
                        <input
                          type="radio"
                          name="payment-provider"
                          value={method.id}
                          checked={selected}
                          disabled={!configured}
                          onChange={() => setProvider(method.id)}
                          className="h-4 w-4 accent-violet-700"
                        />
                        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-sm font-extrabold shadow-sm ${method.color}`}>
                          {method.id === "stripe"
                            ? <CreditCard size={19} aria-hidden="true" />
                            : <span className="tracking-tight">{method.name}</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
                            {method.name}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${simulated[method.id] ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300" : configured && environments[method.id] === "production" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : configured ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>
                              {statusLabel}
                            </span>
                          </span>
                          <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">{method.description}</span>
                        </span>
                        <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${selected ? "border-violet-700 bg-violet-700 text-white dark:border-violet-400 dark:bg-violet-400 dark:text-gray-950" : "border-gray-300 text-transparent dark:border-gray-600"}`}>
                          <Check size={12} />
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              {provider === "stripe" && methods.stripe && !simulated.stripe && <p className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">You’ll enter card and billing details on Stripe’s secure page. The course is digital, so no shipping address is needed.</p>}
              {provider && simulated[provider] && <p className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">Demo only: this does not redirect to eSewa, Khalti, or Stripe and does not charge money.</p>}
              {missingGatewaySetup.length > 0 && (
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-bold">
                    {Object.values(methods).some(Boolean) ? "Other test gateways need setup" : "Payment gateways need merchant credentials"}
                  </p>
                  <p className="mt-1">Configured providers redirect to their hosted checkout. To enable the remaining options, add these values to <code>server/.env</code> and restart the backend:</p>
                  <ul className="mt-3 space-y-2 text-xs">
                    {missingGatewaySetup.map((gateway) => (
                      <li key={gateway.id}>
                        <span className="font-bold">{gateway.name}:</span> {gateway.detail}
                        {gateway.id === "esewa" && (
                          <> Get UAT details from <a href="https://developer.esewa.com.np/" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">eSewa developer docs</a>.</>
                        )}
                        {gateway.id === "khalti" && (
                          <> <a href="https://test-admin.khalti.com/#/join/merchant" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">Register a Khalti sandbox merchant</a>.</>
                        )}
                        {gateway.id === "stripe" && <> Use Stripe test-mode keys; billing address is collected on Stripe Checkout.</>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs">Never share or add payment secrets to the frontend.</p>
                </div>
              )}

              {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
              <button
                type="button"
                onClick={handleCheckout}
                disabled={busy || !provider || !methods[provider] || course.priceNpr <= 0}
                aria-busy={busy}
                className="mt-6 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 to-indigo-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-800/20 transition hover:-translate-y-0.5 hover:from-violet-800 hover:to-indigo-800 hover:shadow-xl hover:shadow-violet-900/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:translate-y-0 disabled:bg-gray-300 disabled:bg-none disabled:text-gray-600 disabled:shadow-none dark:disabled:bg-gray-700 dark:disabled:text-gray-400 dark:ring-offset-gray-900"
              >
                {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}
                {busy
                  ? "Connecting to payment provider..."
                  : provider
                    ? `Continue with ${provider === "stripe" ? "card" : provider === "khalti" ? "Khalti" : "eSewa"}`
                    : "Payment setup required"}
              </button>
              {course.priceNpr <= 0 ? (
                <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">
                  This course is free. <Link to={`/student/courses/${course.id}`} className="font-semibold text-violet-700 underline underline-offset-2 dark:text-violet-300">Return to the course to enroll.</Link>
                </p>
              ) : (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-gray-500 dark:text-gray-400">
                  <LockKeyhole size={13} aria-hidden="true" />
                  Enrollment activates only after payment verification.
                </p>
              )}
            </section>
          </div>

          <aside
            aria-labelledby="order-summary-title"
            className="flex min-h-[440px] items-center justify-center overflow-hidden rounded-xl border border-gray-200/80 bg-cover bg-center p-5 dark:border-gray-800 lg:sticky lg:top-6 sm:p-7"
            style={course.thumbnailUrl ? { backgroundImage: `linear-gradient(rgb(17 24 39 / 0.28), rgb(17 24 39 / 0.28)), url("${getMediaUrl(course.thumbnailUrl)}")` } : undefined}
          >
            <div className="w-full max-w-md space-y-4 rounded-xl bg-white/95 p-5 shadow-xl backdrop-blur-sm dark:bg-gray-900/95 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p id="order-summary-title" className="text-base font-bold text-gray-900 dark:text-gray-100">Billing summary</p>
                <LockKeyhole size={16} className="text-gray-500 dark:text-gray-400" aria-label="Secure checkout" />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-gray-100">{formatPrice(course.priceNpr)}</span>
              </div>
              <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
                <div className="flex items-end justify-between gap-3">
                  <span className="text-sm font-bold text-gray-900 dark:text-gray-100">Grand total</span>
                  <span className="text-2xl font-extrabold tracking-tight text-gray-950 dark:text-white">{formatPrice(course.priceNpr)}</span>
                </div>
                <p className="mt-1 text-right text-xs text-gray-500 dark:text-gray-400">No extra platform fee</p>
              </div>
              <div className="flex gap-2.5 rounded-lg bg-gray-50 p-3.5 text-xs leading-5 text-gray-600 dark:bg-gray-950 dark:text-gray-400">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true" />
                <p>You’ll finish payment on the selected provider’s page. Learnova verifies the transaction before unlocking this digital course.</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

export function StudentCheckoutResult() {
  useOutletContext()
  const [searchParams] = useSearchParams()
  const encodedData = searchParams.get("data")
  const provider = searchParams.get("provider") || (encodedData ? "esewa" : null)
  const pidx = searchParams.get("pidx")
  const sessionId = searchParams.get("session_id")
  const courseId = searchParams.get("courseId")
  const [state, setState] = useState({ status: "loading", message: "" })
  const hasCallback = Boolean(
    (provider === "esewa" && encodedData)
    || (provider === "khalti" && pidx)
    || (provider === "stripe" && sessionId)
  ) && ["esewa", "khalti", "stripe"].includes(provider)

  useEffect(() => {
    let active = true
    const payload = provider === "esewa" && encodedData
      ? { data: encodedData }
      : provider === "khalti" && pidx
        ? { pidx }
        : provider === "stripe" && sessionId
          ? { sessionId }
          : null
    if (!payload || !["esewa", "khalti", "stripe"].includes(provider)) {
      return () => {
        active = false
      }
    }

    verifyPaymentCheckout(provider, payload)
      .then((result) => {
        if (active) {
          setState({
            status: "success",
            courseId: result.courseId,
            message: "Payment confirmed. You are now enrolled in the course.",
          })
        }
      })
      .catch((requestError) => {
        if (active) setState({ status: "failed", message: requestError.message })
      })
    return () => {
      active = false
    }
  }, [provider, encodedData, pidx, sessionId])

  const visibleState = !hasCallback && state.status === "loading"
    ? { status: "failed", message: "Payment was not completed. No charge has been confirmed." }
    : state

  return (
    <main className="grid min-h-full place-items-center bg-[#f7f7fb] px-4 py-10 dark:bg-gray-950 sm:px-7">
      <section className="w-full max-w-2xl rounded-3xl border border-gray-200/80 bg-white p-6 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-9">
        {visibleState.status === "loading" ? (
          <>
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
              <LoaderCircle className="h-8 w-8 animate-spin" aria-label="Verifying payment" />
            </span>
            <h1 className="mt-5 text-2xl font-bold text-gray-900 dark:text-gray-100">Verifying your payment</h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Please wait while we confirm the transaction with the payment provider.</p>
          </>
        ) : (
          <>
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${visibleState.status === "success"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
              }`}>
              {visibleState.status === "success" ? <CheckCircle2 size={32} aria-hidden="true" /> : <XCircle size={32} aria-hidden="true" />}
            </span>
            <p className={`mt-5 text-xs font-bold uppercase tracking-[0.16em] ${visibleState.status === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
              }`}>
              {visibleState.status === "success" ? "Payment confirmed" : "Action needed"}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
              {visibleState.status === "success" ? "Payment successful" : "Payment not confirmed"}
            </h1>
            <p role={visibleState.status === "failed" ? "alert" : undefined} className="mt-2 text-sm text-gray-600 dark:text-gray-400">{visibleState.message}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {visibleState.status === "success" ? (
                <Link to={`/student/courses/${visibleState.courseId}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:ring-offset-gray-900">Start learning <ArrowRight size={16} aria-hidden="true" /></Link>
              ) : (
                <>
                  {courseId && <Link to={`/student/checkout/${courseId}`} className="inline-flex min-h-11 items-center rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:ring-offset-gray-900">Try checkout again</Link>}
                  <Link to="/student/courses" className="inline-flex min-h-11 items-center rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">Back to courses</Link>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  )
}

export function StudentSandboxCheckout() {
  useOutletContext()
  const [searchParams] = useSearchParams()
  const reference = searchParams.get("reference")
  const provider = searchParams.get("provider")
  const courseId = searchParams.get("courseId")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [enrolled, setEnrolled] = useState(false)

  async function handleConfirmTestPayment() {
    setBusy(true)
    setError("")
    try {
      await completeSandboxPayment(reference, provider)
      setEnrolled(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-full place-items-center bg-[#f7f7fb] px-4 py-10 dark:bg-gray-950">
      <section className="mx-auto w-full max-w-xl rounded-3xl border border-gray-200/80 bg-white p-6 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-9">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${enrolled
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
          }`}>
          {enrolled ? <CheckCircle2 size={25} aria-hidden="true" /> : <ShieldCheck size={25} aria-hidden="true" />}
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-indigo-700 dark:text-indigo-300">Local test mode</p>
        <h1 className="mt-2 text-2xl font-extrabold text-gray-950 dark:text-white">{enrolled ? "Test enrollment complete" : "Simulate a test payment"}</h1>
        <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-400">
          {enrolled
            ? "The test checkout completed and the course is now unlocked."
            : `This simulates the ${provider || "selected"} payment return for development. No payment provider is contacted and no money is charged.`}
        </p>
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-left text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          {enrolled ? (
            <Link to={`/student/courses/${courseId}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-800">Start learning</Link>
          ) : (
            <>
              <button
                type="button"
                onClick={handleConfirmTestPayment}
                disabled={busy || !reference || !courseId || !["esewa", "khalti", "stripe"].includes(provider)}
                aria-busy={busy}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:ring-offset-gray-900"
              >
                {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                {busy ? "Confirming test payment..." : "Confirm test payment"}
              </button>
              <Link to={courseId ? `/student/checkout/${courseId}` : "/student/courses"} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">Cancel</Link>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
