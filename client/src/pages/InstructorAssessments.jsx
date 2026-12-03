import { useEffect, useState } from "react"
import { ArrowLeft, ClipboardCheck, LoaderCircle, Plus, Save, Users } from "lucide-react"
import { Link, useLocation, useParams } from "react-router-dom"
import PageHeading from "../components/student/PageHeading"
import {
  createInstructorAiQuiz,
  createInstructorAssessment,
  getInstructorAssessmentSubmissions,
  getInstructorAssessments,
  getInstructorCourses,
  gradeInstructorAssignment,
} from "../lib/instructor"

const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-violet-900"

function SubmissionCard({ assessment, submission, saving, onGrade }) {
  const [score, setScore] = useState(submission.scorePoints ?? "")
  const [feedback, setFeedback] = useState(submission.feedback || "")

  async function handleSubmit(event) {
    event.preventDefault()
    await onGrade(submission.id, { scorePoints: Number(score), feedback })
  }

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-gray-100">
            {submission.student?.firstName} {submission.student?.lastName}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400">{submission.student?.emailAddress}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${submission.status === "graded" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
          {submission.status === "graded" ? `${submission.scorePoints} / ${assessment.maxPoints} points` : "Needs grading"}
        </span>
      </div>

      {assessment.type === "assignment" ? (
        <p className="mt-4 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm leading-6 text-gray-700 dark:bg-gray-900 dark:text-gray-300">
          {submission.answerText}
        </p>
      ) : (
        <div className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300">
          {assessment.questions.map((question) => {
            const answer = submission.answers.find((item) => item.questionId === question.id)
            return (
              <p key={question.id}>
                <span className="font-semibold text-gray-800 dark:text-gray-100">{question.prompt}</span>
                <span className="ml-2">
                  {answer ? question.options[answer.selectedOptionIndex] : "No answer"}
                  {answer?.selectedOptionIndex === question.correctOptionIndex && " · Correct"}
                </span>
              </p>
            )
          })}
        </div>
      )}

      {assessment.type === "assignment" && (
        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-end">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Score (/{assessment.maxPoints})
            <input
              type="number"
              min="0"
              max={assessment.maxPoints}
              step="0.5"
              required
              value={score}
              onChange={(event) => setScore(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Feedback
            <input
              maxLength={2000}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              className={inputClass}
              placeholder="Optional feedback for the student"
            />
          </label>
          <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
            Save grade
          </button>
        </form>
      )}

      {submission.feedback && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">{submission.feedback}</p>
      )}
    </article>
  )
}

