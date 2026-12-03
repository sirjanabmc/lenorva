
import { GraduationCap } from "lucide-react"
import LoginForm from "../components/LoginForm"
import SignUpForm from "../components/SignUpForm"
import ForgotPasswordForm from "../components/ForgotPasswordForm"
import ResetPasswordForm from "../components/ResetPasswordForm"
import EmailVerificationForm from "../components/EmailVerificationForm"
import Navbar from "../components/Navbar"

export default function AuthPage({ mode = "login" }) {

    const isLogin = mode === "login"
    const isSignup = mode === "signup"
    const isForgotPassword = mode === "forgot-password"
    const isResetPassword = mode === "reset-password"
    const isVerifyEmail = mode === "verify-email"

    return (
        <div className="flex min-h-screen flex-col bg-[#f7f5fc] dark:bg-gray-950">
            <Navbar />
            <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-3 dark:from-gray-950 dark:via-gray-950 dark:to-indigo-950/30 sm:p-6">
                <div aria-hidden="true" className="pointer-events-none absolute -left-28 top-16 -z-10 h-80 w-80 rounded-full bg-violet-200/50 blur-3xl dark:bg-violet-900/20" />
                <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 right-0 -z-10 h-96 w-96 rounded-full bg-indigo-200/50 blur-3xl dark:bg-indigo-900/20" />

                <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-2xl shadow-violet-950/10 ring-1 ring-violet-950/[0.04] dark:border-gray-800 dark:bg-gray-900 dark:shadow-black/30 md:grid-cols-2">

                    {/* Left Side */}
                    <div className="relative hidden flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-violet-700 via-violet-800 to-indigo-900 px-8 py-10 text-center text-white md:flex">

                        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full border-[25px] border-white/10" />

                        <div className="absolute -bottom-16 -left-16 h-48 w-48 rounded-full border-[25px] border-white/10" />

                        <div className="relative z-10">

                            <div className="mx-auto mb-5 rounded-2xl bg-white px-4 py-8 shadow-lg shadow-violet-950/10">
                                <img src="/learnova-logo.png" alt="Learnova" className="mx-auto w-52" />
                            </div>

                            <h1 className="text-4xl font-bold">
                                Welcome to Learnova
                            </h1>

                            <p className="mt-3 text-sm leading-6 text-purple-100">
                                Learn new skills, practice with quizzes, and grow with every course.
                            </p>

                            <div className="my-8 flex justify-center">
                                <div className="flex h-32 w-32 items-center justify-center rounded-full border border-white/20 bg-white/10">
                                    <GraduationCap size={68} strokeWidth={1.2} />
                                </div>
                            </div>

                            <h2 className="text-xl font-semibold">
                                Learn. Practice. Grow.
                            </h2>

                            <p className="mt-2 text-xs text-purple-200">
                                Your learning community.
                            </p>

                        </div>
                    </div>

                    {/* Right Side */}
                    <div className="flex flex-col justify-center px-5 py-8 dark:bg-gray-900 sm:px-10 sm:py-10">

                        {/* Mobile Logo */}
                        <div className="mb-5 md:hidden">
                            <img src="/learnova-logo.png" alt="Learnova" className="w-40" />
                        </div>

                        <div className="mb-5">
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {isLogin
                                    ? "Welcome Back!"
                                    : isSignup
                                        ? "Create Account"
                                        : isForgotPassword
                                            ? "Forgot password?"
                                            : isResetPassword
                                                ? "Choose a new password"
                                                : "Verify your email"}
                            </h2>

                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                {isLogin
                                    ? "Sign in to continue learning."
                                    : isSignup
                                        ? "Create an account to explore courses and assessments."
                                        : isForgotPassword
                                            ? "Enter your account email and we’ll send a reset link."
                                            : isResetPassword
                                                ? "Choose a new password for your account."
                                                : "Verify your email address before signing in."}
                            </p>
                        </div>

                        {isLogin && <LoginForm />}
                        {isSignup && <SignUpForm />}
                        {isForgotPassword && <ForgotPasswordForm />}
                        {isResetPassword && <ResetPasswordForm />}
                        {isVerifyEmail && <EmailVerificationForm />}

                        <p className="mt-5 text-center text-xs text-gray-400 dark:text-gray-500">
                            © 2026 Learnova. Learn, practice, grow.
                        </p>

                    </div>
                </div>
            </main>
        </div>
    )
}
