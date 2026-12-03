const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

async function request(path, options = {}) {
  const token = localStorage.getItem("learnova_token")
  const isFormData = options.body instanceof FormData
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body
        ? isFormData ? options.body : JSON.stringify(options.body)
        : undefined,
    })
  } catch {
    throw new Error("Cannot reach the server. Make sure the backend is running.")
  }

  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(result?.message || "The request could not be completed.")
  }
  return result
}

export async function getInstructorDashboard(days = 30) {
  return request(`/instructor/dashboard?days=${days}`)
}

export async function getInstructorReviews() {
  return request("/instructor/reviews")
}

export async function getInstructorCategories() {
  const result = await request("/instructor/categories")
  return result.categories
}

export async function createInstructorCategory(name) {
  const result = await request("/instructor/categories", {
    method: "POST",
    body: { name },
  })
  return result.category
}

export async function getInstructorCourses() {
  const result = await request("/instructor/courses")
  return result.courses
}

export async function getInstructorAssessments(courseId) {
  const result = await request(`/instructor/courses/${courseId}/assessments`)
  return result.assessments
}

export async function generateInstructorQuiz(courseId, options) {
  const result = await request(`/instructor/courses/${courseId}/assessments/generate`, {
    method: "POST",
    body: options,
  })
  return result.questions
}

export async function createInstructorAssessment(courseId, assessment) {
  const result = await request(`/instructor/courses/${courseId}/assessments`, {
    method: "POST",
    body: assessment,
  })
  return result.assessment
}

export async function createInstructorAiQuiz(courseId, {
  questionCount,
  difficulty,
  title,
  instructions,
}) {
  const questions = await generateInstructorQuiz(courseId, { questionCount, difficulty })
  return createInstructorAssessment(courseId, {
    type: "quiz",
    title,
    instructions,
    maxPoints: 100,
    questions,
  })
}

export async function getInstructorAssessmentSubmissions(assessmentId) {
  const result = await request(`/instructor/assessments/${assessmentId}/submissions`)
  return result.submissions
}

export async function gradeInstructorAssignment(assessmentId, submissionId, grade) {
  const result = await request(`/instructor/assessments/${assessmentId}/submissions/${submissionId}/grade`, {
    method: "PATCH",
    body: grade,
  })
  return result.submission
}

function makeCourseFormData(course, thumbnailFile) {
  const formData = new FormData()
  const lessons = course.lessons.map((lesson) => {
    const { videoFile, ...lessonData } = lesson
    if (!videoFile) return lessonData
    const videoUploadIndex = formData.getAll("lessonVideos").length
    formData.append("lessonVideos", videoFile)
    return { ...lessonData, videoUploadIndex }
  })
  formData.append("course", JSON.stringify({ ...course, lessons }))
  if (thumbnailFile) {
    formData.append("thumbnail", thumbnailFile)
  }
  return formData
}

export async function createInstructorCourse(course, thumbnailFile) {
  const result = await request("/instructor/courses", {
    method: "POST",
    body: makeCourseFormData(course, thumbnailFile),
  })
  return result.course
}

export async function updateInstructorCourse(courseId, course, thumbnailFile) {
  const result = await request(`/instructor/courses/${courseId}`, {
    method: "PATCH",
    body: makeCourseFormData(course, thumbnailFile),
  })
  return result.course
}

export async function updateCoursePublication(courseId, published) {
  const result = await request(`/instructor/courses/${courseId}/publication`, {
    method: "PATCH",
    body: { published },
  })
  return result.course
}

export async function getInstructorStudents() {
  const result = await request("/instructor/students")
  return result.students
}

export async function getInstructorConversations() {
  const result = await request("/instructor/messages/conversations")
  return result.conversations
}

export async function getInstructorConversationMessages(conversationId) {
  const result = await request(`/instructor/messages/conversations/${conversationId}/messages`)
  return result.messages
}

export async function sendInstructorConversationMessage(conversationId, message) {
  const result = await request(`/instructor/messages/conversations/${conversationId}/messages`, {
    method: "POST",
    body: { message },
  })
  return result.message
}

export async function editInstructorConversationMessage(conversationId, messageId, message, attachment, removeAttachment) {
  const body = attachment || removeAttachment ? new FormData() : { message }
  if (body instanceof FormData) {
    body.append("message", message)
    if (removeAttachment) body.append("removeAttachment", "true")
    if (attachment) body.append("attachment", attachment)
  }
  const result = await request(
    `/instructor/messages/conversations/${conversationId}/messages/${messageId}`,
    { method: "PATCH", body }
  )
  return result.message
}

export async function deleteInstructorConversationMessage(conversationId, messageId, mode) {
  return request(`/instructor/messages/conversations/${conversationId}/messages/${messageId}`, {
    method: "DELETE",
    body: { mode },
  })
}

export async function uploadInstructorConversationAttachment(conversationId, file, message = "") {
  const body = new FormData()
  body.append("attachment", file)
  if (message.trim()) body.append("message", message.trim())
  const result = await request(`/instructor/messages/conversations/${conversationId}/attachments`, {
    method: "POST",
    body,
  })
  return result.message
}
