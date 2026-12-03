import { useEffect, useState } from "react"
import { CheckCircle2, ClipboardCheck, LoaderCircle, Send } from "lucide-react"
import { getStudentAssessments, submitStudentAssessment } from "../../lib/student"

const textareaClass = "mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-violet-900"

function AssessmentCard({ assessment, submitting, onSubmit }) {
  const [answerText, setAnswerText] = useState("")
  const [answers, setAnswers] = useState({})
  const submission = assessment.submission

  function handleSubmit(event) {
    event.preventDefault()
    const body = assessment.type === "quiz"
      ? {
        answers: assessment.questions.map((question) => ({
          questionId: question.id,
          selectedOptionIndex: answers[question.id],
        })),
      }
      : { answerText }
    onSubmit(assessment.id, body)
  }

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
            {assessment.type} · {assessment.maxPoints} points
          </span>
          <h3 className="mt-1 text-lg font-bold text-gray-900 dark:text-gray-100">{assessment.title}</h3>
        </div>
        {submission && (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${submission.status === "graded" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
            {submission.status === "graded" ? "Graded" : "Submitted"}
          </span>
        )}
      </header>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-gray-600 dark:text-gray-400">{assessment.instructions}</p>
      {assessment.dueAt && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Due {new Date(assessment.dueAt).toLocaleString()}</p>}

      {submission ? (
        <div className="mt-4 rounded-xl bg-gray-50 p-4 dark:bg-gray-950">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
            <CheckCircle2 size={17} className="text-emerald-600 dark:text-emerald-400" />
            {submission.status === "graded"
              ? `Score: ${submission.scorePoints} / ${assessment.maxPoints}`
              : "Your work was submitted and is waiting for instructor feedback."}
          </p>
          {submission.feedback && <p className="mt-2 whitespace-pre-line text-sm text-gray-600 dark:text-gray-400">{submission.feedback}</p>}
          {assessment.type === "quiz" && (
            <div className="mt-4 space-y-2 border-t border-gray-200 pt-3 dark:border-gray-800">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Question results</p>
              {assessment.questions.map((question, index) => {
                const answer = submission.answers.find((item) => item.questionId === question.id)
                return (
                  <div key={question.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-gray-700 dark:text-gray-300">
                      Q{index + 1} · {question.difficulty || "medium"}
                      {answer && ` — ${question.options[answer.selectedOptionIndex]}`}
                    </span>
                    <span className={`font-semibold ${answer?.isCorrect ? "text-emerald-700 dark:text-emerald-400" : "text-gray-600 dark:text-gray-400"}`}>
                      {answer && Number.isFinite(answer.pointsPossible)
                        ? `${answer.isCorrect ? "Correct" : "Incorrect"} · ${answer.pointsEarned}/${answer.pointsPossible} pts`
                        : "Result saved"}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {assessment.type === "quiz" ? assessment.questions.map((question) => (
            <fieldset key={question.id} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
              <legend className="px-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{question.prompt}</legend>
              <div className="space-y-2">
                {question.options.map((option, index) => (
                  <label key={index} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800">
                    <input
                      type="radio"
                      name={`answer-${assessment.id}-${question.id}`}
                      required
                      checked={answers[question.id] === index}
                      onChange={() => setAnswers((current) => ({ ...current, [question.id]: index }))}
                      className="mt-0.5 accent-violet-700"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )) : (
            <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200">
              Your response
              <textarea
                required
                minLength={1}
                maxLength={10000}
                rows={6}
                value={answerText}
                onChange={(event) => setAnswerText(event.target.value)}
                className={`${textareaClass} resize-y`}
                placeholder="Write your assignment response here."
              />
              <span className="mt-1 block text-right text-xs font-normal text-gray-500">{answerText.length}/10000</span>
            </label>
          )}
          <button type="submit" disabled={submitting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={15} />}
            {submitting ? "Submitting…" : "Submit assessment"}
          </button>
        </form>
      )}
    </article>
  )
}

export default function StudentAssessments({ courseId }) {
  const [assessments, setAssessments] = useState([])
  const [loading, setLoading] = useState(true)
  const [submittingId, setSubmittingId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    getStudentAssessments(courseId)
      .then((result) => {
        if (active) {
          setAssessments(result)
          setError("")
        }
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

  async function handleSubmit(assessmentId, submission) {
    setSubmittingId(assessmentId)
    setError("")
    setNotice("")
    try {
      const saved = await submitStudentAssessment(assessmentId, submission)
      setAssessments((current) => current.map((assessment) => (
        assessment.id === assessmentId ? { ...assessment, submission: saved } : assessment
      )))
      setNotice("Your assessment was submitted successfully.")
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmittingId("")
    }
  }

  return (
    <section className="mt-8 space-y-4" aria-labelledby="course-assessments-heading">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><ClipboardCheck size={20} /></span>
        <div>
          <h2 id="course-assessments-heading" className="text-xl font-bold text-gray-900 dark:text-gray-100">Quizzes and assignments</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Complete your course assessments and review your grades.</p>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
      {loading ? (
        <div className="flex items-center gap-2 rounded-xl bg-white p-5 text-sm text-gray-500 dark:bg-gray-900 dark:text-gray-400"><LoaderCircle size={17} className="animate-spin" /> Loading assessments…</div>
      ) : assessments.length ? (
        assessments.map((assessment) => (
          <AssessmentCard
            key={assessment.id}
            assessment={assessment}
            submitting={submittingId === assessment.id}
            onSubmit={handleSubmit}
          />
        ))
      ) : !error ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-5 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">Your instructor has not added any assessments yet.</p>
      ) : null}
    </section>
  )
}
