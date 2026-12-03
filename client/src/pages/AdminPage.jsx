import { useEffect, useState } from "react"
import { Archive, Box, ClipboardList, Layers3, LoaderCircle, Plus, RefreshCw, Save, ShoppingBag, Users, X } from "lucide-react"
import {
  archiveAdminProduct,
  createAdminCategory,
  getAdminCategories,
  getAdminDashboard,
  getAdminOrders,
  getAdminProducts,
  saveAdminProduct,
  updateAdminOrderStatus,
} from "../lib/commerce"
import { formatNpr } from "../components/commerce/ProductCard"

const emptyProduct = {
  name: "",
  description: "",
  categoryId: "",
  brand: "",
  origin: "South Korea",
  priceNpr: "",
  compareAtPriceNpr: "",
  imageUrl: "",
  stock: "",
  featured: false,
}

const statuses = ["placed", "confirmed", "packed", "out_for_delivery", "delivered", "cancelled"]
const statusNames = {
  placed: "Placed",
  confirmed: "Confirmed",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
}

function ProductForm({ categories, initial, onClose, onSaved }) {
  const [values, setValues] = useState(initial || emptyProduct)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      await saveAdminProduct({
        ...values,
        priceNpr: Number(values.priceNpr),
        compareAtPriceNpr: values.compareAtPriceNpr ? Number(values.compareAtPriceNpr) : null,
        stock: Number(values.stock),
      }, initial?.id)
      onSaved()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const inputClass = "mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:border-gray-700 dark:bg-gray-950"

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-gray-950/60 p-4">
      <form onSubmit={submit} className="my-6 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7 dark:bg-gray-900">
        <div className="flex items-start justify-between"><div><p className="text-xs font-extrabold uppercase tracking-widest text-rose-500">Inventory</p><h2 className="mt-1 text-xl font-black">{initial ? "Edit product" : "Add a product"}</h2></div><button type="button" onClick={onClose} aria-label="Close form" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"><X size={18} /></button></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold sm:col-span-2">Product name<input required maxLength={160} value={values.name} onChange={(event) => change("name", event.target.value)} className={inputClass} /></label>
          <label className="text-xs font-bold sm:col-span-2">Description<textarea required maxLength={4000} rows={3} value={values.description} onChange={(event) => change("description", event.target.value)} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-rose-400 dark:border-gray-700 dark:bg-gray-950" /></label>
          <label className="text-xs font-bold">Category<select required value={values.categoryId} onChange={(event) => change("categoryId", event.target.value)} className={inputClass}><option value="">Select category</option>{categories.filter((category) => category.active !== false).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="text-xs font-bold">Brand<input maxLength={100} value={values.brand} onChange={(event) => change("brand", event.target.value)} className={inputClass} /></label>
          <label className="text-xs font-bold">Origin<input maxLength={100} value={values.origin} onChange={(event) => change("origin", event.target.value)} className={inputClass} /></label>
          <label className="text-xs font-bold">Image URL<input type="url" value={values.imageUrl} onChange={(event) => change("imageUrl", event.target.value)} placeholder="https://…" className={inputClass} /></label>
          <label className="text-xs font-bold">Price (NPR)<input required type="number" min="0" step="1" value={values.priceNpr} onChange={(event) => change("priceNpr", event.target.value)} className={inputClass} /></label>
          <label className="text-xs font-bold">Compare-at price<input type="number" min="0" step="1" value={values.compareAtPriceNpr ?? ""} onChange={(event) => change("compareAtPriceNpr", event.target.value)} className={inputClass} /></label>
          <label className="text-xs font-bold">Stock quantity<input required type="number" min="0" step="1" value={values.stock} onChange={(event) => change("stock", event.target.value)} className={inputClass} /></label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold"><input type="checkbox" checked={Boolean(values.featured)} onChange={(event) => change("featured", event.target.checked)} className="h-4 w-4 accent-rose-500" /> Feature on shop home</label>
        </div>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-gray-200 px-4 text-sm font-bold dark:border-gray-700">Cancel</button><button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-500 px-4 text-sm font-bold text-white disabled:opacity-50">{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}{saving ? "Saving…" : "Save product"}</button></div>
      </form>
    </div>
  )
}

