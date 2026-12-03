const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

export function getMediaUrl(mediaUrl) {
  if (!mediaUrl) return ""
  if (/^https?:\/\//i.test(mediaUrl)) return mediaUrl
  const serverOrigin = new URL(API_URL, window.location.origin).origin
  return `${serverOrigin}${mediaUrl.startsWith("/") ? "" : "/"}${mediaUrl}`
}
