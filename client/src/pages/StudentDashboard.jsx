import { useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Navigate, NavLink, Outlet } from "react-router-dom"
import {
  BookOpen,
  Award,
  Tags,
  GraduationCap,
  Home,
  LoaderCircle,
  MessageCircle,
  Users,
} from "lucide-react"
import Navbar from "../components/Navbar"
import AIAssistant from "../components/AIAssistant"
import ProfileEditor from "../components/ProfileEditor"
import { loadCurrentUser, setUser } from "../store/authSlice"
import { getUserRoles } from "../lib/userRoles"

const NAVIGATION_BY_ROLE = {
  instructor: [
    { label: "Dashboard", path: "/instructor/dashboard", icon: Home, end: true },
    { label: "My courses", path: "/instructor/courses", icon: BookOpen },
    { label: "Categories", path: "/instructor/categories", icon: Tags },
    { label: "My students", path: "/instructor/students", icon: Users },
    { label: "Messages", path: "/instructor/messages", icon: MessageCircle },
  ],
  student: [
    { label: "Dashboard", path: "/student/dashboard", icon: Home, end: true },
    { label: "Explore courses", path: "/student/courses", icon: BookOpen },
    { label: "Certificates", path: "/student/certificates", icon: Award },
    { label: "Messages", path: "/student/messages", icon: MessageCircle },
  ],
}

export default function StudentDashboard({ expectedRole = "student" }) {
  const dispatch = useDispatch()
  const { user, status: authStatus } = useSelector((state) => state.auth)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const verificationStarted = useRef(false)

  const isInstructor = expectedRole === "instructor"
  const userRoles = getUserRoles(user)
  const navigationItems = [
    ...(NAVIGATION_BY_ROLE[expectedRole] ?? NAVIGATION_BY_ROLE.student)
      .filter((item) => item.path !== "/student/messages" || userRoles.includes("student")),
    ...(isInstructor
      ? [{ label: "Student workspace", path: "/student/dashboard", icon: BookOpen }]
      : []),
    ...(!isInstructor && (userRoles.includes("instructor") || userRoles.includes("admin"))
      ? [{ label: "Instructor workspace", path: "/instructor/dashboard", icon: GraduationCap }]
      : []),
    ...(isInstructor && userRoles.includes("admin")
      ? [{ label: "Manage instructors", path: "/instructor/admin/instructors", icon: Users }]
      : []),
  ]

  useEffect(() => {
    if (!verificationStarted.current && authStatus === "idle") {
      verificationStarted.current = true
      dispatch(loadCurrentUser())
    }
    if (!verificationStarted.current && authStatus === "loading" && localStorage.getItem("learnova_token")) {
      verificationStarted.current = true
      dispatch(loadCurrentUser())
    }
  }, [authStatus, dispatch])

  // A stored session is enough to render the protected route immediately.
  // Session verification runs in the background and will redirect stale/expired sessions.
  if (!user && (authStatus === "idle" || authStatus === "loading")) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-[#f7f7fb] px-4 dark:bg-gray-950"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white px-6 py-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin text-violet-700 dark:text-violet-400"
            size={22}
          />
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Getting your workspace ready
            </p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Verifying your session...
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />
  }

  const canAccessWorkspace = expectedRole === "instructor"
    ? userRoles.includes("instructor") || userRoles.includes("admin")
    : userRoles.includes("student") || userRoles.includes("instructor") || userRoles.includes("admin")
  if (!canAccessWorkspace) {
    const defaultRole = userRoles.includes("instructor") || userRoles.includes("admin") ? "instructor" : "student"
    return <Navigate to={`/${defaultRole}/dashboard`} replace />
  }

  const workspaceLabel = isInstructor ? "Instructor" : "Student"

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 via-violet-50/30 to-white dark:from-gray-950 dark:via-gray-950 dark:to-gray-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-violet-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <Navbar
        user={user}
        workspaceRole={expectedRole}
        onEditProfile={() => setIsProfileOpen(true)}
        showNavigation={false}
      />

      <div className="flex min-h-0 flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-gray-200/80 bg-white/80 text-gray-700 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-950/80 dark:text-gray-300 md:block">
          <nav
            aria-label={`${workspaceLabel} desktop navigation`}
            className="sticky top-[76px] space-y-1.5 px-3.5 py-6"
          >
            <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-gray-400 dark:text-gray-500">
              {isInstructor ? "Teach and manage" : "Learn and grow"}
            </p>
            {navigationItems.map(({ label, path, icon: Icon, end }) => (
              <NavLink
                key={path}
                to={path}
                end={end}
                className={({ isActive }) =>
                  `group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-all duration-150 ${isActive
                    ? "bg-violet-600/10 font-semibold text-violet-800 shadow-xs ring-1 ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-400/20"
                    : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-gray-100"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className={`shrink-0 transition-colors ${isActive
                        ? "text-violet-700 dark:text-violet-300"
                        : "text-gray-400 group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300"
                        }`}
                    />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Horizontal Navigation */}
          <nav
            aria-label={`${workspaceLabel} mobile navigation`}
            className="sticky top-16 z-30 flex gap-1.5 overflow-x-auto border-b border-gray-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/95 md:hidden"
          >
            {navigationItems.map(({ label, path, icon: Icon, end }) => (
              <NavLink
                key={path}
                to={path}
                end={end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${isActive
                    ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                  }`
                }
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>

          <main id="main-content" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">
              <Outlet context={{ user }} />
            </div>
          </main>
        </div>
      </div>

      {isProfileOpen && (
        <ProfileEditor
          user={user}
          onClose={() => setIsProfileOpen(false)}
          onSave={(updatedUser) => {
            dispatch(setUser(updatedUser))
            setIsProfileOpen(false)
          }}
        />
      )}

      <AIAssistant />
    </div>
  )
}