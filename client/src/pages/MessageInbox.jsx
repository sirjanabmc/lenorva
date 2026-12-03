import { useCallback, useEffect, useRef, useState } from "react"
import {
    BookOpen,
    Check,
    ImagePlus,
    LoaderCircle,
    MessageCircle,
    Mic,
    MicOff,
    MonitorUp,
    Phone,
    PhoneOff,
    Pencil,
    Plus,
    RefreshCw,
    RotateCcw,
    Send,
    Trash2,
    Video,
    VideoOff,
    X,
} from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import PageHeading from "../components/student/PageHeading"
import { getPhotoUrl } from "../lib/auth"
import {
    getInstructorConversationMessages,
    getInstructorConversations,
    deleteInstructorConversationMessage,
    editInstructorConversationMessage,
    sendInstructorConversationMessage,
    uploadInstructorConversationAttachment,
} from "../lib/instructor"
import {
    getStudentConversationMessages,
    getStudentConversations,
    getStudentMessageInstructors,
    deleteStudentConversationMessage,
    editStudentConversationMessage,
    sendStudentConversationMessage,
    startStudentConversation,
    uploadStudentConversationAttachment,
} from "../lib/student"
import useConversationCall from "../hooks/useConversationCall"

function displayName(person) {
    return [person?.firstName, person?.lastName].filter(Boolean).join(" ") || "User"
}

function formatTime(value) {
    if (!value) return ""
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value))
}

function initials(person) {
    return `${person?.firstName?.[0] || ""}${person?.lastName?.[0] || ""}`.toUpperCase() || "?"
}

