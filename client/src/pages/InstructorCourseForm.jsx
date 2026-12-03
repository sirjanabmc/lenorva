import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, BookOpen, ChevronDown, ImagePlus, LoaderCircle, Plus, Trash2, Upload, X } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  createInstructorAiQuiz,
  createInstructorCourse,
  getInstructorCategories,
  getInstructorCourses,
  updateInstructorCourse,
} from "../lib/instructor"
import { getMediaUrl } from "../lib/media"

const emptyLesson = () => ({
  title: "Introduction",
  description: "",
  content: "",
  videoUrl: "",
  videoFile: null,
  removeVideo: false,
})
const emptyCourse = {
  title: "",
  description: "",
  category: "",
  level: "Beginner",
  priceNpr: 0,
  thumbnailUrl: "",
  published: true,
  lessons: [emptyLesson()],
}

const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:ring-violet-900"
const labelClass = "block text-sm font-semibold text-gray-800 dark:text-gray-200"

export default function InstructorCourseForm() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const isEditing = Boolean(courseId)
  const [course, setCourse] = useState(emptyCourse)
  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [generatingQuiz, setGeneratingQuiz] = useState(false)
  const [quizQuestionCount, setQuizQuestionCount] = useState(10)
  const [quizDifficulty, setQuizDifficulty] = useState("easy")
  const [error, setError] = useState("")
  const [categories, setCategories] = useState([])
  const [categoryLoadError, setCategoryLoadError] = useState("")
  const [expandedLessonIndex, setExpandedLessonIndex] = useState(0)
  const [selectedImage, setSelectedImage] = useState(null)
  const imagePreviewUrl = useMemo(
    () => selectedImage ? URL.createObjectURL(selectedImage) : "",
    [selectedImage]
  )

  useEffect(() => {
    let active = true
    getInstructorCategories()
      .then((result) => {
        if (active) setCategories(result)
      })
      .catch((requestError) => {
        if (active) setCategoryLoadError(requestError.message)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
    }
  }, [imagePreviewUrl])

  useEffect(() => {
    if (!courseId) return undefined
    let active = true
    getInstructorCourses()
      .then((courses) => {
        const foundCourse = courses.find((item) => String(item.id) === String(courseId))
        if (!foundCourse) {
          throw new Error("Course not found in your instructor account.")
        }
        if (active) {
          setCourse({
            ...foundCourse,
            priceNpr: foundCourse.priceNpr ?? 0,
            lessons: foundCourse.lessons.map((lesson) => ({
              id: lesson.id,
              title: lesson.title,
              description: lesson.description,
              content: lesson.content,
              videoUrl: lesson.videoUrl || "",
              videoFile: null,
              removeVideo: false,
            })),
          })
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

  function updateField(field, value) {
    setCourse((current) => ({ ...current, [field]: value }))
  }

  function updateLesson(index, field, value) {
    setCourse((current) => ({
      ...current,
      lessons: current.lessons.map((lesson, lessonIndex) => (
        lessonIndex === index ? { ...lesson, [field]: value } : lesson
      )),
    }))
  }

  function addLesson() {
    setExpandedLessonIndex(course.lessons.length)
    setCourse((current) => ({ ...current, lessons: [...current.lessons, emptyLesson()] }))
  }

  function removeLesson(index) {
    setExpandedLessonIndex((current) => (
      current === index ? Math.max(0, index - 1) : current > index ? current - 1 : current
    ))
    setCourse((current) => ({
      ...current,
      lessons: current.lessons.filter((_, lessonIndex) => lessonIndex !== index),
    }))
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("Choose a JPEG, PNG, WebP, or GIF image.")
      event.target.value = ""
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose an image smaller than 5 MB.")
      event.target.value = ""
      return
    }
    setError("")
    setSelectedImage(file)
  }

  function removeImage() {
    setSelectedImage(null)
    updateField("thumbnailUrl", "")
  }

  function handleVideoChange(index, event) {
    const file = event.target.files?.[0]
    if (!file) return
    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"]
    if (!allowedTypes.includes(file.type)) {
      setError("Choose an MP4, WebM, MOV, or OGG video.")
      event.target.value = ""
      return
    }
    if (file.size > 250 * 1024 * 1024) {
      setError("Choose a video smaller than 250 MB.")
      event.target.value = ""
      return
    }
    if (!course.lessons[index].videoFile && course.lessons.filter((lesson) => lesson.videoFile).length >= 10) {
      setError("Upload up to 10 lesson videos per save.")
      event.target.value = ""
      return
    }
    setError("")
    updateLesson(index, "videoFile", file)
    updateLesson(index, "removeVideo", false)
  }

  function removeLessonVideo(index) {
    updateLesson(index, "videoFile", null)
    updateLesson(index, "videoUrl", "")
    updateLesson(index, "removeVideo", true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    const incompleteLessonIndex = course.lessons.findIndex((lesson) => (
      !lesson.title.trim() || !lesson.description.trim() || !lesson.content.trim()
    ))
    if (incompleteLessonIndex !== -1) {
      setExpandedLessonIndex(incompleteLessonIndex)
      setError(`Complete the title, description, and content for lesson ${incompleteLessonIndex + 1}.`)
      return
    }
    setSaving(true)
    try {
      const savedCourse = isEditing
        ? await updateInstructorCourse(courseId, course, selectedImage)
        : await createInstructorCourse(course, selectedImage)
      if (!isEditing) {
        setGeneratingQuiz(true)
        try {
          await createInstructorAiQuiz(savedCourse.id, {
            questionCount: quizQuestionCount,
            difficulty: quizDifficulty,
            title: `${savedCourse.title} Quiz`,
            instructions: "Answer each question based on the course lessons.",
          })
          navigate(`/instructor/courses/${savedCourse.id}/assessments`, {
            replace: true,
            state: {
              message: `Course saved. The AI generated a ${quizDifficulty} quiz with ${quizQuestionCount} questions from all lessons.`,
            },
          })
        } catch (quizError) {
          navigate(`/instructor/courses/${savedCourse.id}/assessments`, {
            replace: true,
            state: {
              message: "Course saved, but the AI quiz could not be created.",
              quizGenerationError: quizError.message,
              quizSettings: {
                questionCount: quizQuestionCount,
                difficulty: quizDifficulty,
              },
            },
          })
        }
        return
      }
      navigate("/instructor/courses", {
        replace: true,
        state: { message: `${savedCourse.title} ${course.published ? "saved and published" : "saved as a draft"}.` },
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="grid min-h-[50vh] place-items-center bg-gray-50 dark:bg-gray-950"><LoaderCircle className="h-8 w-8 animate-spin text-violet-700 dark:text-violet-300" aria-label="Loading course" /></div>
  }

  if (isEditing && error && !course.id) {
    return (
      <div className="min-h-full bg-gray-50 px-4 py-10 dark:bg-gray-950">
        <main className="mx-auto max-w-3xl">
          <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>
          <Link to="/instructor/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><ArrowLeft size={16} /> Back to courses</Link>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-[#f3f2fa] dark:bg-gray-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-5 pb-24 sm:px-7 sm:py-7 lg:px-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookOpen className="mt-1 shrink-0 text-violet-700 dark:text-violet-300" size={24} aria-hidden="true" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-950 dark:text-white">
                {isEditing ? "Edit a Course" : "Create a Course"}
              </h1>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                Write a clear course overview and organize your lessons so learners know where to begin.
              </p>
            </div>
          </div>
          <Link to="/instructor/courses" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-600 transition hover:bg-white hover:text-violet-800 dark:text-gray-300 dark:hover:bg-gray-900 dark:hover:text-violet-200">
            <ArrowLeft size={16} aria-hidden="true" /> Back to my courses
          </Link>
        </header>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-xl border border-violet-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-bold text-white">1</span>
              <div><h2 className="font-bold text-gray-900 dark:text-gray-100">Course information</h2><p className="text-xs text-gray-500 dark:text-gray-400">Start with the essentials learners will see.</p></div>
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.95fr)]">
              <div className="space-y-4">
              <label className={labelClass}>Course title
                <input required maxLength={120} value={course.title} onChange={(event) => updateField("title", event.target.value)} placeholder="e.g. Introduction to Web Design" className={inputClass} />
              </label>
              <label className={labelClass}>Course description
                <textarea required maxLength={2000} rows={4} value={course.description} onChange={(event) => updateField("description", event.target.value)} placeholder="What will learners be able to do after completing this course?" className={`${inputClass} resize-y`} />
                <span className="mt-1 block text-right text-xs font-normal text-gray-500">{course.description.length}/2000</span>
              </label>
              </div>
              <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="course-category" className={labelClass}>Category</label>
                  <input id="course-category" list="course-category-options" required maxLength={60} value={course.category} onChange={(event) => updateField("category", event.target.value)} placeholder="Choose or enter a category" className={inputClass} />
                  <datalist id="course-category-options">
                    {categories.map((category) => <option key={category.id} value={category.name} />)}
                  </datalist>
                  <Link to="/instructor/categories" className="mt-1 inline-block text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300">Create or manage categories</Link>
                  {categoryLoadError && <p role="status" className="mt-1 text-xs text-amber-700 dark:text-amber-300">Could not load saved categories: {categoryLoadError}</p>}
                </div>
                <label className={labelClass}>Difficulty level
                  <select value={course.level} onChange={(event) => updateField("level", event.target.value)} className={inputClass}>
                    <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                  </select>
                </label>
              </div>
              <label className={labelClass}>Course price (NPR)
                <input
                  type="number"
                  min="0"
                  max="100000000"
                  step="1"
                  required
                  value={course.priceNpr}
                  onChange={(event) => updateField("priceNpr", event.target.value === "" ? "" : Number(event.target.value))}
                  className={inputClass}
                />
                <span className="mt-1 block text-xs font-normal text-gray-500 dark:text-gray-400">Set to 0 to offer this course for free. Paid courses use the payment gateways configured on the server.</span>
              </label>
              <div>
                <p className={labelClass}>Course cover image <span className="font-normal text-gray-500">(optional, up to 5 MB)</span></p>
                <div className="mt-2 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,0.8fr)]">
                  <label className="group relative flex min-h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/60 px-5 py-6 text-center transition hover:border-violet-400 hover:bg-violet-50 dark:border-violet-900 dark:bg-violet-950/20 dark:hover:bg-violet-950/40">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm dark:bg-gray-900 dark:text-violet-300">
                      <Upload size={20} />
                    </span>
                    <span className="mt-3 text-sm font-bold text-gray-900 dark:text-gray-100">
                      {selectedImage ? "Choose a different image" : "Choose an image file"}
                    </span>
                    <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      JPG, PNG, WebP, or GIF · max 5 MB
                    </span>
                    {selectedImage && (
                      <span className="mt-2 max-w-full truncate text-xs font-medium text-violet-700 dark:text-violet-300">
                        {selectedImage.name}
                      </span>
                    )}
                  </label>
                  <div className="relative flex min-h-44 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-950">
                    {(imagePreviewUrl || course.thumbnailUrl) ? (
                      <>
                        <img
                          src={imagePreviewUrl || getMediaUrl(course.thumbnailUrl)}
                          alt="Course cover preview"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 rounded-md bg-gray-950/70 px-2 py-1 text-[11px] font-semibold text-white">Image preview</span>
                        <button
                          type="button"
                          onClick={removeImage}
                          aria-label="Remove course cover image"
                          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-gray-700 shadow-sm transition hover:bg-red-50 hover:text-red-600"
                        >
                          <X size={16} />
                        </button>
                      </>
                    ) : (
                      <div className="px-4 text-center text-gray-400">
                        <ImagePlus className="mx-auto h-8 w-8" />
                        <p className="mt-2 text-xs">Your cover preview will show here</p>
                      </div>
                    )}
                  </div>
                </div>
                <label className={`${labelClass} mt-4`}>Or use an image URL
                  <input
                    type="url"
                    maxLength={500}
                    value={course.thumbnailUrl || ""}
                    onChange={(event) => {
                      setSelectedImage(null)
                      updateField("thumbnailUrl", event.target.value)
                    }}
                    placeholder="https://example.com/course-image.jpg"
                    className={inputClass}
                  />
                </label>
              </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-violet-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-bold text-white">2</span>
                <div><h2 className="font-bold text-gray-900 dark:text-gray-100">Course curriculum</h2><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Add lesson title, short description, and learning content.</p></div>
              </div>
              <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{course.lessons.length} lessons</span>
            </div>
            <div className="space-y-3">
              {course.lessons.map((lesson, index) => (
                <article key={lesson.id || index} className="overflow-hidden rounded-lg border border-violet-100 bg-white dark:border-gray-800 dark:bg-gray-950/50">
                  <button
                    type="button"
                    aria-expanded={expandedLessonIndex === index}
                    onClick={() => setExpandedLessonIndex((current) => current === index ? -1 : index)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 bg-violet-50/80 px-4 py-2.5 text-left text-sm font-bold text-gray-900 transition hover:bg-violet-100 dark:bg-violet-950/30 dark:text-gray-100 dark:hover:bg-violet-950/50"
                  >
                    <span>Lesson {String(index + 1).padStart(2, "0")}{index === 0 && <span className="ml-2 text-xs font-normal text-violet-700 dark:text-violet-300">(free preview)</span>}</span>
                    <ChevronDown size={16} className={`shrink-0 transition-transform ${expandedLessonIndex === index ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                  {lesson.id && <input type="hidden" name={`lesson-${index}-id`} value={lesson.id} readOnly />}
                  {expandedLessonIndex === index && (
                    <fieldset className="grid gap-4 border-t border-violet-100 p-4 dark:border-gray-800 lg:grid-cols-2 sm:p-5">
                      <legend className="sr-only">Lesson {index + 1} details</legend>
                      <div className="space-y-4">
                        <label className={labelClass}>Lesson title
                          <input required maxLength={120} value={lesson.title} onChange={(event) => updateLesson(index, "title", event.target.value)} placeholder="e.g. Getting started" className={inputClass} />
                        </label>
                        <label className={labelClass}>Short description
                          <input required maxLength={1000} value={lesson.description} onChange={(event) => updateLesson(index, "description", event.target.value)} placeholder="What will this lesson cover?" className={inputClass} />
                        </label>
                        <label className={labelClass}>Lesson content
                          <textarea required maxLength={10000} rows={5} value={lesson.content} onChange={(event) => updateLesson(index, "content", event.target.value)} placeholder="Write the lesson material here. Plain text and paragraphs are supported." className={`${inputClass} resize-y`} />
                          <span className="mt-1 block text-right text-xs font-normal text-gray-500">{lesson.content.length}/10000</span>
                        </label>
                      </div>
                      <div>
                      <label className={labelClass} htmlFor={`lesson-video-${index}`}>Lesson video <span className="font-normal text-gray-500">(optional, max 250 MB)</span></label>
                      <input
                        id={`lesson-video-${index}`}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/ogg"
                        onChange={(event) => handleVideoChange(index, event)}
                        className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-violet-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-violet-800`}
                      />
                      {(lesson.videoFile || lesson.videoUrl) && (
                        <div className="mt-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                          <div className="flex items-center justify-between gap-3">
                            <span className="truncate text-xs font-medium text-gray-600 dark:text-gray-300">
                              {lesson.videoFile?.name || "Uploaded lesson video"}
                            </span>
                            <button type="button" onClick={() => removeLessonVideo(index)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                              Remove video
                            </button>
                          </div>
                          {!lesson.videoFile && lesson.videoUrl && (
                            <video className="mt-3 max-h-56 w-full rounded-lg bg-black" controls src={getMediaUrl(lesson.videoUrl)} />
                          )}
                        </div>
                      )}
                      {course.lessons.length > 1 && <button type="button" onClick={() => removeLesson(index)} className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"><Trash2 size={14} /> Remove lesson</button>}
                      </div>
                    </fieldset>
                  )}
                </article>
              ))}
            </div>
            <button type="button" onClick={addLesson} disabled={course.lessons.length >= 100} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-dashed border-violet-300 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/50"><Plus size={16} /> Add another lesson</button>
          </section>

          {!isEditing && (
            <section className="rounded-xl border border-violet-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-bold text-white">3</span>
                <div>
                  <h2 className="font-bold text-gray-900 dark:text-gray-100">AI-generated quiz</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">After you save the course, AI creates one quiz from all its lessons. You do not need to write questions.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor="quiz-difficulty" className={labelClass}>Quiz difficulty
                  <select
                    id="quiz-difficulty"
                    value={quizDifficulty}
                    onChange={(event) => setQuizDifficulty(event.target.value)}
                    className={inputClass}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </label>
                <label htmlFor="quiz-question-count" className={labelClass}>Number of questions (10–50)
                  <input
                    id="quiz-question-count"
                    type="number"
                    min="10"
                    max="50"
                    step="1"
                    required
                    value={quizQuestionCount}
                    onChange={(event) => setQuizQuestionCount(Number(event.target.value))}
                    className={inputClass}
                  />
                </label>
              </div>
            </section>
          )}

          <section className="sticky bottom-2 z-10 flex flex-col justify-between gap-4 rounded-xl border border-violet-100 bg-white/95 p-4 shadow-lg backdrop-blur dark:border-gray-800 dark:bg-gray-900/95 sm:flex-row sm:items-center sm:p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={course.published} onChange={(event) => updateField("published", event.target.checked)} className="mt-1 h-4 w-4 rounded border-gray-300 text-violet-700 focus:ring-violet-500" />
              <span><span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">Publish this course</span><span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">Published courses are visible in the student catalogue.</span></span>
            </label>
            <div className="flex gap-2">
              <Link to="/instructor/courses" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 sm:flex-none">Cancel</Link>
              <button type="submit" disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none">
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {saving
                  ? generatingQuiz ? "Generating AI quiz…" : "Saving…"
                  : course.published ? "Publish this course" : "Save as draft"}
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  )
}
