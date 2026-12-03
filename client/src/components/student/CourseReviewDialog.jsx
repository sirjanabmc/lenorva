import { useState } from "react"
import { LoaderCircle, Star, X } from "lucide-react"
import { submitCourseReview } from "../../lib/student"

export default function CourseReviewDialog({ course, review, onClose, onSaved }) {
  const [rating, setRating] = useState(review?.rating || 0)
  const [comment, setComment] = useState(review?.comment || "")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!rating) {
      setError("Choose a star rating before submitting.")
      return
    }
    if (!comment.trim()) {
      setError("Write a short review before submitting.")
      return
    }

    setSaving(true)
    setError("")
    try {
      const savedReview = await submitCourseReview(course.id, { rating, comment })
      onSaved(savedReview)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-gray-950/60 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-review-title"
        className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">Course feedback</p>
            <h2 id="course-review-title" className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">
              {review ? "Update your review" : "Write a review"}
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{course.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close review form" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6">
          <fieldset>
            <legend className="text-sm font-semibold text-gray-800 dark:text-gray-200">Your rating</legend>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} out of 5 stars`}
                  aria-pressed={rating === value}
                  onClick={() => { setRating(value); setError("") }}
                  className="grid h-10 w-10 place-items-center rounded-lg transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-950/40"
                >
                  <Star size={23} className={value <= rating ? "fill-amber-400 text-amber-500" : "text-gray-300 dark:text-gray-600"} aria-hidden="true" />
                </button>
              ))}
              <span className="ml-2 self-center text-sm text-gray-500 dark:text-gray-400">{rating ? `${rating} / 5` : "Select a rating"}</span>
            </div>
          </fieldset>

          <label htmlFor="course-review-comment" className="mt-5 block text-sm font-semibold text-gray-800 dark:text-gray-200">
            Your review
            <textarea
              id="course-review-comment"
              required
              maxLength={2000}
              rows={5}
              value={comment}
              onChange={(event) => { setComment(event.target.value); setError("") }}
              placeholder="What did you learn? What could be better?"
              className="mt-2 w-full resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm leading-6 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-violet-900"
            />
            <span className="mt-1 block text-right text-xs font-normal text-gray-500">{comment.length}/2000</span>
          </label>

          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Your rating and review will be visible to the course instructor.</p>
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="min-h-10 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800">
              Cancel
            </button>
            <button type="submit" disabled={saving || !rating || !comment.trim()} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-4 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
              {saving && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
              {saving ? "Saving..." : review ? "Update review" : "Submit review"}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
