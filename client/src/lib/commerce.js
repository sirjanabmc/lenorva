const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "")

async function request(path, { method = "GET", body } = {}) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 15000)
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(localStorage.getItem("learnova_token")
          ? { Authorization: `Bearer ${localStorage.getItem("learnova_token")}` }
          : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The server is taking too long to respond. Please try again.")
    }
    throw new Error("Cannot reach the shop server. Please try again.")
  } finally {
    window.clearTimeout(timeout)
  }
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.message || "The request could not be completed.")
  return result
}

export async function getProducts({ search = "", category = "all", sort = "featured" } = {}) {
  const query = new URLSearchParams()
  if (search.trim()) query.set("search", search.trim())
  if (category && category !== "all") query.set("category", category)
  if (sort) query.set("sort", sort)
  const result = await request(`/shop/products${query.size ? `?${query}` : ""}`)
  return result
}

export async function getProduct(productId) {
  const result = await request(`/shop/products/${encodeURIComponent(productId)}`)
  return result.product
}

export async function createOrder({ items, delivery }) {
  const result = await request("/orders", { method: "POST", body: { items, delivery } })
  return result.order
}

export async function getMyOrders() {
  const result = await request("/orders")
  return result.orders
}

export async function getAdminDashboard() {
  return request("/admin/dashboard")
}

export async function getAdminInstructors() {
  const result = await request("/admin/instructors")
  return result.instructors
}

export async function deleteAdminInstructor(instructorId) {
  return request(`/admin/instructors/${encodeURIComponent(instructorId)}`, { method: "DELETE" })
}

export async function getAdminProducts() {
  const result = await request("/admin/products")
  return result.products
}

export async function saveAdminProduct(product, productId) {
  const result = await request(productId ? `/admin/products/${productId}` : "/admin/products", {
    method: productId ? "PATCH" : "POST",
    body: product,
  })
  return result.product
}

export async function archiveAdminProduct(productId) {
  return request(`/admin/products/${productId}`, { method: "DELETE" })
}

export async function getAdminCategories() {
  const result = await request("/admin/categories")
  return result.categories
}

export async function createAdminCategory(category) {
  const result = await request("/admin/categories", { method: "POST", body: category })
  return result.category
}

export async function getAdminOrders() {
  const result = await request("/admin/orders")
  return result.orders
}

export async function updateAdminOrderStatus(orderId, status) {
  const result = await request(`/admin/orders/${orderId}/status`, {
    method: "PATCH",
    body: { status },
  })
  return result.order
}
