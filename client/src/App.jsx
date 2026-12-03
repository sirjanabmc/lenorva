import { useEffect, useRef } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Navigate, Route, Routes } from "react-router-dom"
import { loadCurrentUser } from "./store/authSlice"
import AuthPage from "./pages/AuthPage"
import HomePage from "./pages/HomePage"
import ExploreCourses from "./pages/ExploreCourses"
import InstructorCourseForm from "./pages/InstructorCourseForm"
import InstructorCategories from "./pages/InstructorCategories"
import InstructorAccountManagement from "./pages/InstructorAccountManagement"
import InstructorCourses from "./pages/InstructorCourses"
import InstructorAssessments from "./pages/InstructorAssessments"
import InstructorDashboardHome from "./pages/InstructorDashboardHome"
import InstructorStudents from "./pages/InstructorStudents"
import MyLearning from "./pages/MyLearning"
import MessageInbox from "./pages/MessageInbox"
import StudentCertificates from "./pages/StudentCertificates"
import StudentCheckout, { StudentCheckoutResult, StudentSandboxCheckout } from "./pages/StudentCheckout"
import StudentCourse from "./pages/StudentCourse"
import StudentDashboard from "./pages/StudentDashboard"
import { getUserRoles } from "./lib/userRoles"

function StudentOnlyRoute({ children }) {
  const user = useSelector((state) => state.auth.user)
  return getUserRoles(user).includes("student")
    ? children
    : <Navigate to="/student/courses" replace />
}

function App() {
  const dispatch = useDispatch()
  const authHydrated = useRef(false)

  useEffect(() => {
    if (authHydrated.current) return
    authHydrated.current = true
    if (localStorage.getItem("learnova_token")) dispatch(loadCurrentUser())
  }, [dispatch])

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/courses" element={<ExploreCourses publicMode />} />
      <Route path="/courses/:courseId" element={<StudentCourse publicPage />} />
      <Route path="/sign-in/*" element={<AuthPage mode="login" />} />
      <Route path="/sign-up/*" element={<AuthPage mode="signup" />} />
      <Route path="/forgot-password" element={<AuthPage mode="forgot-password" />} />
      <Route path="/reset-password" element={<AuthPage mode="reset-password" />} />
      <Route path="/verify-email" element={<AuthPage mode="verify-email" />} />

      <Route path="/student" element={<StudentDashboard />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<MyLearning />} />
        <Route path="courses" element={<ExploreCourses />} />
        <Route path="courses/:courseId" element={<StudentCourse />} />
        <Route path="certificates" element={<StudentCertificates />} />
        <Route path="messages" element={<StudentOnlyRoute><MessageInbox role="student" /></StudentOnlyRoute>} />
        <Route path="checkout/result" element={<StudentOnlyRoute><StudentCheckoutResult /></StudentOnlyRoute>} />
        <Route path="checkout/test" element={<StudentOnlyRoute><StudentSandboxCheckout /></StudentOnlyRoute>} />
        <Route path="checkout/:courseId" element={<StudentOnlyRoute><StudentCheckout /></StudentOnlyRoute>} />
      </Route>

      <Route path="/instructor" element={<StudentDashboard expectedRole="instructor" />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<InstructorDashboardHome />} />
        <Route path="messages" element={<MessageInbox role="instructor" />} />
        <Route path="courses" element={<InstructorCourses />} />
        <Route path="categories" element={<InstructorCategories />} />
        <Route path="admin/instructors" element={<InstructorAccountManagement />} />
        <Route path="create-course" element={<InstructorCourseForm />} />
        <Route path="courses/:courseId/assessments" element={<InstructorAssessments />} />
        <Route path="courses/:courseId/edit" element={<InstructorCourseForm />} />
        <Route path="students" element={<InstructorStudents />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
