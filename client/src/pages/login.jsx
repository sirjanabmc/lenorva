
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useDispatch } from "react-redux"

import { useLoginUserMutation } from "../../features/api/authApi"
import { getAuthErrorMessage, saveAuthSession } from "../lib/auth"
import { setUser } from "../features/authSlice"
import { showToast } from "../components/ui/Toast"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import {
    ArrowRight,
    BookOpen,
    Eye,
    EyeOff,
    GraduationCap,
    LockKeyhole,
    Mail,
    ShieldCheck,
} from "lucide-react"

export default function Login() {
    const dispatch = useDispatch()
    const navigate = useNavigate()

    const [loginUser, { isLoading }] = useLoginUserMutation()

    const [loginInput, setLoginInput] = useState({
        email: "",
        password: "",
    })

    const [showPassword, setShowPassword] = useState(false)
    const [errorMessage, setErrorMessage] = useState("")

    const changeInputHandler = (e) => {
        const { name, value } = e.target

        setLoginInput((prev) => ({
            ...prev,
            [name]: value,
        }))

        setErrorMessage("")
    }

    const loginHandler = async (e) => {
        e.preventDefault()
        setErrorMessage("")

        try {
            const result = await loginUser({
                emailAddress: loginInput.email.trim().toLowerCase(),
                password: loginInput.password,
            }).unwrap()

            saveAuthSession(result)
            dispatch(setUser(result.user))

            showToast("Login successful!")

            navigate("/student/dashboard", {
                replace: true,
            })
        } catch (error) {
            setErrorMessage(
                getAuthErrorMessage(
                    error,
                    "Unable to sign in. Please try again."
                )
            )
        }
    }

    return (
        <div className="min-h-screen bg-[#f8f7fc] text-slate-900">

            {/* ================= NAVBAR ================= */}
            <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/90 backdrop-blur-xl">
                <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">

                    {/* Brand */}
                    <Link
                        to="/"
                        className="flex shrink-0 items-center"
                    >
                        <img
                            src="/logo.png"
                            alt="Learnova"
                            className="w-36 object-contain sm:w-44"
                        />
                    </Link>

                    {/* Navigation */}
                    <nav className="flex items-center gap-4 sm:gap-8">

                        <Link
                            to="/courses"
                            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-violet-700 sm:block"
                        >
                            Explore courses
                        </Link>

                        <Link
                            to="/sign-in"
                            className="text-sm font-semibold text-violet-700"
                        >
                            Sign in
                        </Link>

                        <Link
                            to="/sign-up"
                            className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-violet-800 hover:shadow-md sm:px-5"
                        >
                            Get started
                        </Link>

                    </nav>
                </div>
            </header>

            {/* ================= MAIN ================= */}
            <main className="relative flex min-h-[calc(100vh-76px)] items-center justify-center overflow-hidden px-4 py-8 sm:px-8 sm:py-12">

                {/* Background accents */}
                <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-violet-200/30 blur-3xl" />

                <div className="pointer-events-none absolute -bottom-40 -right-32 h-[480px] w-[480px] rounded-full bg-indigo-200/30 blur-3xl" />

                {/* Login card */}
                <div className="relative z-10 mx-auto grid w-full max-w-6xl overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_24px_80px_-30px_rgba(76,29,149,0.25)] lg:grid-cols-[0.95fr_1.05fr]">

                    {/* ================= LEFT PANEL ================= */}
                    <section className="relative hidden min-h-[650px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#6411d8] via-[#5815bd] to-[#38218f] p-10 text-white lg:flex xl:p-12">

                        {/* Decorative circles */}
                        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full border-[42px] border-white/[0.07]" />

                        <div className="pointer-events-none absolute -bottom-32 -left-32 h-80 w-80 rounded-full border-[42px] border-white/[0.07]" />

                        <div className="pointer-events-none absolute right-10 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-white/[0.04] blur-2xl" />

                        {/* Brand logo */}
                        <div className="relative z-10 flex h-36 items-center justify-center rounded-2xl bg-white px-8 shadow-xl shadow-black/10">
                            <img
                                src="/logo.png"
                                alt="Learnova"
                                className="max-h-24 w-full max-w-xs object-contain"
                            />
                        </div>

                        {/* Main content */}
                        <div className="relative z-10 py-10">

                            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-purple-100">
                                <GraduationCap size={16} />
                                Your learning journey starts here
                            </span>

                            <h1 className="max-w-md text-4xl font-bold leading-[1.2] tracking-tight xl:text-5xl">
                                Learn new skills.
                                <br />
                                <span className="text-purple-200">
                                    Build your future.
                                </span>
                            </h1>

                            <p className="mt-5 max-w-md text-base leading-7 text-purple-100/90">
                                Discover quality courses, learn from practical
                                lessons, and make progress at your own pace.
                            </p>

                            {/* Learning icon */}
                            <div className="mt-10 flex h-24 w-24 items-center justify-center rounded-3xl border border-white/20 bg-white/10 shadow-inner backdrop-blur-sm">
                                <BookOpen
                                    size={48}
                                    strokeWidth={1.4}
                                />
                            </div>

                        </div>

                        {/* Bottom text */}
                        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-6">
                            <div>
                                <p className="text-sm font-semibold">
                                    Learn. Practice. Grow.
                                </p>

                                <p className="mt-1 text-xs text-purple-200">
                                    Your future is worth learning for.
                                </p>
                            </div>

                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                                <ShieldCheck size={21} />
                            </div>
                        </div>

                    </section>

                    {/* ================= RIGHT PANEL ================= */}
                    <section className="flex min-h-[620px] flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-16">

                        {/* Mobile logo */}
                        <div className="mb-8 flex justify-center lg:hidden">
                            <img
                                src="/logo.png"
                                alt="Learnova"
                                className="w-48 object-contain"
                            />
                        </div>

                        {/* Heading */}
                        <div className="mb-8">

                            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.15em] text-violet-700">
                                Welcome back
                            </p>

                            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-[34px]">
                                Sign in to Learnova
                            </h2>

                            <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">
                                Enter your details to continue learning.
                            </p>

                        </div>

                        {/* Login form */}
                        <form
                            onSubmit={loginHandler}
                            className="space-y-5"
                        >

                            {/* Email */}
                            <div className="space-y-2.5">

                                <Label
                                    htmlFor="login-email"
                                    className="text-sm font-semibold text-slate-700"
                                >
                                    Email address
                                </Label>

                                <div className="relative">

                                    <Mail
                                        size={19}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <Input
                                        id="login-email"
                                        name="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={loginInput.email}
                                        onChange={changeInputHandler}
                                        autoComplete="email"
                                        required
                                        className="h-[52px] rounded-xl border-slate-200 bg-slate-50/70 pl-11 text-sm shadow-none transition-all placeholder:text-slate-400 focus-visible:border-violet-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-violet-500/10"
                                    />

                                </div>
                            </div>

                            {/* Password */}
                            <div className="space-y-2.5">

                                <Label
                                    htmlFor="login-password"
                                    className="text-sm font-semibold text-slate-700"
                                >
                                    Password
                                </Label>

                                <div className="relative">

                                    <LockKeyhole
                                        size={19}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <Input
                                        id="login-password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={loginInput.password}
                                        onChange={changeInputHandler}
                                        autoComplete="current-password"
                                        required
                                        className="h-[52px] rounded-xl border-slate-200 bg-slate-50/70 pl-11 pr-12 text-sm shadow-none transition-all placeholder:text-slate-400 focus-visible:border-violet-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-violet-500/10"
                                    />

                                    {/* Show / hide password */}
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-violet-700"
                                    >
                                        {showPassword ? (
                                            <EyeOff size={19} />
                                        ) : (
                                            <Eye size={19} />
                                        )}
                                    </button>

                                </div>
                            </div>

                            {/* Forgot password */}
                            <div className="flex justify-end pt-1">
                                <Link
                                    to="/forgot-password"
                                    className="text-sm font-semibold text-violet-700 transition-colors hover:text-violet-900"
                                >
                                    Forgot password?
                                </Link>
                            </div>

                            {/* Error message */}
                            {errorMessage && (
                                <div
                                    role="alert"
                                    className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm leading-5 text-red-600"
                                >
                                    {errorMessage}
                                </div>
                            )}

                            {/* Submit */}
                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="h-[52px] w-full rounded-xl bg-violet-700 text-sm font-semibold text-white shadow-md shadow-violet-200/60 transition-all hover:bg-violet-800 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isLoading ? (
                                    "Signing in..."
                                ) : (
                                    <>
                                        Sign in
                                        <ArrowRight
                                            size={18}
                                            className="ml-2"
                                        />
                                    </>
                                )}
                            </Button>

                        </form>

                        {/* Create account */}
                        <p className="mt-7 text-center text-sm text-slate-500">
                            Don’t have an account?

                            <Link
                                to="/sign-up"
                                className="ml-1.5 font-semibold text-violet-700 transition-colors hover:text-violet-900"
                            >
                                Create account
                            </Link>
                        </p>

                        {/* Secure login note */}
                        <div className="mt-8 flex items-center justify-center gap-2 border-t border-slate-100 pt-6 text-xs text-slate-400">
                            <ShieldCheck size={15} />
                            <span>Secure access to your learning account</span>
                        </div>

                    </section>
                </div>
            </main>

            {/* ================= FOOTER ================= */}
            <footer className="relative z-10 border-t border-slate-100 bg-white px-5 py-5">
                <p className="text-center text-xs text-slate-400">
                    © {new Date().getFullYear()} Learnova. Learn, practice, grow.
                </p>
            </footer>

        </div>
    )
}
