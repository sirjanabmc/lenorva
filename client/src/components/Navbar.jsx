import { useEffect, useState } from "react"
import { useDispatch } from "react-redux"
import { Link, NavLink, useNavigate } from "react-router-dom"
import { BookOpen, GraduationCap, LogOut, Moon, Sun } from "lucide-react"
import { clearSession, getPhotoUrl } from "../lib/auth"
import { getUserRoles } from "../lib/userRoles"
import { logout } from "../store/authSlice"

export default function Navbar({ user = null, onEditProfile, showNavigation = true, workspaceRole }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [failedPhotoUrl, setFailedPhotoUrl] = useState("")
  const userRoles = getUserRoles(user)
  const isInstructor = workspaceRole
    ? workspaceRole === "instructor"
    : userRoles.includes("instructor") || userRoles.includes("admin")
  const [isDarkMode, setIsDarkMode] = useState(
    () => localStorage.getItem("learnova_theme") === "dark"
  )
  const dashboardPath = isInstructor ? "/instructor/dashboard" : "/student/dashboard"
  const navigationItems = isInstructor
    ? [
      { label: "Dashboard", path: dashboardPath, end: true },
      { label: "My courses", path: "/instructor/courses" },
      { label: "Categories", path: "/instructor/categories" },
      { label: "My students", path: "/instructor/students" },
    ]
    : [
      { label: "Dashboard", path: "/student/dashboard", end: true },
      { label: "Explore courses", path: "/student/courses" },
      { label: "Certificates", path: "/student/certificates" },
      ...(userRoles.includes("instructor") ? [{ label: "Instructor workspace", path: "/instructor/dashboard" }] : []),
    ]

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode)
    localStorage.setItem("learnova_theme", isDarkMode ? "dark" : "light")
  }, [isDarkMode])

  function handleLogout() {
    clearSession()
    dispatch(logout())
    navigate("/sign-in", { replace: true })
  }

  function toggleTheme() {
    setIsDarkMode((current) => !current)
  }

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "there"

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#eeeaf2]/90 bg-white/90 shadow-sm shadow-violet-950/[0.03] backdrop-blur-xl dark:border-gray-800/90 dark:bg-gray-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-3 sm:h-[76px] sm:px-8">
          <Link
            to={user ? dashboardPath : "/"}
            aria-label="Learnova home"
            className="min-w-0 shrink"
          >
            <img src="/learnova-logo.png" alt="Learnova" className="w-32 sm:w-48" />
          </Link>
          {!user && (
            <nav aria-label="Public navigation" className="hidden items-center gap-1 sm:flex">
              <Link to="/courses" className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-violet-50 hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-violet-200">
                Explore courses
              </Link>
              <Link to="/sign-in" className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-violet-50 hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-violet-200">
                Sign in
              </Link>
              <Link to="/sign-up" className="ml-1 inline-flex min-h-10 items-center rounded-xl bg-violet-700 px-4 text-sm font-bold text-white transition hover:bg-violet-800">
                Get started
              </Link>
            </nav>
          )}
          <div className="flex shrink-0 items-center gap-2 sm:gap-5">
            {!user && (
              <nav aria-label="Mobile public navigation" className="flex items-center gap-1 sm:hidden">
                <Link to="/courses" className="rounded-lg px-2 py-2 text-xs font-semibold text-gray-600 transition hover:bg-violet-50 hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-violet-200">
                  Courses
                </Link>
                <Link to="/sign-in" className="rounded-lg px-2 py-2 text-xs font-semibold text-violet-800 transition hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-gray-800">
                  Sign in
                </Link>
              </nav>
            )}
            {user ? (
              <>
                <div className="hidden items-center gap-2 rounded-full bg-[#f6f2fb] px-4 py-2 text-sm font-medium text-[#5b3b7d] dark:bg-violet-950/60 dark:text-violet-200 sm:flex">
                  {isInstructor ? <GraduationCap size={16} /> : <BookOpen size={16} />}
                  {isInstructor ? "Instructor" : "Student"}
                </div>
                <div className="hidden h-8 w-px bg-[#eeeaf2] dark:bg-gray-800 sm:block" />
                <button
                  type="button"
                  onClick={onEditProfile}
                  aria-label="Edit profile"
                  className="flex items-center gap-2.5 rounded-xl p-1 text-left transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:bg-gray-800"
                >
                  {user.photoUrl && failedPhotoUrl !== user.photoUrl ? (
                    <img
                      src={getPhotoUrl(user.photoUrl)}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover ring-2 ring-violet-100"
                      onError={() => setFailedPhotoUrl(user.photoUrl)}
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="hidden min-w-0 max-w-52 flex-col sm:flex">
                    <span className="truncate text-xs text-[#766d80] dark:text-gray-400">Welcome</span>
                    <span className="truncate text-sm font-medium text-[#393142] dark:text-gray-100">
                      {displayName}
                    </span>
                  </span>
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={isDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e9e4ef] bg-white text-[#51465e] transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-violet-700 dark:hover:bg-gray-800 dark:hover:text-violet-200"
            >
              {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-xl border border-[#e9e4ef] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#51465e] transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-violet-700 dark:hover:bg-gray-800 dark:hover:text-violet-200"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Log out</span>
              </button>
            )}
          </div>
        </div>
        {user && showNavigation && (
          <nav
            aria-label={`${isInstructor ? "Instructor" : "Student"} navigation`}
            className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 sm:px-8"
          >
            {navigationItems.map((item) => item.path ? (
              <NavLink
                key={item.label}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200"
                      : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ) : (
              <span
                key={item.label}
                aria-disabled="true"
                title="Coming soon"
                className="shrink-0 cursor-not-allowed rounded-lg px-3 py-2 text-sm font-medium text-gray-400 dark:text-gray-600"
              >
                {item.label}
              </span>
            ))}
          </nav>
        )}
      </header>
    </>
  )
}