function CallOverlay({
    acceptCall,
    activeCall,
    callState,
    declineCall,
    endCall,
    incomingCall,
    isCameraOff,
    isMuted,
    localStream,
    name,
    remoteIsSharing,
    remoteStream,
    screenStream,
    toggleCamera,
    toggleMicrophone,
    toggleScreenShare,
}) {
    const remoteMediaRef = useRef(null)
    const localVideoRef = useRef(null)
    const isIncoming = callState === "incoming"
    const callKind = incomingCall?.kind || activeCall?.kind || "audio"
    const otherName = displayName(activeCall?.caller || incomingCall?.caller) === "User"
        ? name
        : displayName(activeCall?.caller || incomingCall?.caller)
    const showRemoteVideo = Boolean(callKind === "video" || remoteIsSharing)
    const localPreview = screenStream || localStream
    const showLocalVideo = Boolean(screenStream || (callKind === "video" && localStream?.getVideoTracks().length))

    useEffect(() => {
        if (remoteMediaRef.current) remoteMediaRef.current.srcObject = remoteStream
    }, [remoteStream, showRemoteVideo])

    useEffect(() => {
        if (localVideoRef.current) localVideoRef.current.srcObject = localPreview
    }, [localPreview])

    if (callState === "idle") return null

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-950/90 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Audio and video call">
            <section className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-gray-900 text-white shadow-2xl">
                <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">
                            {callKind === "video" ? "Video call" : "Audio call"}
                        </p>
                        <h2 className="mt-1 truncate text-lg font-bold">{isIncoming ? `Call from ${otherName}` : otherName}</h2>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs capitalize text-gray-200">
                        {isIncoming ? "Incoming" : callState === "calling" ? "Calling..." : callState === "connected" ? "Connected" : "Connecting..."}
                    </span>
                </header>

                <div className="relative grid min-h-[280px] flex-1 place-items-center overflow-hidden bg-gray-950 sm:min-h-[420px]">
                    {showRemoteVideo && remoteStream ? (
                        <video ref={remoteMediaRef} autoPlay playsInline className="h-full max-h-[65vh] w-full object-contain" />
                    ) : (
                        <audio ref={remoteMediaRef} autoPlay className="sr-only" />
                    )}
                    {(!showRemoteVideo || !remoteStream) && (
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="grid h-24 w-24 place-items-center rounded-full bg-violet-700 text-3xl font-bold shadow-xl shadow-violet-950/50">
                                {initials(activeCall?.caller || incomingCall?.caller || { firstName: name })}
                            </span>
                            <p className="mt-4 text-sm text-gray-300">
                                {isIncoming
                                    ? "Accept to connect your microphone and camera."
                                    : callState === "calling"
                                        ? "Waiting for the other participant to answer..."
                                        : "Setting up your secure connection..."}
                            </p>
                        </div>
                    )}
                    {showLocalVideo && (
                        <video
                            ref={localVideoRef}
                            autoPlay
                            muted
                            playsInline
                            className="absolute bottom-4 right-4 aspect-video w-28 rounded-xl border border-white/20 bg-gray-800 object-cover shadow-lg sm:w-44"
                        />
                    )}
                    {remoteIsSharing && (
                        <span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold">
                            The other participant is sharing their screen
                        </span>
                    )}
                </div>

                <footer className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 bg-gray-900 px-4 py-4">
                    {isIncoming ? (
                        <>
                            <button type="button" onClick={declineCall} className="inline-flex h-12 items-center gap-2 rounded-full bg-red-600 px-5 text-sm font-bold hover:bg-red-500">
                                <PhoneOff size={18} aria-hidden="true" /> Decline
                            </button>
                            <button type="button" onClick={acceptCall} className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-bold hover:bg-emerald-500">
                                {callKind === "video" ? <Video size={18} aria-hidden="true" /> : <Phone size={18} aria-hidden="true" />}
                                Answer
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" onClick={toggleMicrophone} disabled={callState !== "connected"} title={isMuted ? "Unmute microphone" : "Mute microphone"} aria-label={isMuted ? "Unmute microphone" : "Mute microphone"} className="grid h-12 w-12 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50">
                                {isMuted ? <MicOff size={19} aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
                            </button>
                            {callKind === "video" && (
                                <button type="button" onClick={toggleCamera} disabled={callState !== "connected"} title={isCameraOff ? "Turn camera on" : "Turn camera off"} aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"} className="grid h-12 w-12 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50">
                                    {isCameraOff ? <VideoOff size={19} aria-hidden="true" /> : <Video size={19} aria-hidden="true" />}
                                </button>
                            )}
                            <button type="button" onClick={toggleScreenShare} disabled={callState !== "connected"} title={screenStream ? "Stop sharing screen" : "Share screen"} aria-label={screenStream ? "Stop sharing screen" : "Share screen"} className={`grid h-12 w-12 place-items-center rounded-full ${screenStream ? "bg-violet-600 hover:bg-violet-500" : "bg-white/10 hover:bg-white/20"} disabled:cursor-not-allowed disabled:opacity-50`}>
                                <MonitorUp size={19} aria-hidden="true" />
                            </button>
                            <button type="button" onClick={endCall} className="grid h-12 w-14 place-items-center rounded-full bg-red-600 hover:bg-red-500" aria-label="End call">
                                <PhoneOff size={20} aria-hidden="true" />
                            </button>
                        </>
                    )}
                </footer>
            </section>
        </div>
    )
}

