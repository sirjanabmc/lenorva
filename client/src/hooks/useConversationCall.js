import { useCallback, useEffect, useRef, useState } from "react"
import { io } from "socket.io-client"

const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5000/api")
  .replace(/\/api\/?$/, "")
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
]

function emitSignal(socket, event, payload) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error("The call connection is unavailable. Try again in a moment."))
      return
    }

    const timeoutId = window.setTimeout(() => {
      reject(new Error("The call service did not respond. Please try again."))
    }, 8000)
    socket.emit(event, payload, (response) => {
      window.clearTimeout(timeoutId)
      if (response?.success) {
        resolve(response)
      } else {
        reject(new Error(response?.message || "Unable to connect the call."))
      }
    })
  })
}

export default function useConversationCall(onIncomingCall) {
  const [callState, setCallState] = useState("idle")
  const [activeCall, setActiveCall] = useState(null)
  const [incomingCall, setIncomingCall] = useState(null)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [screenStream, setScreenStream] = useState(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [remoteIsSharing, setRemoteIsSharing] = useState(false)
  const [error, setError] = useState("")
  const [socketConnected, setSocketConnected] = useState(false)
  const socketRef = useRef(null)
  const peerConnectionRef = useRef(null)
  const callRef = useRef(null)
  const incomingCallRef = useRef(null)
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const pendingLocalCandidatesRef = useRef([])
  const pendingRemoteCandidatesRef = useRef([])
  const callTimeoutRef = useRef(null)
  const callStateRef = useRef("idle")

  const setStatus = useCallback((status) => {
    callStateRef.current = status
    setCallState(status)
  }, [])

  const stopLocalMedia = useCallback(() => {
    if (callTimeoutRef.current) {
      window.clearTimeout(callTimeoutRef.current)
      callTimeoutRef.current = null
    }
    screenStreamRef.current?.getTracks().forEach((track) => track.stop())
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
    screenStreamRef.current = null
    localStreamRef.current = null
    peerConnectionRef.current?.close()
    peerConnectionRef.current = null
    callRef.current = null
    incomingCallRef.current = null
    pendingLocalCandidatesRef.current = []
    pendingRemoteCandidatesRef.current = []
    setLocalStream(null)
    setRemoteStream(null)
    setScreenStream(null)
    setIncomingCall(null)
    setActiveCall(null)
    setIsMuted(false)
    setIsCameraOff(false)
    setRemoteIsSharing(false)
    setStatus("idle")
  }, [setStatus])

  const finishCall = useCallback((message = "") => {
    stopLocalMedia()
    if (message) setError(message)
  }, [stopLocalMedia])

  const sendQueuedCandidates = useCallback(async () => {
    const call = callRef.current
    const socket = socketRef.current
    if (!call || !socket?.connected) return
    call.signalingReady = true
    const candidates = pendingLocalCandidatesRef.current.splice(0)
    for (const candidate of candidates) {
      try {
        await emitSignal(socket, "call:ice", {
          callId: call.callId,
          conversationId: call.conversationId,
          candidate,
        })
      } catch (signalError) {
        setError(signalError.message)
      }
    }
  }, [])

  const flushRemoteCandidates = useCallback(async () => {
    const peer = peerConnectionRef.current
    if (!peer?.remoteDescription) return
    const candidates = pendingRemoteCandidatesRef.current.splice(0)
    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(candidate)
      } catch (candidateError) {
        setError(candidateError.message || "Unable to connect the call media.")
      }
    }
  }, [])

  const createPeerConnection = useCallback((call) => {
    const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    peerConnectionRef.current = peer
    for (const track of localStreamRef.current.getTracks()) {
      peer.addTrack(track, localStreamRef.current)
    }
    if (call.kind === "audio") {
      peer.addTransceiver("video", { direction: "sendrecv" })
    }
    peer.ontrack = (event) => {
      if (event.streams[0]) setRemoteStream(event.streams[0])
    }
    peer.onicecandidate = (event) => {
      if (!event.candidate) return
      const currentCall = callRef.current
      if (!currentCall) return
      const candidate = event.candidate.toJSON()
      if (!currentCall.signalingReady) {
        pendingLocalCandidatesRef.current.push(candidate)
        return
      }
      emitSignal(socketRef.current, "call:ice", {
        callId: currentCall.callId,
        conversationId: currentCall.conversationId,
        candidate,
      }).catch((signalError) => setError(signalError.message))
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") {
        if (callTimeoutRef.current) {
          window.clearTimeout(callTimeoutRef.current)
          callTimeoutRef.current = null
        }
        setStatus("connected")
      } else if (peer.connectionState === "failed") {
        finishCall("The call could not connect. Check your network and try again.")
      } else if (peer.connectionState === "disconnected") {
        setError("The call connection was interrupted.")
      }
    }
    return peer
  }, [finishCall, setStatus])

  useEffect(() => {
    const token = localStorage.getItem("learnova_token")
    if (!token) {
      return undefined
    }

    const socket = io(API_ORIGIN, { auth: { token } })
    socketRef.current = socket
    socket.on("connect", () => {
      setSocketConnected(true)
      setError("")
    })
    socket.on("disconnect", () => setSocketConnected(false))
    socket.on("connect_error", (connectionError) => {
      setSocketConnected(false)
      setError(connectionError.message || "The call service could not be reached.")
    })
    socket.on("call:incoming", (call) => {
      if (callRef.current || incomingCallRef.current) return
      incomingCallRef.current = call
      setIncomingCall(call)
      setError("")
      setStatus("incoming")
      onIncomingCall?.(call)
    })
    socket.on("call:answered", async (payload) => {
      const call = callRef.current
      const peer = peerConnectionRef.current
      if (!call || call.callId !== payload.callId || !peer) return
      try {
        call.answered = true
        setStatus("connecting")
        await peer.setRemoteDescription(payload.description)
        await flushRemoteCandidates()
      } catch (signalError) {
        finishCall(signalError.message || "Unable to connect the call.")
      }
    })
    socket.on("call:ice", async (payload) => {
      const call = callRef.current
      const incoming = incomingCallRef.current
      if (
        (call && call.callId !== payload.callId) ||
        (!call && incoming?.callId !== payload.callId)
      ) return
      const peer = peerConnectionRef.current
      if (!peer?.remoteDescription) {
        pendingRemoteCandidatesRef.current.push(payload.candidate)
        return
      }
      try {
        await peer.addIceCandidate(payload.candidate)
      } catch (candidateError) {
        setError(candidateError.message || "Unable to connect the call media.")
      }
    })
    socket.on("call:declined", (payload) => {
      if (callRef.current?.callId === payload.callId) {
        finishCall("The other participant declined the call.")
      }
    })
    socket.on("call:ended", (payload) => {
      if (callRef.current?.callId === payload.callId) {
        finishCall("The call has ended.")
      } else if (incomingCallRef.current?.callId === payload.callId) {
        finishCall("The caller ended the call.")
      }
    })
    socket.on("call:screen-share", (payload) => {
      if (callRef.current?.callId === payload.callId) {
        setRemoteIsSharing(payload.active)
      }
    })

    return () => {
      const activeCall = callRef.current
      if (activeCall) {
        socket.emit("call:end", {
          callId: activeCall.callId,
          conversationId: activeCall.conversationId,
        })
      }
      stopLocalMedia()
      socket.disconnect()
      socketRef.current = null
    }
  }, [finishCall, flushRemoteCandidates, onIncomingCall, setStatus, stopLocalMedia])

  const startCall = useCallback(async (conversationId, kind) => {
    if (!socketRef.current?.connected) {
      setError("The call service is offline. Refresh the inbox and try again.")
      return
    }
    if (callStateRef.current !== "idle") return
    setError("")
    const call = {
      callId: crypto.randomUUID(),
      conversationId,
      kind,
      signalingReady: false,
      answered: false,
      role: "caller",
    }
    callRef.current = call
    setActiveCall(call)
    setStatus("calling")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: kind === "video",
      })
      if (callRef.current !== call) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      localStreamRef.current = stream
      setLocalStream(stream)
      const peer = createPeerConnection(call)
      const description = await peer.createOffer()
      await peer.setLocalDescription(description)
      if (callRef.current !== call) return
      call.signalingReady = true
      await emitSignal(socketRef.current, "call:offer", {
        callId: call.callId,
        conversationId,
        kind,
        description: { type: peer.localDescription.type, sdp: peer.localDescription.sdp },
      })
      if (callRef.current !== call) {
        emitSignal(socketRef.current, "call:end", { callId: call.callId, conversationId })
          .catch((signalError) => setError(signalError.message))
        return
      }
      await sendQueuedCandidates()
      callTimeoutRef.current = window.setTimeout(() => {
        if (callRef.current?.callId === call.callId && callStateRef.current !== "connected") {
          emitSignal(socketRef.current, "call:end", {
            callId: call.callId,
            conversationId,
          }).catch((signalError) => setError(signalError.message))
          finishCall(call.answered
            ? "The call could not connect. Check your network and try again."
            : "No answer. You can try calling again.")
        }
      }, 45_000)
    } catch (callError) {
      if (callRef.current === call && call.signalingReady) {
        emitSignal(socketRef.current, "call:end", { callId: call.callId, conversationId })
          .catch((signalError) => setError(signalError.message))
      }
      if (callRef.current === call) {
        finishCall(callError.message || "Unable to start the call. Check camera and microphone permissions.")
      }
    }
  }, [createPeerConnection, finishCall, sendQueuedCandidates, setStatus])

  const acceptCall = useCallback(async () => {
    const invitation = incomingCallRef.current
    if (!invitation || callStateRef.current !== "incoming") return
    setError("")
    const call = {
      callId: invitation.callId,
      conversationId: invitation.conversationId,
      kind: invitation.kind,
      signalingReady: false,
      answered: true,
      role: "recipient",
      caller: invitation.caller,
    }
    callRef.current = call
    setActiveCall(call)
    setIncomingCall(null)
    setStatus("connecting")
    let answerAccepted = false
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: invitation.kind === "video",
      })
      if (callRef.current !== call) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      localStreamRef.current = stream
      setLocalStream(stream)
      const peer = createPeerConnection(call)
      await peer.setRemoteDescription(invitation.description)
      await flushRemoteCandidates()
      if (callRef.current !== call) return
      const answer = await peer.createAnswer()
      await peer.setLocalDescription(answer)
      await emitSignal(socketRef.current, "call:answer", {
        callId: call.callId,
        conversationId: call.conversationId,
        description: { type: peer.localDescription.type, sdp: peer.localDescription.sdp },
      })
      answerAccepted = true
      if (callRef.current !== call) return
      await sendQueuedCandidates()
      incomingCallRef.current = null
    } catch (callError) {
      if (callRef.current === call) {
        emitSignal(socketRef.current, answerAccepted ? "call:end" : "call:decline", {
          callId: call.callId,
          conversationId: call.conversationId,
        }).catch((signalError) => setError(signalError.message))
        finishCall(callError.message || "Unable to answer the call. Check camera and microphone permissions.")
      }
    }
  }, [createPeerConnection, finishCall, flushRemoteCandidates, sendQueuedCandidates, setStatus])

  const declineCall = useCallback(async () => {
    const invitation = incomingCallRef.current
    if (invitation) {
      try {
        await emitSignal(socketRef.current, "call:decline", {
          callId: invitation.callId,
          conversationId: invitation.conversationId,
        })
      } catch (signalError) {
        setError(signalError.message)
      }
    }
    finishCall()
  }, [finishCall])

  const endCall = useCallback(async () => {
    const call = callRef.current
    const invitation = incomingCallRef.current
    if (call && (call.signalingReady || call.role === "recipient")) {
      try {
        await emitSignal(socketRef.current, "call:end", {
          callId: call.callId,
          conversationId: call.conversationId,
        })
      } catch (signalError) {
        setError(signalError.message)
      }
    } else if (!call && invitation) {
      try {
        await emitSignal(socketRef.current, "call:decline", {
          callId: invitation.callId,
          conversationId: invitation.conversationId,
        })
      } catch (signalError) {
        setError(signalError.message)
      }
    }
    finishCall()
  }, [finishCall])

  const toggleMicrophone = useCallback(() => {
    const nextMuted = !isMuted
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted
    })
    setIsMuted(nextMuted)
  }, [isMuted])

  const toggleCamera = useCallback(() => {
    const nextCameraOff = !isCameraOff
    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !nextCameraOff
    })
    setIsCameraOff(nextCameraOff)
  }, [isCameraOff])

  const stopScreenShare = useCallback(async () => {
    const screenStream = screenStreamRef.current
    if (!screenStream) return
    screenStreamRef.current = null
    const peer = peerConnectionRef.current
    const videoSender = peer?.getSenders().find((sender) => sender.track?.kind === "video")
        || peer?.getTransceivers().find((item) => item.receiver.track.kind === "video")?.sender
    try {
      await videoSender?.replaceTrack(localStreamRef.current?.getVideoTracks()[0] || null)
      screenStream.getTracks().forEach((track) => track.stop())
      setScreenStream(null)
      const call = callRef.current
      if (call) {
        await emitSignal(socketRef.current, "call:screen-share", {
          callId: call.callId,
          conversationId: call.conversationId,
          active: false,
        })
      }
    } catch (shareError) {
      setError(shareError.message || "Unable to stop screen sharing.")
    }
  }, [])

  const toggleScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      await stopScreenShare()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      const videoTrack = stream.getVideoTracks()[0]
      const peer = peerConnectionRef.current
      const videoSender = peer?.getSenders().find((sender) => sender.track?.kind === "video")
          || peer?.getTransceivers().find((item) => item.receiver.track.kind === "video")?.sender
      if (!videoTrack || !videoSender) {
        stream.getTracks().forEach((track) => track.stop())
        throw new Error("Screen sharing is not available in this call.")
      }
      await videoSender.replaceTrack(videoTrack)
      screenStreamRef.current = stream
      setScreenStream(stream)
      videoTrack.onended = () => {
        stopScreenShare()
      }
      const call = callRef.current
      await emitSignal(socketRef.current, "call:screen-share", {
        callId: call.callId,
        conversationId: call.conversationId,
        active: true,
      })
    } catch (shareError) {
      if (shareError.name !== "NotAllowedError") {
        setError(shareError.message || "Unable to share your screen.")
      }
    }
  }, [stopScreenShare])

  return {
    acceptCall,
    activeCall,
    callState,
    declineCall,
    endCall,
    error,
    incomingCall,
    isCameraOff,
    isMuted,
    localStream,
    remoteIsSharing,
    remoteStream,
    screenStream,
    socketConnected,
    startCall,
    toggleCamera,
    toggleMicrophone,
    toggleScreenShare,
  }
}
