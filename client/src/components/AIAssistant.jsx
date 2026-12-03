import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { Bot, LoaderCircle, MessageCircle, Send, X } from "lucide-react"

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

export default function AIAssistant() {
  const { pathname } = useLocation()
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const [error, setError] = useState("")
  const [needsApiKey, setNeedsApiKey] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const messageListRef = useRef(null)

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: "smooth",
    })
  }, [messages, isSending])

  async function handleSubmit(event) {
    event.preventDefault()
    const content = input.trim()
    if (!content || isSending) return

    const userMessage = { role: "user", content }
    const conversation = [...messages, userMessage]
    setMessages(conversation)
    setInput("")
    setError("")
    setNeedsApiKey(false)
    setIsSending(true)

    try {
      const token = localStorage.getItem("learnova_token")
      const response = await fetch(`${API_URL}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: conversation.slice(-12).map(({ role, content: text }) => ({
            role,
            content: text,
          })),
          page: pathname,
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        setNeedsApiKey(result?.code === "AI_NOT_CONFIGURED")
        throw new Error(result?.message || "The assistant could not answer. Please try again.")
      }
      setMessages((current) => [...current, { role: "assistant", content: result.answer }])
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The assistant could not answer. Please try again."
      )
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {isOpen && (
        <section
          aria-label="Learnova AI assistant"
          className="mb-3 flex h-[min(34rem,calc(100dvh-7rem))] w-[calc(100vw-2.5rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-[0_24px_70px_-24px_rgba(39,20,61,0.5)]"
        >
          <header className="flex items-center justify-between bg-[#27163d] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <Bot size={21} />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Ask Learnova</h2>
                <p className="mt-0.5 text-xs text-white/65">Your learning assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close AI assistant"
              className="rounded-lg p-2 text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </header>

          <div ref={messageListRef} className="flex-1 space-y-3 overflow-y-auto bg-[#faf9fc] p-4">
            <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-[#eeeaf2] bg-white px-3.5 py-3 text-sm leading-6 text-[#393142] shadow-sm">
              Hi! Ask me about a topic you’re learning, or tell me what you need help with.
            </div>
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-6 ${
                  message.role === "user"
                    ? "ml-auto rounded-tr-sm bg-violet-700 text-white"
                    : "rounded-tl-sm border border-[#eeeaf2] bg-white text-[#393142] shadow-sm"
                }`}
              >
                {message.content}
              </div>
            ))}
            {isSending && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <LoaderCircle size={16} className="animate-spin text-violet-700" />
                Thinking…
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-700">
                <p>{error}</p>
                {needsApiKey && (
                  <p className="mt-2">
                    Create a Gemini key, add it as <code>GEMINI_API_KEY</code> in
                    {" "}server/.env, then restart the backend. Keep the key private.
                    {" "}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold underline"
                    >
                      Get a Gemini API key
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-[#eeeaf2] bg-white p-3">
            <label htmlFor="learnova-ai-input" className="sr-only">Ask a question</label>
            <input
              id="learnova-ai-input"
              type="text"
              maxLength={4000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask a question…"
              className="h-11 min-w-0 flex-1 rounded-xl border border-[#e9e4ef] px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
        aria-expanded={isOpen}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-violet-700 text-white shadow-lg shadow-violet-900/25 transition hover:scale-105 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300"
      >
        {isOpen ? <X size={22} /> : <MessageCircle size={23} />}
      </button>
    </div>
  )
}
