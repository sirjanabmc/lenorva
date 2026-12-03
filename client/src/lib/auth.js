const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"
const TOKEN_KEY = "learnova_token"
const USER_KEY = "learnova_user"
const requestTimeoutMs = 90_000
const pendingLoginVerifications = new Map()

export function getAuthErrorMessage(error, fallback) {
  if (typeof error === "string" && error.trim()) {
    return error
  }
  if (error && typeof error === "object") {
    if (typeof error.message === "string" && error.message.trim()) {
      return error.message
    }
    if (typeof error.data?.message === "string" && error.data.message.trim()) {
      return error.data.message
    }
  }
  return fallback
}

async function request(path, options = {}) {
  const { token, ...fetchOptions } = options
  let response
  const isFormData = fetchOptions.body instanceof FormData
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs)
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        ...(!isFormData ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
      body: fetchOptions.body
        ? isFormData ? fetchOptions.body : JSON.stringify(fetchOptions.body)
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

export function saveAuthSession({ token, user }) {
  if (!token || !user) {
    throw new Error("The server returned an invalid sign-in response.")
  }
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export async function registerAccount(account) {
  const result = await request("/auth/register", {
    method: "POST",
    body: account,
  })
  clearSession()
  return result
}

export async function loginAccount(credentials) {
  const result = await request("/auth/login", {
    method: "POST",
    body: credentials,
  })
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("The server returned an invalid sign-in response. Please try again.")
  }
  if (result.requiresEmailVerification) {
    clearSession()
    return result
  }
  saveAuthSession(result)
  return result.user
}

export async function addUserRole(role) {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) {
    throw new Error("Please sign in to update your roles.")
  }

  const result = await request("/auth/me/roles", {
    method: "POST",
    token,
    body: { role },
  })
  localStorage.setItem(USER_KEY, JSON.stringify(result.user))
  return result.user
}

export async function requestPasswordReset(emailAddress) {
  return request("/auth/forgot-password", {
    method: "POST",
    body: { emailAddress },
  })
}

export async function verifyEmailAddress({ emailAddress, token }) {
  return request("/auth/verify-email", {
    method: "POST",
    body: { emailAddress, token },
  })
}

export function confirmEmailLogin({ emailAddress, token }) {
  const pendingVerification = pendingLoginVerifications.get(token)
  if (pendingVerification) return pendingVerification

  const verification = request("/auth/verify-login", {
    method: "POST",
    body: { emailAddress, token },
  }).then((result) => {
    saveAuthSession(result)
    return result.user
  })
  pendingLoginVerifications.set(token, verification)
  verification.then(
    () => pendingLoginVerifications.delete(token),
    () => pendingLoginVerifications.delete(token)
  )
  return verification
}

export async function resendEmailVerification(emailAddress) {
  return request("/auth/resend-verification", {
    method: "POST",
    body: { emailAddress },
  })
}

export async function resetPassword({ emailAddress, token, password }) {
  return request("/auth/reset-password", {
    method: "POST",
    body: { emailAddress, token, password },
  })
}

export async function getCurrentUser() {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) {
    return null
  }

  const result = await request("/auth/me", { token })
  localStorage.setItem(USER_KEY, JSON.stringify(result.user))
  return result.user
}

export async function updateCurrentUser(profile) {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) {
    throw new Error("Please sign in to update your profile.")
  }

  const body = new FormData()
  body.append("firstName", profile.firstName)
  body.append("lastName", profile.lastName)
  if (profile.photo) {
    body.append("photo", profile.photo)
  }

  const result = await request("/auth/me", {
    method: "PATCH",
    token,
    body,
  })
  localStorage.setItem(USER_KEY, JSON.stringify(result.user))
  return result.user
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getPhotoUrl(photoUrl) {
  if (!photoUrl) {
    return ""
  }
  if (/^https?:\/\//i.test(photoUrl)) {
    return photoUrl
  }
  const serverOrigin = new URL(API_URL, window.location.origin).origin
  return `${serverOrigin}${photoUrl.startsWith("/") ? "" : "/"}${photoUrl}`
}