export default function AdminPage() {
  const [dashboard, setDashboard] = useState(null)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [orders, setOrders] = useState([])
  const [productForm, setProductForm] = useState(null)
  const [categoryName, setCategoryName] = useState("")
  const [categoryError, setCategoryError] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getAdminDashboard(), getAdminProducts(), getAdminCategories(), getAdminOrders()])
      .then(([dashboardData, productData, categoryData, orderData]) => {
        if (!active) return
        setDashboard(dashboardData)
        setProducts(productData)
        setCategories(categoryData)
        setOrders(orderData)
        setError("")
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [reload])

  async function addCategory(event) {
    event.preventDefault()
    setCategoryError("")
    try {
      const newCategory = await createAdminCategory({ name: categoryName })
      setCategories((current) => [...current, newCategory].sort((a, b) => a.name.localeCompare(b.name)))
      setCategoryName("")
    } catch (requestError) {
      setCategoryError(requestError.message)
    }
  }

  async function removeProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the shop?`)) return
    setBusy(product.id)
    try {
      await archiveAdminProduct(product.id)
      setProducts((current) => current.filter((item) => item.id !== product.id))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy("")
    }
  }

  async function updateStatus(order, status) {
    setBusy(order.id)
    try {
      const updated = await updateAdminOrderStatus(order.id, status)
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, ...updated, user: item.user } : item))
    } catch (requestError) {
      setError(requestError.message)
      setReload((value) => value + 1)
    } finally {
      setBusy("")
    }
  }

  const summary = dashboard?.summary || { productCount: 0, categoryCount: 0, orderCount: 0, customerCount: 0 }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-rose-500">Ko-Mart control room</p><h1 className="mt-1 text-3xl font-black tracking-tight">Shop management</h1><p className="mt-2 text-sm text-gray-500">Manage products, categories, inventory and customer orders.</p></div>
        <button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1) }} className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm font-bold dark:border-gray-700"><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && <div role="alert" className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><span>{error}</span><button type="button" onClick={() => { setError(""); setLoading(true); setReload((value) => value + 1) }} className="font-bold underline">Retry</button></div>}

      <section aria-label="Shop summary" className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Active products", value: summary.productCount, icon: Box },
          { label: "Categories", value: summary.categoryCount, icon: Layers3 },
          { label: "Total orders", value: summary.orderCount, icon: ClipboardList },
          { label: "Customers", value: summary.customerCount, icon: Users },
        ].map(({ label, value, icon: Icon }) => <article key={label} className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"><span className="grid h-11 w-11 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"><Icon size={20} /></span><div><p className="text-xl font-black">{loading ? "—" : value}</p><p className="text-xs font-semibold text-gray-500">{label}</p></div></article>)}
      </section>

      <section className="mt-8 grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 dark:border-gray-800 sm:p-5"><div><h2 className="font-black">Products & inventory</h2><p className="mt-1 text-xs text-gray-500">Adjust stock and keep the shop up to date.</p></div><button type="button" disabled={!categories.some((item) => item.active !== false)} onClick={() => setProductForm({ ...emptyProduct, categoryId: categories.find((item) => item.active !== false)?.id || "" })} className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white disabled:opacity-50"><Plus size={15} /> Add product</button></div>
          {!categories.length && <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Create a category before adding products.</p>}
          {loading && !products.length ? <div className="p-6 text-sm text-gray-500">Loading inventory…</div> : products.length ? (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {products.map((product) => <article key={product.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-rose-50 dark:bg-gray-800">{product.imageUrl && <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />}</div>
                <div className="min-w-[140px] flex-1"><p className="line-clamp-1 text-sm font-bold">{product.name}</p><p className="mt-1 text-[11px] text-gray-500">{product.category?.name} · {formatNpr(product.priceNpr)}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${product.stock > 5 ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"}`}>{product.stock} in stock</span>
                <div className="flex gap-1"><button type="button" onClick={() => setProductForm({ ...product, categoryId: product.category?.id || "" })} className="rounded-lg px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">Edit</button><button type="button" disabled={busy === product.id} onClick={() => removeProduct(product)} aria-label={`Archive ${product.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/30"><Archive size={15} /></button></div>
              </article>)}
            </div>
          ) : !error && <div className="p-8 text-center text-sm text-gray-500"><ShoppingBag className="mx-auto mb-2 text-rose-400" />No products yet. Add categories and products to publish the shop.</div>}
        </div>

        <aside className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <h2 className="font-black">Categories</h2>
          <p className="mt-1 text-xs text-gray-500">Organize products for browsing.</p>
          <div className="mt-4 flex flex-wrap gap-2">{categories.map((category) => <span key={category.id} className={`rounded-full px-3 py-1.5 text-xs font-bold ${category.active === false ? "bg-gray-100 text-gray-400 line-through dark:bg-gray-800" : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"}`}>{category.name}</span>)}</div>
          <form onSubmit={addCategory} className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
            <label htmlFor="new-shop-category" className="text-xs font-bold">Add category</label>
            <div className="mt-2 flex gap-2"><input id="new-shop-category" required maxLength={80} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Korean skincare" className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-xs outline-none focus:border-rose-400 dark:border-gray-700 dark:bg-gray-950" /><button type="submit" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gray-950 text-white hover:bg-rose-600 dark:bg-white dark:text-gray-950"><Plus size={16} /></button></div>
            {categoryError && <p role="alert" className="mt-2 text-xs text-red-600">{categoryError}</p>}
          </form>
        </aside>
      </section>

      <section className="mt-8 rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="border-b border-gray-100 p-4 dark:border-gray-800 sm:p-5"><h2 className="font-black">Customer orders</h2><p className="mt-1 text-xs text-gray-500">Update each order as it moves through fulfillment.</p></div>
        {loading && !orders.length ? <p className="p-5 text-sm text-gray-500">Loading orders…</p> : orders.length ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {orders.map((order) => <article key={order.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              <div className="min-w-[140px] flex-1"><p className="font-mono text-xs font-bold text-rose-600">{order.orderNumber}</p><p className="mt-1 text-xs font-semibold">{order.user?.name || "Customer"} · {order.delivery.city}</p><p className="mt-1 text-[11px] text-gray-500">{order.items.length} products · {formatNpr(order.totalNpr)} · COD</p></div>
              <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Status<select value={order.status} disabled={busy === order.id || ["delivered", "cancelled"].includes(order.status)} onChange={(event) => updateStatus(order, event.target.value)} className="ml-2 h-9 rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold normal-case tracking-normal text-gray-800 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100">{statuses.map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}</select></label>
            </article>)}
          </div>
        ) : !error && <p className="p-8 text-center text-sm text-gray-500">No customer orders yet.</p>}
      </section>
      {productForm && <ProductForm categories={categories} initial={productForm} onClose={() => setProductForm(null)} onSaved={() => { setProductForm(null); setLoading(true); setReload((value) => value + 1) }} />}
    </main>
  )
}