export default function MessageInbox({ role = "student" }) {
    const [searchParams] = useSearchParams()
    const requestedInstructorId = searchParams.get("instructorId") || ""
    const isStudent = role === "student"
    const attachmentInputRef = useRef(null)
    const [conversations, setConversations] = useState([])
    const [instructors, setInstructors] = useState([])
    const [selectedConversationId, setSelectedConversationId] = useState("")
    const [selectedInstructorId, setSelectedInstructorId] = useState(requestedInstructorId)
    const [isNewConversation, setIsNewConversation] = useState(Boolean(requestedInstructorId))
    const [loadedConversationId, setLoadedConversationId] = useState("")
    const [messages, setMessages] = useState([])
    const [draft, setDraft] = useState("")
    const [editingMessageId, setEditingMessageId] = useState("")
    const [editDraft, setEditDraft] = useState("")
    const [editAttachment, setEditAttachment] = useState(null)
    const [editRemoveAttachment, setEditRemoveAttachment] = useState(false)
    const [messageActionId, setMessageActionId] = useState("")
    const [loading, setLoading] = useState(true)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState("")
    const [refreshKey, setRefreshKey] = useState(0)
    const handleIncomingCall = useCallback((incomingCall) => {
        setSelectedConversationId(incomingCall.conversationId)
        setIsNewConversation(false)
        setLoadedConversationId("")
        setRefreshKey((current) => current + 1)
    }, [])
    const call = useConversationCall(handleIncomingCall)

    useEffect(() => {
        let active = true
        const loadConversations = isStudent ? getStudentConversations : getInstructorConversations
        loadConversations()
            .then((result) => {
                if (!active) return
                setConversations(result)
                setSelectedConversationId((current) => (
                    isNewConversation
                        ? ""
                        : result.some((conversation) => conversation.id === current)
                            ? current
                            : result[0]?.id || ""
                ))
                setError("")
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
    }, [isNewConversation, isStudent, refreshKey])

    useEffect(() => {
        if (!isStudent) return undefined
        let active = true
        getStudentMessageInstructors()
            .then((availableInstructors) => {
                if (!active) return
                setInstructors(availableInstructors)
                setSelectedInstructorId((current) => (
                    availableInstructors.some((instructor) => instructor.id === current)
                        ? current
                        : availableInstructors.some((instructor) => instructor.id === requestedInstructorId)
                            ? requestedInstructorId
                            : availableInstructors[0]?.id || ""
                ))
            })
            .catch((requestError) => {
                if (active) setError(requestError.message)
            })
        return () => {
            active = false
        }
    }, [isStudent, requestedInstructorId])

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            setRefreshKey((current) => current + 1)
        }, 15000)
        return () => window.clearInterval(intervalId)
    }, [])

    useEffect(() => {
        if (!selectedConversationId || isNewConversation) return undefined
        let active = true
        const loadMessages = isStudent
            ? getStudentConversationMessages
            : getInstructorConversationMessages
        loadMessages(selectedConversationId)
            .then((result) => {
                if (!active) return
                setMessages(result)
                setLoadedConversationId(selectedConversationId)
                setConversations((current) => current.map((conversation) => (
                    conversation.id === selectedConversationId
                        ? { ...conversation, unreadCount: 0 }
                        : conversation
                )))
                setError("")
            })
            .catch((requestError) => {
                if (active) setError(requestError.message)
            })
        return () => {
            active = false
        }
    }, [isNewConversation, isStudent, refreshKey, selectedConversationId])

    const selectedConversation = conversations.find(
        (conversation) => conversation.id === selectedConversationId
    )
    const threadLoading = Boolean(selectedConversationId && !isNewConversation && loadedConversationId !== selectedConversationId)
    const otherParticipant = isStudent
        ? selectedConversation?.instructor
        : selectedConversation?.student

    function startNewChat() {
        setIsNewConversation(true)
        setSelectedConversationId("")
        setLoadedConversationId("")
        setMessages([])
        setError("")
    }

    async function handleSubmit(event) {
        event.preventDefault()
        const message = draft.trim()
        if (!message || sending) return
        if (isStudent && isNewConversation && !selectedInstructorId) {
            setError("Choose an instructor from your enrolled courses.")
            return
        }

        setSending(true)
        setError("")
        try {
            if (isStudent && isNewConversation) {
                const result = await startStudentConversation(selectedInstructorId, message)
                setSelectedConversationId(result.conversation.id)
                setIsNewConversation(false)
            } else {
                const sendMessage = isStudent
                    ? sendStudentConversationMessage
                    : sendInstructorConversationMessage
                await sendMessage(selectedConversationId, message)
            }
            setDraft("")
            setRefreshKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setSending(false)
        }
    }

    async function handleAttachmentSelection(event) {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (!file || sending) return
        if (!selectedConversationId || isNewConversation) {
            setError("Open a conversation before sharing an attachment.")
            return
        }
        if (file.size > 50 * 1024 * 1024) {
            setError("Attachments must be 50 MB or smaller.")
            return
        }

        setSending(true)
        setError("")
        try {
            const uploadAttachment = isStudent
                ? uploadStudentConversationAttachment
                : uploadInstructorConversationAttachment
            const message = await uploadAttachment(selectedConversationId, file, draft)
            setMessages((current) => [...current, message])
            setDraft("")
            setRefreshKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setSending(false)
        }
    }

    function startEditingMessage(message) {
        setEditingMessageId(message.id)
        setEditDraft(message.body || "")
        setEditAttachment(null)
        setEditRemoveAttachment(false)
        setError("")
    }

    async function handleEditMessage(event, messageId) {
        event.preventDefault()
        if (messageActionId) return
        if (editAttachment && editAttachment.size > 50 * 1024 * 1024) {
            setError("Attachments must be 50 MB or smaller.")
            return
        }
        setMessageActionId(messageId)
        setError("")
        try {
            const editMessage = isStudent
                ? editStudentConversationMessage
                : editInstructorConversationMessage
            const updated = await editMessage(
                selectedConversationId,
                messageId,
                editDraft,
                editAttachment,
                editRemoveAttachment
            )
            setMessages((current) => current.map((message) => (
                message.id === updated.id ? updated : message
            )))
            setEditingMessageId("")
            setEditAttachment(null)
            setEditRemoveAttachment(false)
            setRefreshKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setMessageActionId("")
        }
    }

    async function handleDeleteMessage(message, mode) {
        if (messageActionId) return
        const prompt = mode === "everyone"
            ? "Unsend this message for everyone in the conversation?"
            : "Delete this message from your view?"
        if (!window.confirm(prompt)) return

        setMessageActionId(message.id)
        setError("")
        try {
            const deleteMessage = isStudent
                ? deleteStudentConversationMessage
                : deleteInstructorConversationMessage
            const result = await deleteMessage(selectedConversationId, message.id, mode)
            if (mode === "me") {
                setMessages((current) => current.filter((item) => item.id !== message.id))
            } else {
                setMessages((current) => current.map((item) => (
                    item.id === message.id ? result.message : item
                )))
            }
            if (editingMessageId === message.id) setEditingMessageId("")
            setRefreshKey((current) => current + 1)
        } catch (requestError) {
            setError(requestError.message)
        } finally {
            setMessageActionId("")
        }
    }

    return (
        <div className="min-h-full bg-gray-50 dark:bg-gray-950">
            <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-8">
                <PageHeading
                    eyebrow={isStudent ? "STUDENT WORKSPACE" : "INSTRUCTOR WORKSPACE"}
                    title="Messages"
                    description={isStudent
                        ? "Chat privately with instructors of courses you are enrolled in."
                        : "Reply privately to students enrolled in your courses."}
                />

                {error && (
                    <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        {error}
                    </p>
                )}
                {call.error && (
                    <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        {call.error}
                    </p>
                )}

                <section className="grid min-h-[min(680px,calc(100vh-250px))] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 md:grid-cols-[300px_minmax(0,1fr)]">
                    <aside className="flex min-h-56 flex-col border-b border-gray-200 dark:border-gray-800 md:border-b-0 md:border-r">
                        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-4 dark:border-gray-800">
                            <div>
                                <h2 className="font-bold text-gray-900 dark:text-gray-100">Inbox</h2>
                                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Refreshes every 15 seconds</p>
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    aria-label="Refresh messages"
                                    onClick={() => setRefreshKey((current) => current + 1)}
                                    className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-violet-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-violet-300"
                                >
                                    <RefreshCw size={16} aria-hidden="true" />
                                </button>
                                {isStudent && (
                                    <button
                                        type="button"
                                        onClick={startNewChat}
                                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-violet-700 px-3 text-xs font-bold text-white transition hover:bg-violet-800"
                                    >
                                        <Plus size={15} aria-hidden="true" /> New
                                    </button>
                                )}
                            </div>
                        </div>

                        {loading ? (
                            <div className="grid flex-1 place-items-center p-8">
                                <LoaderCircle className="animate-spin text-violet-700 dark:text-violet-300" size={22} aria-label="Loading conversations" />
                            </div>
                        ) : conversations.length ? (
                            <ul className="max-h-72 overflow-y-auto md:max-h-none md:flex-1">
                                {conversations.map((conversation) => {
                                    const person = isStudent ? conversation.instructor : conversation.student
                                    const isSelected = !isNewConversation && conversation.id === selectedConversationId
                                    return (
                                        <li key={conversation.id}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (conversation.id !== selectedConversationId) {
                                                        setLoadedConversationId("")
                                                    }
                                                    setSelectedConversationId(conversation.id)
                                                    setSelectedInstructorId(conversation.instructor?.id || "")
                                                    setIsNewConversation(false)
                                                    setError("")
                                                }}
                                                aria-current={isSelected ? "true" : undefined}
                                                className={`flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3.5 text-left transition dark:border-gray-800 ${isSelected ? "bg-violet-50 dark:bg-violet-950/30" : "hover:bg-gray-50 dark:hover:bg-gray-800/60"}`}
                                            >
                                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                                                    {initials(person)}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex items-center justify-between gap-2">
                                                        <span className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{displayName(person)}</span>
                                                        <span className="shrink-0 text-[10px] text-gray-500 dark:text-gray-400">{formatTime(conversation.latestMessage?.createdAt)}</span>
                                                    </span>
                                                    <span className="mt-0.5 block truncate text-[11px] font-medium text-violet-700 dark:text-violet-300">Private conversation</span>
                                                    <span className="mt-1 flex items-center justify-between gap-2">
                                                        <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                                                            {conversation.latestMessage?.unsent
                                                                ? "Message unsent"
                                                                : conversation.latestMessage?.body
                                                                || (conversation.latestMessage?.attachment?.kind === "image"
                                                                    ? "Image attachment"
                                                                    : conversation.latestMessage?.attachment?.kind === "video"
                                                                        ? "Video attachment"
                                                                        : "No messages yet")}
                                                        </span>
                                                        {conversation.unreadCount > 0 && (
                                                            <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-violet-700 px-1 text-[10px] font-bold text-white">
                                                                {conversation.unreadCount}
                                                            </span>
                                                        )}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    )
                                })}
                            </ul>
                        ) : (
                            <div className="grid flex-1 content-center justify-items-center px-6 py-10 text-center">
                                <MessageCircle size={28} className="text-violet-500" aria-hidden="true" />
                                <p className="mt-3 text-sm font-semibold text-gray-900 dark:text-gray-100">
                                    {isStudent ? "No conversations yet" : "No student messages yet"}
                                </p>
                                <p className="mt-1 max-w-xs text-xs leading-5 text-gray-500 dark:text-gray-400">
                                    {isStudent
                                        ? "Start a private conversation with an instructor from your enrolled courses."
                                        : "Messages from students enrolled in your courses will appear here."}
                                </p>
                            </div>
                        )}
                    </aside>

                    <div className="flex min-h-[420px] min-w-0 flex-col">
                        {isStudent && isNewConversation ? (
                            <>
                                <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
                                    <h2 className="font-bold text-gray-900 dark:text-gray-100">New conversation</h2>
                                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Only you and the selected instructor can see this chat.</p>
                                </div>
                                <div className="flex flex-1 flex-col justify-center p-5 sm:p-8">
                                    {instructors.length ? (
                                        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl">
                                            <label htmlFor="message-instructor" className="block text-sm font-semibold text-gray-800 dark:text-gray-200">
                                                Instructor
                                                <select
                                                    id="message-instructor"
                                                    value={selectedInstructorId}
                                                    onChange={(event) => setSelectedInstructorId(event.target.value)}
                                                    required
                                                    className="mt-2 h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                                                >
                                                    <option value="" disabled>Select an instructor</option>
                                                    {instructors.map((instructor) => (
                                                        <option key={instructor.id} value={instructor.id}>
                                                            {displayName(instructor)}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label htmlFor="new-message" className="mt-5 block text-sm font-semibold text-gray-800 dark:text-gray-200">
                                                Message
                                                <textarea
                                                    id="new-message"
                                                    value={draft}
                                                    onChange={(event) => setDraft(event.target.value)}
                                                    maxLength={2000}
                                                    rows={5}
                                                    required
                                                    placeholder="Write a message to your instructor..."
                                                    className="mt-2 w-full resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm leading-6 text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                                                />
                                            </label>
                                            <div className="mt-3 flex items-center justify-between gap-3">
                                                <span className="text-xs text-gray-500 dark:text-gray-400">{draft.length}/2000</span>
                                                <button
                                                    type="submit"
                                                    disabled={sending || !selectedInstructorId || !draft.trim()}
                                                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {sending ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={15} aria-hidden="true" />}
                                                    {sending ? "Sending..." : "Send message"}
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <div className="mx-auto max-w-md text-center">
                                            <BookOpen size={30} className="mx-auto text-violet-500" aria-hidden="true" />
                                            <h3 className="mt-3 font-bold text-gray-900 dark:text-gray-100">No eligible instructors yet</h3>
                                            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">You can message an instructor after enrolling in one of their courses.</p>
                                            <Link to="/student/courses" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800">
                                                Explore courses
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : selectedConversation ? (
                            <>
                                <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 dark:border-gray-800 sm:px-5">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                                            {initials(otherParticipant)}
                                        </span>
                                        <div className="min-w-0">
                                            <h2 className="truncate font-bold text-gray-900 dark:text-gray-100">{displayName(otherParticipant)}</h2>
                                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">Private conversation</p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => call.startCall(selectedConversationId, "audio")}
                                            disabled={!call.socketConnected || call.callState !== "idle"}
                                            aria-label={`Start audio call with ${displayName(otherParticipant)}`}
                                            title="Start audio call"
                                            className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300"
                                        >
                                            <Phone size={17} aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => call.startCall(selectedConversationId, "video")}
                                            disabled={!call.socketConnected || call.callState !== "idle"}
                                            aria-label={`Start video call with ${displayName(otherParticipant)}`}
                                            title="Start video call"
                                            className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300"
                                        >
                                            <Video size={17} aria-hidden="true" />
                                        </button>
                                    </div>
                                </header>
                                <div className="flex-1 space-y-3 overflow-y-auto bg-gray-50/70 px-4 py-5 dark:bg-gray-950/40 sm:px-6" aria-live="polite" aria-label="Conversation messages">
                                    {threadLoading ? (
                                        <div className="grid h-full place-items-center">
                                            <LoaderCircle className="animate-spin text-violet-700 dark:text-violet-300" size={22} aria-label="Loading messages" />
                                        </div>
                                    ) : messages.length ? messages.map((message) => {
                                        const ownParticipant = role === "student"
                                            ? selectedConversation.student
                                            : selectedConversation.instructor
                                        const isOwnMessage = String(message.senderId) === String(ownParticipant?.id)
                                        return (
                                            <div key={message.id} className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
                                                <article className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-sm sm:max-w-[75%] ${isOwnMessage ? "rounded-br-md bg-violet-700 text-white" : "rounded-bl-md border border-gray-200 bg-white text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"}`}>
                                                    {editingMessageId === message.id ? (
                                                        <form onSubmit={(event) => handleEditMessage(event, message.id)} className="min-w-60 space-y-2">
                                                            <textarea
                                                                value={editDraft}
                                                                onChange={(event) => setEditDraft(event.target.value)}
                                                                maxLength={2000}
                                                                rows={3}
                                                                aria-label="Edit message text or attachment caption"
                                                                className="w-full resize-y rounded-lg border border-white/30 bg-white/10 px-2.5 py-2 text-sm text-white outline-none placeholder:text-violet-200 focus:border-white"
                                                                placeholder="Message or attachment caption"
                                                            />
                                                            <label className="block text-xs text-violet-100">
                                                                Add or replace attachment
                                                                <input
                                                                    type="file"
                                                                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/ogg"
                                                                    onChange={(event) => {
                                                                        setEditAttachment(event.target.files?.[0] || null)
                                                                        if (event.target.files?.[0]) setEditRemoveAttachment(false)
                                                                    }}
                                                                    className="mt-1 block max-w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-white/20 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-white"
                                                                />
                                                            </label>
                                                            {message.attachment && !editAttachment && (
                                                                <label className="flex items-center gap-2 text-xs text-violet-100">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={editRemoveAttachment}
                                                                        onChange={(event) => setEditRemoveAttachment(event.target.checked)}
                                                                        className="accent-violet-300"
                                                                    />
                                                                    Remove current attachment
                                                                </label>
                                                            )}
                                                            {editAttachment && <p className="truncate text-xs text-violet-100">{editAttachment.name}</p>}
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingMessageId("")
                                                                        setEditAttachment(null)
                                                                        setEditRemoveAttachment(false)
                                                                    }}
                                                                    className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-violet-100 hover:bg-white/10"
                                                                >
                                                                    <X size={14} /> Cancel
                                                                </button>
                                                                <button
                                                                    type="submit"
                                                                    disabled={messageActionId === message.id}
                                                                    className="inline-flex min-h-8 items-center gap-1 rounded-md bg-white/20 px-2 text-xs font-semibold text-white hover:bg-white/30 disabled:opacity-50"
                                                                >
                                                                    {messageActionId === message.id
                                                                        ? <LoaderCircle size={14} className="animate-spin" />
                                                                        : <Check size={14} />}
                                                                    Save
                                                                </button>
                                                            </div>
                                                        </form>
                                                    ) : message.unsent ? (
                                                        <p className="text-sm italic opacity-75">Message unsent</p>
                                                    ) : (
                                                        <>
                                                            {message.attachment && (
                                                                <div className={message.body ? "mb-2" : ""}>
                                                                    {message.attachment.kind === "image" ? (
                                                                        <a href={getPhotoUrl(message.attachment.url)} target="_blank" rel="noreferrer">
                                                                            <img
                                                                                src={getPhotoUrl(message.attachment.url)}
                                                                                alt={message.attachment.fileName || "Shared image"}
                                                                                loading="lazy"
                                                                                className="max-h-64 max-w-full rounded-xl object-contain"
                                                                            />
                                                                        </a>
                                                                    ) : (
                                                                        <video
                                                                            src={getPhotoUrl(message.attachment.url)}
                                                                            controls
                                                                            playsInline
                                                                            preload="metadata"
                                                                            className="max-h-72 max-w-full rounded-xl"
                                                                            aria-label={message.attachment.fileName || "Shared video"}
                                                                        />
                                                                    )}
                                                                    <p className={`mt-1 truncate text-[11px] ${isOwnMessage ? "text-violet-100" : "text-gray-500 dark:text-gray-400"}`}>
                                                                        {message.attachment.fileName}
                                                                    </p>
                                                                </div>
                                                            )}
                                                            {message.body && <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>}
                                                        </>
                                                    )}
                                                    <time className={`mt-1 block text-right text-[10px] ${isOwnMessage ? "text-violet-100" : "text-gray-400"}`} dateTime={message.createdAt}>
                                                        {message.editedAt && !message.unsent ? "Edited · " : ""}
                                                        {formatTime(message.createdAt)}
                                                    </time>
                                                    {editingMessageId !== message.id && (
                                                        <div className={`mt-1 flex flex-wrap justify-end gap-x-2 gap-y-1 border-t pt-1.5 ${isOwnMessage ? "border-white/20" : "border-gray-100 dark:border-gray-700"}`}>
                                                            {isOwnMessage && !message.unsent && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => startEditingMessage(message)}
                                                                    title="Edit message or attachment"
                                                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold ${isOwnMessage ? "text-violet-100 hover:text-white" : "text-violet-700 hover:text-violet-900 dark:text-violet-300"}`}
                                                                >
                                                                    <Pencil size={12} /> Edit
                                                                </button>
                                                            )}
                                                            {!message.unsent && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteMessage(message, "everyone")}
                                                                    disabled={messageActionId === message.id}
                                                                    title="Unsend for everyone"
                                                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold disabled:opacity-50 ${isOwnMessage ? "text-violet-100 hover:text-white" : "text-violet-700 hover:text-violet-900 dark:text-violet-300"}`}
                                                                >
                                                                    <RotateCcw size={12} /> Unsend
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteMessage(message, "me")}
                                                                disabled={messageActionId === message.id}
                                                                title="Delete for me"
                                                                className={`inline-flex items-center gap-1 text-[10px] font-semibold disabled:opacity-50 ${isOwnMessage ? "text-violet-100 hover:text-white" : "text-violet-700 hover:text-violet-900 dark:text-violet-300"}`}
                                                            >
                                                                {messageActionId === message.id
                                                                    ? <LoaderCircle size={12} className="animate-spin" />
                                                                    : <Trash2 size={12} />}
                                                                Delete for me
                                                            </button>
                                                        </div>
                                                    )}
                                                </article>
                                            </div>
                                        )
                                    }) : (
                                        <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">No messages in this conversation yet.</p>
                                    )}
                                </div>
                                <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-gray-100 bg-white p-3 dark:border-gray-800 dark:bg-gray-900 sm:p-4">
                                    <input
                                        ref={attachmentInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/ogg"
                                        className="sr-only"
                                        aria-label="Choose an image or video to attach"
                                        onChange={handleAttachmentSelection}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => attachmentInputRef.current?.click()}
                                        disabled={sending}
                                        aria-label="Attach an image or video"
                                        title="Attach image or video (50 MB max)"
                                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-gray-200 text-gray-600 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-violet-950/40"
                                    >
                                        {sending ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={18} aria-hidden="true" />}
                                    </button>
                                    <label htmlFor="reply-message" className="sr-only">Write a reply</label>
                                    <textarea
                                        id="reply-message"
                                        value={draft}
                                        onChange={(event) => setDraft(event.target.value)}
                                        maxLength={2000}
                                        rows={2}
                                        required
                                        placeholder="Write a message..."
                                        className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                                    />
                                    <button
                                        type="submit"
                                        aria-label="Send message"
                                        disabled={sending || !draft.trim()}
                                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-700 text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {sending ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
                                    </button>
                                </form>
                            </>
                        ) : (
                            <div className="grid flex-1 place-items-center p-8 text-center">
                                <div>
                                    <MessageCircle size={34} className="mx-auto text-violet-500" aria-hidden="true" />
                                    <h2 className="mt-3 font-bold text-gray-900 dark:text-gray-100">Select a conversation</h2>
                                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                        {isStudent
                                            ? "Choose an existing chat or start a new one with an instructor from your enrolled courses."
                                            : "Choose a student conversation to read and reply."}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            </main>
            <CallOverlay
                acceptCall={call.acceptCall}
                activeCall={call.activeCall}
                callState={call.callState}
                declineCall={call.declineCall}
                endCall={call.endCall}
                incomingCall={call.incomingCall}
                isCameraOff={call.isCameraOff}
                isMuted={call.isMuted}
                localStream={call.localStream}
                name={displayName(otherParticipant)}
                remoteIsSharing={call.remoteIsSharing}
                remoteStream={call.remoteStream}
                screenStream={call.screenStream}
                toggleCamera={call.toggleCamera}
                toggleMicrophone={call.toggleMicrophone}
                toggleScreenShare={call.toggleScreenShare}
            />
        </div>
    )
}