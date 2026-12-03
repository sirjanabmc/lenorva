import { useEffect, useRef, useState } from "react"
import { Camera, GraduationCap, LoaderCircle, X } from "lucide-react"
import { addUserRole, getPhotoUrl, updateCurrentUser } from "../lib/auth"
import { getUserRoles } from "../lib/userRoles"

const inputClassName =
  "mt-1.5 h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-violet-900"

export default function ProfileEditor({ user, onClose, onSave }) {
  const [firstName, setFirstName] = useState(user.firstName || "")
  const [lastName, setLastName] = useState(user.lastName || "")
  const [photo, setPhoto] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(getPhotoUrl(user.photoUrl))
  const [errorMessage, setErrorMessage] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isEnablingInstructor, setIsEnablingInstructor] = useState(false)
  const previewObjectUrl = useRef("")

  useEffect(() => {
    return () => {
      if (previewObjectUrl.current) {
        URL.revokeObjectURL(previewObjectUrl.current)
      }
    }
  }, [])

  function handlePhotoChange(event) {
    const selectedPhoto = event.target.files?.[0]
    if (!selectedPhoto) {
      return
    }
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(selectedPhoto.type)) {
      setErrorMessage("Choose a JPEG, PNG, WebP, or GIF image.")
      event.target.value = ""
      return
    }
    if (selectedPhoto.size > 5 * 1024 * 1024) {
      setErrorMessage("Choose an image smaller than 5 MB.")
      event.target.value = ""
      return
    }

    setErrorMessage("")
    if (previewObjectUrl.current) {
      URL.revokeObjectURL(previewObjectUrl.current)
    }
    previewObjectUrl.current = URL.createObjectURL(selectedPhoto)
    setPreviewUrl(previewObjectUrl.current)
    setPhoto(selectedPhoto)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage("")
    setIsSaving(true)
    try {
      const updatedUser = await updateCurrentUser({ firstName, lastName, photo })
      onSave(updatedUser)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to update your profile.")
    } finally {
      setIsSaving(false)
    }
  }

  async function enableInstructorWorkspace() {
    setErrorMessage("")
    setIsEnablingInstructor(true)
    try {
      const updatedUser = await addUserRole("instructor")
      onSave(updatedUser)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to enable the instructor workspace.")
    } finally {
      setIsEnablingInstructor(false)
    }
  }

  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "?"
  const hasInstructorRole = getUserRoles(user).includes("instructor")
  const canEnableInstructorRole = !hasInstructorRole && !getUserRoles(user).includes("admin")

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving && !isEnablingInstructor) {
          onClose()
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-editor-title"
        className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl dark:bg-gray-900 sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="profile-editor-title" className="text-xl font-bold text-gray-900 dark:text-gray-100">
              Edit profile
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Update your name and profile photo.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isEnablingInstructor}
            aria-label="Close profile editor"
            className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-col items-center gap-3">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Profile preview"
                className="h-24 w-24 rounded-full object-cover ring-4 ring-violet-100"
                onError={() => setPreviewUrl("")}
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-violet-100 text-2xl font-semibold text-violet-800 ring-4 ring-violet-50">
                {initials}
              </div>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-200 px-4 py-2 text-sm font-semibold text-violet-800 transition hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/50">
              <Camera size={16} />
              {photo || user.photoUrl ? "Change photo" : "Upload photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
            <p className="text-xs text-gray-500 dark:text-gray-400">JPEG, PNG, WebP, or GIF · up to 5 MB</p>
          </div>

          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="profile-first-name">
            First name
            <input
              id="profile-first-name"
              name="firstName"
              type="text"
              autoComplete="given-name"
              maxLength={60}
              required
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className={inputClassName}
            />
          </label>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="profile-last-name">
            Last name
            <input
              id="profile-last-name"
              name="lastName"
              type="text"
              autoComplete="family-name"
              maxLength={60}
              required
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className={inputClassName}
            />
          </label>

          <p className="break-all text-sm text-gray-500 dark:text-gray-400">{user.emailAddress}</p>
          {canEnableInstructorRole && (
            <section className="rounded-xl border border-violet-100 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/30">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">Want to teach?</h3>
              <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-400">Enable your instructor workspace to create courses, organize categories, and follow student progress.</p>
              <button
                type="button"
                onClick={enableInstructorWorkspace}
                disabled={isEnablingInstructor || isSaving}
                className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-3.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
              >
                {isEnablingInstructor ? <LoaderCircle size={15} className="animate-spin" /> : <GraduationCap size={16} />}
                {isEnablingInstructor ? "Enabling…" : "Enable instructor workspace"}
              </button>
            </section>
          )}
          {errorMessage && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isEnablingInstructor}
              className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isEnablingInstructor}
              className="rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