export default function InstructorAssessments() {
  const { courseId } = useParams()
  const location = useLocation()
  const [course, setCourse] = useState(null)
  const [assessments, setAssessments] = useState([])
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("")
  const [submissions, setSubmissions] = useState([])
  const [form, setForm] = useState({
    title: "",
    instructions: "",
    maxPoints: 100,
    dueAt: "",
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadingSubmissions, setLoadingSubmissions] = useState(false)
  const [savingSubmissionId, setSavingSubmissionId] = useState("")
  const [generating, setGenerating] = useState(false)
  const [questionCount, setQuestionCount] = useState(location.state?.quizSettings?.questionCount || 10)
  const [difficulty, setDifficulty] = useState(location.state?.quizSettings?.difficulty || "easy")
  const [error, setError] = useState(location.state?.quizGenerationError || "")
  const [success, setSuccess] = useState(location.state?.message || "")

  useEffect(() => {
    let active = true
    Promise.all([getInstructorCourses(), getInstructorAssessments(courseId)])
      .then(([courses, items]) => {
        if (!active) return
        const foundCourse = courses.find((item) => String(item.id) === String(courseId))
        if (!foundCourse) throw new Error("Course not found in your instructor account.")
        setCourse(foundCourse)
        setAssessments(items)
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
  }, [courseId])

  async function handleCreate(event) {
    event.preventDefault()
    setError("")
    setSuccess("")
    setSaving(true)
    try {
      const saved = await createInstructorAssessment(courseId, {
        ...form,
        type: "assignment",
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
      })
      setAssessments((current) => [saved, ...current])
      setForm({
        title: "",
        instructions: "",
        maxPoints: 100,
        dueAt: "",
      })
      setSuccess(`${saved.title} is now available to enrolled students.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleGenerateQuiz() {
    setError("")
    setSuccess("")
    setGenerating(true)
    try {
      const saved = await createInstructorAiQuiz(courseId, {
        questionCount: Number(questionCount),
        difficulty,
        title: `${course.title} Quiz`,
        instructions: "Answer each question based on the course lessons.",
      })
      setAssessments((current) => [saved, ...current])
      setSuccess(`AI created and published "${saved.title}" with ${saved.questions.length} ${difficulty} questions.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setGenerating(false)
    }
  }

  async function showSubmissions(assessment) {
    if (selectedAssessmentId === assessment.id) {
      setSelectedAssessmentId("")
      setSubmissions([])
      return
    }
    setSelectedAssessmentId(assessment.id)
    setLoadingSubmissions(true)
    setError("")
    try {
      setSubmissions(await getInstructorAssessmentSubmissions(assessment.id))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoadingSubmissions(false)
    }
  }

  async function saveGrade(submissionId, grade) {
    setSavingSubmissionId(submissionId)
    setError("")
    setSuccess("")
    try {
      const saved = await gradeInstructorAssignment(selectedAssessmentId, submissionId, grade)
      setSubmissions((current) => current.map((item) => item.id === saved.id ? saved : item))
      setSuccess("Assignment grade saved.")
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingSubmissionId("")
    }
  }

  if (loading) {
    return <div className="grid min-h-[50vh] place-items-center"><LoaderCircle className="h-8 w-8 animate-spin text-violet-700" aria-label="Loading assessments" /></div>
  }

  return (
    <div className="min-h-full bg-gray-50 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
        <Link to="/instructor/courses" className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-gray-600 hover:bg-white hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-900">
          <ArrowLeft size={16} aria-hidden="true" /> Back to my courses
        </Link>
        <PageHeading eyebrow="INSTRUCTOR WORKSPACE" title="Assessments" description={course ? `AI-generated quiz and written assignments for ${course.title}.` : "AI-generated course quizzes and written assignments."} />
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        {success && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">{success}</p>}

        {!assessments.some((assessment) => assessment.type === "quiz") && (
          <section className="mb-8 rounded-2xl border border-violet-200 bg-white p-5 shadow-sm dark:border-violet-900 dark:bg-gray-900 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><ClipboardCheck size={20} /></span>
              <div>
                <h2 className="font-bold text-gray-900 dark:text-gray-100">AI course quiz</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">AI creates the questions from all saved lessons. You do not need to write them.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
              <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                Difficulty
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className={inputClass}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                Questions (10–50)
                <input
                  type="number"
                  min="10"
                  max="50"
                  step="1"
                  required
                  value={questionCount}
                  onChange={(event) => setQuestionCount(Number(event.target.value))}
                  className={inputClass}
                />
              </label>
              <button
                type="button"
                onClick={handleGenerateQuiz}
                disabled={generating}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generating ? <LoaderCircle size={16} className="animate-spin" /> : <ClipboardCheck size={16} />}
                {generating ? "Creating quiz…" : "Create quiz with AI"}
              </button>
            </div>
          </section>
        )}

        <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><ClipboardCheck size={20} /></span>
            <div><h2 className="font-bold text-gray-900 dark:text-gray-100">Create a written assignment</h2><p className="text-xs text-gray-500 dark:text-gray-400">Students submit written work; you grade it and provide feedback.</p></div>
          </div>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">Title
                <input required maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className={inputClass} placeholder="e.g. Week 1 knowledge check" />
              </label>
              <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">Maximum points
                <input type="number" min="1" max="1000" step="1" required value={form.maxPoints} onChange={(event) => setForm((current) => ({ ...current, maxPoints: Number(event.target.value) }))} className={inputClass} />
              </label>
            </div>
            <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200">Instructions
              <textarea required maxLength={2000} rows={3} value={form.instructions} onChange={(event) => setForm((current) => ({ ...current, instructions: event.target.value }))} className={`${inputClass} resize-y`} placeholder="Explain what students need to do." />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">Due date (optional)
                <input type="datetime-local" value={form.dueAt} onChange={(event) => setForm((current) => ({ ...current, dueAt: event.target.value }))} className={inputClass} />
              </label>
            </div>
            <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
              {saving ? "Creating…" : "Create assignment"}
            </button>
          </form>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Course assessments</h2>
          {!assessments.length ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-900">
              <ClipboardCheck className="mx-auto text-violet-600" size={28} />
              <p className="mt-3 font-semibold text-gray-900 dark:text-gray-100">No assessments yet</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Your quizzes and assignments will appear here.</p>
            </div>
          ) : assessments.map((assessment) => (
            <article key={assessment.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">{assessment.type} · {assessment.maxPoints} points</span>
                  <h3 className="mt-1 text-lg font-bold text-gray-900 dark:text-gray-100">{assessment.title}</h3>
                  <p className="mt-1 whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">{assessment.instructions}</p>
                  {assessment.dueAt && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Due {new Date(assessment.dueAt).toLocaleString()}</p>}
                </div>
                <button type="button" onClick={() => showSubmissions(assessment)} disabled={loadingSubmissions} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-violet-200 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/40">
                  <Users size={15} /> {selectedAssessmentId === assessment.id ? "Hide submissions" : "View submissions"}
                </button>
              </div>
              {selectedAssessmentId === assessment.id && (
                <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
                  {loadingSubmissions ? (
                    <div className="flex items-center gap-2 text-sm text-gray-500"><LoaderCircle size={16} className="animate-spin" /> Loading submissions…</div>
                  ) : submissions.length ? submissions.map((submission) => (
                    <SubmissionCard
                      key={submission.id}
                      assessment={assessment}
                      submission={submission}
                      saving={savingSubmissionId === submission.id}
                      onGrade={saveGrade}
                    />
                  )) : <p className="text-sm text-gray-500 dark:text-gray-400">No students have submitted this assessment yet.</p>}
                </div>
              )}
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}
