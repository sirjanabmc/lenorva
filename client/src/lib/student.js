const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api")
  .replace(/\/+$/, "")

async function request(path, options = {}) {
  const token = localStorage.getItem("learnova_token")
  const isFormData = options.body instanceof FormData
  const normalizedPath = `/${path.replace(/^\/+/, "")}`
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), isFormData ? 120000 : 15000)
  let response
  try {
    response = await fetch(`${API_URL}${normalizedPath}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body
        ? isFormData ? options.body : JSON.stringify(options.body)
        : undefined,
    })
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The server is taking too long to respond. Please try again.")
    }
    throw new Error("Cannot reach the server. Make sure the backend is running.")
  } finally {
    window.clearTimeout(timeout)
  }

  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(result?.message || "The request could not be completed.")
  }
  return result
}

export async function getCourses({ search = "", category = "All" } = {}) {
  const query = new URLSearchParams()
  if (search.trim()) query.set("search", search.trim())
  if (category !== "All") query.set("category", category)
  const queryString = query.toString()
  const result = await request(`/courses${queryString ? `?${queryString}` : ""}`)
  return result.courses
}

export async function getCourseCategories() {
  const result = await request("/courses/categories")
  return result.categories
}

export async function getStudentDashboard() {
  return request("/student/dashboard")
}

export async function getStudentReviews() {
  const result = await request("/student/reviews")
  return result.reviews
}

export async function submitCourseReview(courseId, review) {
  const result = await request(`/student/courses/${courseId}/reviews`, {
    method: "POST",
    body: review,
  })
  return result.review
}

export async function getStudentCertificates() {
  const result = await request("/student/certificates")
  return result.certificates
}

export async function getPaymentMethods() {
  const result = await request("/student/payments/methods")
  return result
}

export async function completeSandboxPayment(reference, provider) {
  return request("/student/payments/sandbox/complete", {
    method: "POST",
    body: { reference, provider },
  })
}

export async function getCourse(courseId) {
  const result = await request(`/courses/${courseId}`)
  return {
    ...result.course,
    recommendations: result.recommendations || result.course.recommendations || [],
  }
}

export async function getCourseRecommendations(courseId) {
  const result = await request(`/courses/${courseId}/recommendations`)
  return result.recommendations
}

export async function enrollInCourse(courseId) {
  const result = await request("/student/enrollments", {
    method: "POST",
    body: { courseId },
  })
  return result.enrollment
}

export async function initiatePaymentCheckout(provider, courseId) {
  return request(`/student/payments/${provider}/checkout`, {
    method: "POST",
    body: { courseId },
  })
}

export async function verifyPaymentCheckout(provider, payload) {
  return request(`/student/payments/${provider}/verify`, {
    method: "POST",
    body: payload,
  })
}

export async function completeLesson(enrollmentId, lessonId) {
  const result = await request(
    `/student/enrollments/${enrollmentId}/lessons/${lessonId}/complete`,
    { method: "POST" }
  )
  return result.enrollment
}

export async function getStudentAssessments(courseId) {
  const result = await request(`/student/courses/${courseId}/assessments`)
  return result.assessments
}

export async function submitStudentAssessment(assessmentId, submission) {
  const result = await request(`/student/assessments/${assessmentId}/submissions`, {
    method: "POST",
    body: submission,
  })
  return result.submission
}

export async function getStudentConversations() {
  const result = await request("/student/messages/conversations")
  return result.conversations
}

export async function getStudentMessageInstructors() {
  const result = await request("/student/messages/instructors")
  return result.instructors
}

export async function startStudentConversation(instructorId, message) {
  return request("/student/messages/conversations", {
    method: "POST",
    body: { instructorId, message },
  })
}

export async function getStudentConversationMessages(conversationId) {
  const result = await request(`/student/messages/conversations/${conversationId}/messages`)
  return result.messages
}

export async function sendStudentConversationMessage(conversationId, message) {
  const result = await request(`/student/messages/conversations/${conversationId}/messages`, {
    method: "POST",
    body: { message },
  })
  return result.message
}

export async function editStudentConversationMessage(conversationId, messageId, message, attachment, removeAttachment) {
  const body = attachment || removeAttachment ? new FormData() : { message }
  if (body instanceof FormData) {
    body.append("message", message)
    if (removeAttachment) body.append("removeAttachment", "true")
    if (attachment) body.append("attachment", attachment)
  }
  const result = await request(
    `/student/messages/conversations/${conversationId}/messages/${messageId}`,
    { method: "PATCH", body }
  )
  return result.message
}

export async function deleteStudentConversationMessage(conversationId, messageId, mode) {
  return request(`/student/messages/conversations/${conversationId}/messages/${messageId}`, {
    method: "DELETE",
    body: { mode },
  })
}

export async function uploadStudentConversationAttachment(conversationId, file, message = "") {
  const body = new FormData()
  body.append("attachment", file)
  if (message.trim()) body.append("message", message.trim())
  const result = await request(`/student/messages/conversations/${conversationId}/attachments`, {
    method: "POST",
    body,
  })
  return result.message
}
