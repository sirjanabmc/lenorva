import { useEffect, useMemo, useState } from "react"
import { Archive, BookOpen, LoaderCircle, Plus, Search, Trash2, Users } from "lucide-react"
import { useLocation } from "react-router-dom"
import PageHeading from "../components/student/PageHeading"
import {
  archiveLibraryBook,
  createLibraryCategory,
  createLibraryMember,
  deleteLibraryCategory,
  getLibraryBooks,
  getLibraryCategories,
  getLibraryLoans,
  getLibraryMembers,
  getMyLibraryLoans,
  issueLibraryBook,
  returnLibraryBook,
  saveLibraryBook,
  updateLibraryMemberStatus,
} from "../lib/library"

const panelClass = "rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900"
const inputClass = "h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
const primaryButton = "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"

function BookForm({ initial, categories, onClose, onSaved }) {
  const [values, setValues] = useState(initial || {
    title: "", author: "", isbn: "", description: "", coverUrl: "", categoryId: "", totalCopies: 1,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  function change(field, value) { setValues((current) => ({ ...current, [field]: value })) }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      await saveLibraryBook({ ...values, totalCopies: Number(values.totalCopies) }, initial?.id)
      onSaved()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-gray-950/60 p-4">
      <form onSubmit={submit} className="my-6 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:bg-gray-900 sm:p-7">
        <h2 className="text-xl font-black">{initial ? "Edit book" : "Add a book"}</h2>
        <p className="mt-1 text-sm text-gray-500">Enter the catalogue information and available copy count.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold sm:col-span-2">Title<input required maxLength={200} value={values.title} onChange={(event) => change("title", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          <label className="text-xs font-bold">Author<input required maxLength={120} value={values.author} onChange={(event) => change("author", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          <label className="text-xs font-bold">ISBN<input maxLength={32} value={values.isbn} onChange={(event) => change("isbn", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          <label className="text-xs font-bold">Category<select required value={values.categoryId} onChange={(event) => change("categoryId", event.target.value)} className={`${inputClass} mt-1.5`}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="text-xs font-bold">Total copies<input required type="number" min="0" step="1" value={values.totalCopies} onChange={(event) => change("totalCopies", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
          <label className="text-xs font-bold sm:col-span-2">Cover image URL<input type="url" value={values.coverUrl} onChange={(event) => change("coverUrl", event.target.value)} placeholder="https://…" className={`${inputClass} mt-1.5`} /></label>
          <label className="text-xs font-bold sm:col-span-2">Description<textarea maxLength={3000} rows={3} value={values.description} onChange={(event) => change("description", event.target.value)} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950" /></label>
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-xl border border-gray-200 px-4 text-sm font-bold dark:border-gray-700">Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton}>{saving && <LoaderCircle size={15} className="animate-spin" />}{saving ? "Saving…" : "Save book"}</button>
        </div>
      </form>
    </div>
  )
}

function StatusPill({ children, tone = "green" }) {
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone === "red" ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : tone === "gray" ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" : "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"}`}>{children}</span>
}

export default function LibraryPage() {
  const { pathname } = useLocation()
  const section = pathname.split("/").filter(Boolean).pop()
  const isAdmin = pathname.startsWith("/instructor/")
  const isMemberLoans = !isAdmin && section === "loans"
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [members, setMembers] = useState([])
  const [loans, setLoans] = useState([])
  const [bookForm, setBookForm] = useState(null)
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [categoryName, setCategoryName] = useState("")
  const [categoryDescription, setCategoryDescription] = useState("")
  const [memberForm, setMemberForm] = useState({ firstName: "", lastName: "", emailAddress: "", password: "" })
  const [issueForm, setIssueForm] = useState({ bookId: "", memberId: "", dueDays: 14 })
  const [loanStatus, setLoanStatus] = useState("issued")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError("")
      try {
        if (section === "books") {
          const [bookList, categoryList] = await Promise.all([
            getLibraryBooks({ admin: true }),
            getLibraryCategories(),
          ])
          if (active) { setBooks(bookList); setCategories(categoryList) }
        } else if (section === "categories") {
          const [categoryList, bookList] = await Promise.all([getLibraryCategories(), getLibraryBooks({ admin: true })])
          if (active) { setCategories(categoryList); setBooks(bookList) }
        } else if (section === "members") {
          const memberList = await getLibraryMembers()
          if (active) setMembers(memberList)
        } else if (section === "loans" && isAdmin) {
          const [loanList, bookList, memberList] = await Promise.all([
            getLibraryLoans({ status: loanStatus }),
            getLibraryBooks({ admin: true }),
            getLibraryMembers(),
          ])
          if (active) { setLoans(loanList); setBooks(bookList); setMembers(memberList) }
        } else if (isMemberLoans) {
          const loanList = await getMyLibraryLoans()
          if (active) setLoans(loanList)
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [section, isAdmin, isMemberLoans, loanStatus, reload])

  useEffect(() => {
    if (section !== "catalog") return undefined
    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError("")
      try {
        const [bookList, categoryList] = await Promise.all([
          getLibraryBooks({ search, category: categoryFilter }),
          getLibraryCategories(),
        ])
        if (active) { setBooks(bookList); setCategories(categoryList) }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }, search ? 250 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [section, search, categoryFilter, reload])

  async function runAction(action, successMessage) {
    setBusy("action")
    setError("")
    setNotice("")
    try {
      await action()
      setNotice(successMessage)
      setReload((value) => value + 1)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy("")
    }
  }

  const activeMembers = useMemo(() => members.filter((member) => member.active), [members])

  let header
  if (section === "books") header = ["Collection", "Book management", "Add titles, update catalogue details, and keep copy counts accurate."]
  else if (section === "categories") header = ["Collection", "Categories & genres", "Organize the catalogue by subject and genre."]
  else if (section === "members") header = ["People", "Member management", "Create member accounts and manage library access."]
  else if (section === "loans" && isAdmin) header = ["Circulation", "Issue & return books", "Issue books to members, set due dates, and record returns."]
  else if (isMemberLoans) header = ["My library", "My borrowed books", "Check due dates and your borrowing history."]
  else header = ["Discover", "Search the catalogue", "Find a book by title, author, ISBN, or category."]

  return (
    <div>
      <PageHeading eyebrow={`LEARNOVA · ${header[0].toUpperCase()}`} title={header[1]} description={header[2]}>
        {section === "books" && isAdmin && (
          <button type="button" onClick={() => setBookForm({ categoryId: categories[0]?.id || "", totalCopies: 1 })} disabled={!categories.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-violet-800 shadow-sm transition hover:bg-violet-50 disabled:opacity-50"><Plus size={16} /> Add book</button>
        )}
      </PageHeading>

      {error && <div role="alert" className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><span>{error}</span><button type="button" onClick={() => setReload((value) => value + 1)} className="font-bold underline">Retry</button></div>}
      {notice && <p role="status" className="mt-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-800 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-200">{notice}</p>}
      {loading && <div role="status" className="mt-6 flex items-center gap-2 text-sm text-gray-500"><LoaderCircle size={17} className="animate-spin" />Loading library data…</div>}

      {section === "catalog" && (
        <>
          <section className={`${panelClass} mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_220px]`}>
            <label className="relative block"><span className="sr-only">Search books</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, author, or ISBN…" className={`${inputClass} pl-10`} /></label>
            <label className="sr-only" htmlFor="book-category-filter">Filter by category</label>
            <select id="book-category-filter" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={inputClass}><option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
          </section>
          <section aria-label="Book search results" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {books.map((book) => (
              <article key={book.id} className={`${panelClass} overflow-hidden`}>
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-violet-50 to-indigo-100 dark:from-violet-950/40 dark:to-gray-800">
                  {book.coverUrl ? <img src={book.coverUrl} alt={`Cover of ${book.title}`} className="h-full w-full object-cover" /> : <BookOpen size={42} className="text-violet-700/60 dark:text-violet-300/70" />}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3"><h2 className="line-clamp-2 text-lg font-black">{book.title}</h2><StatusPill tone={book.availableCopies ? "green" : "red"}>{book.availableCopies ? `${book.availableCopies} available` : "Unavailable"}</StatusPill></div>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">by {book.author}</p>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">{book.category?.name || "Uncategorized"}</p>
                  {book.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-gray-500">{book.description}</p>}
                  {book.isbn && <p className="mt-3 text-xs text-gray-400">ISBN: {book.isbn}</p>}
                </div>
              </article>
            ))}
          </section>
          {!loading && !books.length && !error && <div className={`${panelClass} mt-5 p-10 text-center`}>
            <BookOpen className="mx-auto text-violet-600" size={30} />
            <p className="mt-3 font-bold">No books found</p>
            <p className="mt-1 text-sm text-gray-500">{search || categoryFilter !== "all" ? "Try a different search or category." : "The library catalogue is empty. Please ask the librarian to add books."}</p>
          </div>}
        </>
      )}

      {section === "books" && isAdmin && (
        <section className={`${panelClass} mt-6`}>
          {!categories.length && <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Create a category before adding books.</p>}
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {books.map((book) => <article key={book.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">{book.coverUrl ? <img src={book.coverUrl} alt="" className="h-full w-full object-cover" /> : <BookOpen size={20} />}</div>
              <div className="min-w-[150px] flex-1"><p className="font-bold">{book.title}</p><p className="mt-1 text-xs text-gray-500">{book.author} · {book.category?.name}{book.isbn ? ` · ISBN ${book.isbn}` : ""}</p></div>
              <StatusPill tone={book.availableCopies ? "green" : "red"}>{book.availableCopies}/{book.totalCopies} available</StatusPill>
              <div className="flex gap-1"><button type="button" onClick={() => setBookForm({ ...book, categoryId: book.category?.id || "" })} className="rounded-lg px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/30">Edit</button><button type="button" aria-label={`Archive ${book.title}`} onClick={() => window.confirm(`Archive "${book.title}"?`) && runAction(() => archiveLibraryBook(book.id), "Book archived.")} className="grid h-9 w-9 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"><Archive size={16} /></button></div>
            </article>)}
          </div>
          {!loading && !books.length && !error && <p className="p-10 text-center text-sm text-gray-500">No books have been added to the library yet.</p>}
        </section>
      )}

      {section === "categories" && isAdmin && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
          <section className={panelClass}>
            <div className="border-b border-gray-100 p-4 dark:border-gray-800"><h2 className="font-black">Book categories</h2></div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {categories.map((category) => <article key={category.id} className="flex items-center gap-3 p-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><BookOpen size={18} /></span>
                <div className="min-w-0 flex-1"><p className="font-bold">{category.name}</p><p className="text-xs text-gray-500">{category.description || "No description"}</p></div>
                <button type="button" aria-label={`Delete ${category.name}`} onClick={() => window.confirm(`Delete category "${category.name}"?`) && runAction(() => deleteLibraryCategory(category.id), "Category deleted.")} className="grid h-9 w-9 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"><Trash2 size={16} /></button>
              </article>)}
              {!loading && !categories.length && <p className="p-8 text-center text-sm text-gray-500">No categories yet.</p>}
            </div>
          </section>
          <form onSubmit={(event) => {
            event.preventDefault()
            runAction(async () => {
              await createLibraryCategory({ name: categoryName, description: categoryDescription })
              setCategoryName("")
              setCategoryDescription("")
            }, "Category added.")
          }} className={`${panelClass} p-5`}>
            <h2 className="font-black">Add category</h2>
            <label className="mt-4 block text-xs font-bold">Name<input required maxLength={80} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} className={`${inputClass} mt-1.5`} placeholder="e.g. History" /></label>
            <label className="mt-3 block text-xs font-bold">Description<textarea maxLength={300} rows={3} value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950" placeholder="Optional description" /></label>
            <button type="submit" disabled={busy === "action"} className={`${primaryButton} mt-4 w-full`}><Plus size={15} />Add category</button>
          </form>
        </div>
      )}

      {section === "members" && isAdmin && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_360px]">
          <section className={`${panelClass} overflow-hidden`}>
            <div className="border-b border-gray-100 p-4 dark:border-gray-800"><h2 className="font-black">Library members <span className="ml-1 text-sm font-semibold text-gray-400">{members.length}</span></h2></div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {members.map((member) => <article key={member.id} className="flex flex-wrap items-center gap-3 p-4">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-violet-50 font-bold text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">{member.firstName?.charAt(0)}{member.lastName?.charAt(0)}</span>
                <div className="min-w-[150px] flex-1"><p className="font-bold">{member.firstName} {member.lastName}</p><p className="text-xs text-gray-500">{member.emailAddress}</p></div>
                <StatusPill tone={member.active ? "green" : "gray"}>{member.active ? "Active" : "Deactivated"}</StatusPill>
                <button type="button" disabled={busy === member.id} onClick={() => runAction(async () => {
                  const updated = await updateLibraryMemberStatus(member.id, !member.active)
                  setMembers((current) => current.map((item) => item.id === member.id ? updated : item))
                }, member.active ? "Member access deactivated." : "Member access restored.")} className="rounded-lg px-3 py-2 text-xs font-bold text-violet-700 hover:bg-violet-50 disabled:opacity-50 dark:text-violet-300 dark:hover:bg-violet-950/30">{member.active ? "Deactivate" : "Activate"}</button>
              </article>)}
              {!loading && !members.length && <p className="p-8 text-center text-sm text-gray-500">No members found.</p>}
            </div>
          </section>
          <form onSubmit={(event) => {
            event.preventDefault()
            runAction(async () => {
              await createLibraryMember(memberForm)
              setMemberForm({ firstName: "", lastName: "", emailAddress: "", password: "" })
            }, "Member account created.")
          }} className={`${panelClass} p-5`}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><Users size={19} /></span>
            <h2 className="mt-3 font-black">Add a member</h2>
            <p className="mt-1 text-xs leading-5 text-gray-500">Set a temporary password and share it securely with the member.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <label className="text-xs font-bold">First name<input required maxLength={60} value={memberForm.firstName} onChange={(event) => setMemberForm((current) => ({ ...current, firstName: event.target.value }))} className={`${inputClass} mt-1.5`} /></label>
              <label className="text-xs font-bold">Last name<input required maxLength={60} value={memberForm.lastName} onChange={(event) => setMemberForm((current) => ({ ...current, lastName: event.target.value }))} className={`${inputClass} mt-1.5`} /></label>
              <label className="text-xs font-bold sm:col-span-2 lg:col-span-1">Email<input required type="email" value={memberForm.emailAddress} onChange={(event) => setMemberForm((current) => ({ ...current, emailAddress: event.target.value }))} className={`${inputClass} mt-1.5`} /></label>
              <label className="text-xs font-bold sm:col-span-2 lg:col-span-1">Temporary password<input required minLength={8} type="password" value={memberForm.password} onChange={(event) => setMemberForm((current) => ({ ...current, password: event.target.value }))} className={`${inputClass} mt-1.5`} /></label>
            </div>
            <button type="submit" disabled={busy === "action"} className={`${primaryButton} mt-4 w-full`}><Plus size={15} />Create member</button>
          </form>
        </div>
      )}

      {section === "loans" && isAdmin && (
        <>
          <section className={`${panelClass} mt-6 p-5`}>
            <h2 className="font-black">Issue a book</h2>
            <form onSubmit={(event) => {
              event.preventDefault()
              runAction(async () => {
                await issueLibraryBook(issueForm)
                setIssueForm((current) => ({ ...current, bookId: "", memberId: "" }))
              }, "Book issued successfully.")
            }} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_140px_auto]">
              <label className="text-xs font-bold">Available book<select required value={issueForm.bookId} onChange={(event) => setIssueForm((current) => ({ ...current, bookId: event.target.value }))} className={`${inputClass} mt-1.5`}><option value="">Choose a book</option>{books.filter((book) => book.active && book.availableCopies > 0).map((book) => <option key={book.id} value={book.id}>{book.title} ({book.availableCopies} available)</option>)}</select></label>
              <label className="text-xs font-bold">Active member<select required value={issueForm.memberId} onChange={(event) => setIssueForm((current) => ({ ...current, memberId: event.target.value }))} className={`${inputClass} mt-1.5`}><option value="">Choose a member</option>{activeMembers.map((member) => <option key={member.id} value={member.id}>{member.firstName} {member.lastName} · {member.emailAddress}</option>)}</select></label>
              <label className="text-xs font-bold">Loan period (days)<input required type="number" min="1" max="60" value={issueForm.dueDays} onChange={(event) => setIssueForm((current) => ({ ...current, dueDays: Number(event.target.value) }))} className={`${inputClass} mt-1.5`} /></label>
              <button type="submit" disabled={busy === "action" || !books.some((book) => book.availableCopies > 0) || !activeMembers.length} className={`${primaryButton} self-end`}>{busy === "action" ? "Issuing…" : "Issue book"}</button>
            </form>
          </section>
          <section className={`${panelClass} mt-5 overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
              <div><h2 className="font-black">Circulation history</h2><p className="mt-1 text-xs text-gray-500">Manage active loans or review returns.</p></div>
              <select aria-label="Filter loans by status" value={loanStatus} onChange={(event) => setLoanStatus(event.target.value)} className={`${inputClass} w-auto`}><option value="issued">Currently issued</option><option value="returned">Returned</option><option value="all">All records</option></select>
            </div>
            <LoanTable loans={loans} isAdmin onReturn={(loan) => runAction(() => returnLibraryBook(loan.id), "Book return recorded.")} busy={busy} loading={loading} />
          </section>
        </>
      )}

      {isMemberLoans && <section className={`${panelClass} mt-6 overflow-hidden`}><LoanTable loans={loans} loading={loading} /></section>}

      {bookForm && <BookForm initial={bookForm.id ? bookForm : null} categories={categories} onClose={() => setBookForm(null)} onSaved={() => { setBookForm(null); setReload((value) => value + 1) }} />}
    </div>
  )
}

function LoanTable({ loans, isAdmin = false, onReturn, busy, loading }) {
  if (!loans.length && !loading) return <p className="p-10 text-center text-sm text-gray-500">No borrowing records to show.</p>
  return (
    <div className="divide-y divide-gray-100 dark:divide-gray-800">
      {loans.map((loan) => {
        const overdue = loan.status === "issued" && new Date(loan.dueAt) < new Date()
        return (
          <article key={loan.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><BookOpen size={18} /></span>
            <div className="min-w-[150px] flex-1">
              <p className="font-bold">{loan.book?.title || "Book no longer available"}</p>
              <p className="mt-1 text-xs text-gray-500">{isAdmin ? `${loan.member?.firstName || ""} ${loan.member?.lastName || ""} · ${loan.member?.emailAddress || ""}` : `Issued ${new Date(loan.issuedAt).toLocaleDateString()}`}</p>
            </div>
            <div className="text-xs text-gray-500">Due {new Date(loan.dueAt).toLocaleDateString()}</div>
            <StatusPill tone={loan.status === "returned" ? "gray" : overdue ? "red" : "green"}>{loan.status === "returned" ? `Returned ${new Date(loan.returnedAt).toLocaleDateString()}` : overdue ? "Overdue" : "Issued"}</StatusPill>
            {isAdmin && loan.status === "issued" && <button type="button" disabled={busy === "action"} onClick={() => onReturn(loan)} className="h-9 rounded-lg border border-violet-200 px-3 text-xs font-bold text-violet-800 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-900 dark:text-violet-300 dark:hover:bg-violet-950/30">Mark returned</button>}
          </article>
        )
      })}
    </div>
  )
}
