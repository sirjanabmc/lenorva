import { useEffect, useState } from "react"
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Printer,
  X,
} from "lucide-react"
import { useOutletContext } from "react-router-dom"
import EmptyState from "../components/student/EmptyState"
import PageHeading from "../components/student/PageHeading"
import { getStudentCertificates } from "../lib/student"

function dateLabel(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value))
}

function fullDateLabel(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value))
}

function CertificatePrintView({ certificate, user, onClose }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  function handleCopyCode() {
    navigator.clipboard.writeText(certificate.certificateCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Student Name"

  // LinkedIn Add to Profile URL Generator
  // https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=...&organizationName=Learnova&issueYear=...&issueMonth=...&certId=...
  const completedDate = new Date(certificate.completedAt)
  const issueYear = completedDate.getFullYear()
  const issueMonth = completedDate.getMonth() + 1

  const linkedInAddUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    certificate.courseTitle
  )}&organizationName=${encodeURIComponent(
    "Learnova"
  )}&issueYear=${issueYear}&issueMonth=${issueMonth}&certId=${encodeURIComponent(
    certificate.certificateCode
  )}`

  // QR Code URL (using a reliable free public QR API for the certificate code/verification link)
  const verifyUrl = `${window.location.origin}/verify/${certificate.certificateCode}`
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(
    verifyUrl
  )}`

  return (
    <div
      onClick={onClose}
      className="certificate-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl"
      >
        {/* Top Floating Toolbar */}
        <div className="certificate-actions mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-slate-900/90 px-4 py-2.5 text-white shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <BadgeCheck size={16} className="text-amber-400" />
            <span>Official Verified Credential</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Add to LinkedIn Button */}
            <a
              href={linkedInAddUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A66C2] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#095196]"
            >
              <span>Add to LinkedIn</span>
              <ExternalLink size={13} />
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 active:scale-95"
            >
              <Printer size={15} />
              Print / PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <article
          className="print-certificate relative aspect-[1.414/1] overflow-hidden bg-[#fffefa] p-3 text-slate-900 shadow-2xl sm:p-5"
          style={{
            backgroundImage:
              "radial-gradient(circle at 12% 18%, rgba(56,189,248,.12) 0, transparent 18%), radial-gradient(circle at 88% 82%, rgba(56,189,248,.12) 0, transparent 18%)",
          }}
        >
          <div className="relative h-full border-[5px] border-[#cde9ee] p-1.5">
            <div className="relative h-full border border-[#79aeb8] bg-white/95 px-5 py-5 text-center sm:px-10 sm:py-7">
              <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(135deg,#89c6cf_1px,transparent_1px)] [background-size:18px_18px]" />

              <div className="relative z-10 flex h-full flex-col">
                <header className="flex items-start justify-between text-left">
                  <div className="flex items-center gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-full border-2 border-[#17718a] bg-[#eefafb] text-[#17718a]">
                      <Award size={25} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.14em] text-slate-700 sm:text-xs">LEARNOVA LEARNING CENTER</p>
                      <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">Digital Education & Professional Training</p>
                    </div>
                  </div>
                  <div className="hidden items-center gap-2 rounded-full border border-[#93cbd5] bg-[#eefafb] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[#17718a] sm:flex">
                    <BadgeCheck size={14} />
                    Verified credential
                  </div>
                </header>

                <div className="mt-3 flex-1">
                  <h2 className="font-serif text-3xl font-bold tracking-[0.06em] text-[#167b92] sm:text-5xl">CERTIFICATE</h2>
                  <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.32em] text-slate-500 sm:text-xs">of achievement</p>

                  <p className="mt-5 text-[9px] font-medium uppercase tracking-[0.16em] text-slate-500 sm:text-xs">This certificate is proudly awarded to</p>
                  <p className="mx-auto mt-1 max-w-xl border-b border-slate-400 px-4 pb-1 font-serif text-3xl font-bold text-[#172a55] sm:text-5xl">{fullName}</p>
                  <p className="mt-4 text-[9px] text-slate-600 sm:text-xs">for successfully completing the online course</p>
                  <p className="mx-auto mt-1 max-w-2xl text-lg font-bold leading-tight text-[#172a55] sm:text-2xl">{certificate.courseTitle}</p>

                  <div className="mx-auto mt-5 grid max-w-2xl grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-left">
                    <div className="pr-4">
                      <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">Date of issue</p>
                      <p className="mt-1 text-[10px] font-bold text-slate-700 sm:text-xs">{fullDateLabel(certificate.completedAt)}</p>
                    </div>
                    <div className="pl-4">
                      <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">Learning outcome</p>
                      <p className="mt-1 text-[10px] font-bold text-slate-700 sm:text-xs">Course completed successfully</p>
                    </div>
                  </div>
                </div>

                <footer className="grid grid-cols-[1fr_auto_1fr] items-end gap-4 border-t border-slate-200 pt-3">
                  <div className="text-left">
                    <div className="h-px w-28 bg-slate-400" />
                    <p className="mt-1 text-[9px] font-bold text-slate-700">Learnova</p>
                    <p className="text-[7px] uppercase tracking-wider text-slate-400">Director of Learning</p>
                  </div>
                  <div className="flex flex-col items-center">
                    <img src={qrCodeUrl} alt="Verification QR code" className="h-14 w-14 border border-slate-200 bg-white p-1" />
                    <span className="mt-1 text-[7px] font-bold uppercase tracking-wider text-slate-400">Scan to verify</span>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <span className="font-mono text-[8px] font-bold text-slate-700 sm:text-[10px]">{certificate.certificateCode}</span>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        title="Copy credential ID"
                        className="certificate-actions rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-violet-700"
                      >
                        {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      </button>
                    </div>
                    <div className="mt-1 h-px w-28 bg-slate-400 ml-auto" />
                    <p className="mt-1 text-[7px] uppercase tracking-wider text-slate-400">Certificate ID</p>
                  </div>
                </footer>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}

function CertificatesSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="animate-pulse overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="h-44 bg-slate-100 dark:bg-slate-800/70" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-5 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="pt-3">
              <div className="h-10 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function StudentCertificates() {
  const { user } = useOutletContext()
  const [certificates, setCertificates] = useState([])
  const [selectedCertificate, setSelectedCertificate] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  const studentName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Student"

  useEffect(() => {
    let active = true
    getStudentCertificates()
      .then((result) => {
        if (active) {
          setCertificates(result)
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
  }, [reloadKey])

  function retryCertificates() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  function copyCardCode(e, id, code) {
    e.stopPropagation()
    navigator.clipboard.writeText(code)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-slate-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
        {/* Top Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
          <PageHeading
            title="My certificates"
            description="Official credentials earned from your completed courses."
          />

          {!loading && certificates.length > 0 && (
            <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:self-auto">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400">
                <Award size={19} />
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Total Earned
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {certificates.length}{" "}
                  {certificates.length === 1 ? "Certificate" : "Certificates"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-4 py-3.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={retryCertificates}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-700 shadow-xs transition hover:bg-red-50 dark:bg-red-900 dark:text-red-100"
            >
              Try again
            </button>
          </div>
        )}

        {/* Main Grid */}
        {loading ? (
          <CertificatesSkeleton />
        ) : certificates.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {certificates.map((certificate) => (
              <article
                key={certificate.id}
                onClick={() => setSelectedCertificate(certificate)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl hover:shadow-violet-950/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-700"
              >
                {/* Visual Mini-Certificate Thumbnail Preview */}
                <div className="relative overflow-hidden border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,#dff7fa,transparent_45%),linear-gradient(135deg,#f8fafc,#eefafa)] p-5 dark:border-slate-800 dark:from-slate-800/80 dark:via-cyan-950/30 dark:to-slate-900">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:12px_12px] dark:opacity-15"
                  />

                  <div className="relative mx-auto flex aspect-[16/10] w-full flex-col items-center justify-between border-[4px] border-[#d5edf1] bg-[#fffefa] p-2.5 text-center shadow-sm outline outline-1 outline-[#79aeb8] transition-transform duration-300 group-hover:scale-[1.03]">
                    <div className="flex w-full items-center justify-between">
                      <span className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-violet-800">
                        Learnova
                      </span>
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                        <Award size={11} />
                      </span>
                    </div>

                    <div className="my-auto px-2">
                      <p className="text-[7px] uppercase tracking-widest text-slate-400">
                        Certificate of Achievement
                      </p>
                      <p className="mt-0.5 truncate font-serif text-sm font-bold italic text-slate-900">
                        {studentName}
                      </p>
                      <p className="mt-1 line-clamp-1 text-[9px] font-medium text-slate-600">
                        {certificate.courseTitle}
                      </p>
                    </div>

                    <div className="flex w-full items-center justify-between border-t border-slate-100 pt-1.5 text-[7px] text-slate-400">
                      <span>{dateLabel(certificate.completedAt)}</span>
                      <span className="font-mono">{certificate.certificateCode}</span>
                    </div>
                  </div>
                </div>

                {/* Card Details Body */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                        <BadgeCheck size={12} />
                        Verified
                      </span>

                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Calendar size={12} />
                        {dateLabel(certificate.completedAt)}
                      </span>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-violet-700 dark:text-slate-100 dark:group-hover:text-violet-400">
                      {certificate.courseTitle}
                    </h3>
                  </div>

                  {/* Bottom Meta & Action */}
                  <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) =>
                          copyCardCode(e, certificate.id, certificate.certificateCode)
                        }
                        title="Copy Certificate ID"
                        className="inline-flex max-w-[60%] items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 transition hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <span className="truncate">{certificate.certificateCode}</span>
                        {copiedId === certificate.id ? (
                          <Check size={12} className="shrink-0 text-emerald-600" />
                        ) : (
                          <Copy size={12} className="shrink-0 text-slate-400" />
                        )}
                      </button>

                      <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 transition-transform group-hover:translate-x-0.5 dark:text-violet-400">
                        Open
                        <ArrowUpRight size={15} />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Award}
            title="Your first certificate is waiting"
            description="Complete all the lessons in any course to earn a certificate of achievement."
            actionLabel="Continue learning"
            actionTo="/student/learning"
          />
        )}
      </main>

      {selectedCertificate && (
        <CertificatePrintView
          certificate={selectedCertificate}
          user={user}
          onClose={() => setSelectedCertificate(null)}
        />
      )}
    </div>
  )
}
