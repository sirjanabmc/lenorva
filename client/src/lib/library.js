const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "")

async function request(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("learnova_token")
  let response
  try {
    response = await fetch(`${API_URL}/library${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error("Cannot reach the library server. Make sure the backend is running.")
  }
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.message || "The request could not be completed.")
  return result
}

export async function getLibraryBooks({ search = "", category = "all", admin = false } = {}) {
  const query = new URLSearchParams()
  if (search.trim()) query.set("search", search.trim())
  if (category && category !== "all") query.set("category", category)
  const suffix = query.toString()
  const result = await request(`${admin ? "/admin" : ""}/books${suffix ? `?${suffix}` : ""}`)
  return result.books
}

export async function getLibraryCategories() {
  const result = await request("/categories")
  return result.categories
}

export async function getLibraryDashboard() {
  return request("/dashboard")
}

export async function getLibraryMembers() {
  const result = await request("/members")
  return result.members
}

export async function getLibraryLoans({ status = "all" } = {}) {
  const result = await request(`/loans${status === "all" ? "" : `?status=${encodeURIComponent(status)}`}`)
  return result.loans
}

export async function getMyLibraryLoans() {
  const result = await request("/my-loans")
  return result.loans
}

export async function saveLibraryBook(book, bookId) {
  const result = await request(bookId ? `/books/${bookId}` : "/books", {
    method: bookId ? "PATCH" : "POST",
    body: book,
  })
  return result.book
}

export async function archiveLibraryBook(bookId) {
  return request(`/books/${bookId}`, { method: "DELETE" })
}

export async function createLibraryCategory(category) {
  const result = await request("/categories", { method: "POST", body: category })
  return result.category
}

export async function deleteLibraryCategory(categoryId) {
  return request(`/categories/${categoryId}`, { method: "DELETE" })
}

export async function createLibraryMember(member) {
  const result = await request("/members", { method: "POST", body: member })
  return result.member
}

export async function updateLibraryMemberStatus(memberId, active) {
  const result = await request(`/members/${memberId}/status`, {
    method: "PATCH",
    body: { active },
  })
  return result.member
}

export async function issueLibraryBook({ bookId, memberId, dueDays }) {
  const result = await request("/loans", {
    method: "POST",
    body: { bookId, memberId, dueDays },
  })
  return result.loan
}

export async function returnLibraryBook(loanId) {
  const result = await request(`/loans/${loanId}/return`, { method: "PATCH" })
  return result.loan
}
