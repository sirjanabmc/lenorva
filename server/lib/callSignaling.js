const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const Conversation = require("../models/conversation.model");
const User = require("../models/user.model");

const callIdPattern = /^[0-9a-f-]{36}$/i;
const maxDescriptionLength = 200_000;

function acknowledge(callback, result) {
    if (typeof callback === "function") callback(result);
}

function readDescription(value, expectedType) {
    if (
        !value ||
        value.type !== expectedType ||
        typeof value.sdp !== "string" ||
        !value.sdp.trim() ||
        value.sdp.length > maxDescriptionLength
    ) {
        return null;
    }
    return { type: expectedType, sdp: value.sdp };
}

function createCallSignaling(server, allowedOrigins) {
    const io = new Server(server, {
        cors: {
            credentials: true,
            origin(origin, callback) {
                if (!origin || allowedOrigins.has(origin)) {
                    callback(null, true);
                } else {
                    callback(new Error("Origin is not allowed by CORS"));
                }
            },
        },
        maxHttpBufferSize: 250_000,
    });
    const activeCalls = new Map();
    const callByConversation = new Map();

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (typeof token !== "string" || !token) {
                return next(new Error("Please sign in to join calls."));
            }
            const payload = jwt.verify(token, process.env.JWT_SECRET);
            if (typeof payload.userId !== "string" || !mongoose.isValidObjectId(payload.userId)) {
                return next(new Error("Please sign in again."));
            }
            const user = await User.findById(payload.userId)
                .select("_id firstName lastName active")
                .lean();
            if (!user || user.active === false) {
                return next(new Error("Your account is unavailable."));
            }
            socket.data.user = {
                id: String(user._id),
                firstName: user.firstName,
                lastName: user.lastName,
            };
            return next();
        } catch {
            return next(new Error("Please sign in again."));
        }
    });

    io.on("connection", (socket) => {
        const currentUser = socket.data.user;
        const currentRoom = `user:${currentUser.id}`;
        socket.join(currentRoom);

        async function getCallAndPeer(callId, conversationId) {
            if (
                typeof callId !== "string" ||
                !callIdPattern.test(callId) ||
                typeof conversationId !== "string" ||
                !mongoose.isValidObjectId(conversationId)
            ) {
                return null;
            }
            const call = activeCalls.get(callId);
            if (!call || call.conversationId !== conversationId) return null;
            if (call.callerId !== currentUser.id && call.recipientId !== currentUser.id) return null;
            return {
                call,
                peerId: call.callerId === currentUser.id ? call.recipientId : call.callerId,
            };
        }

        socket.on("call:offer", async (payload = {}, callback) => {
            try {
                const { callId, conversationId, kind } = payload;
                const description = readDescription(payload.description, "offer");
                if (
                    typeof callId !== "string" ||
                    !callIdPattern.test(callId) ||
                    typeof conversationId !== "string" ||
                    !mongoose.isValidObjectId(conversationId) ||
                    !["audio", "video"].includes(kind) ||
                    !description
                ) {
                    return acknowledge(callback, { success: false, message: "Invalid call invitation." });
                }

                const conversation = await Conversation.findOne({
                    _id: conversationId,
                    $or: [{ student: currentUser.id }, { instructor: currentUser.id }],
                }).select("_id student instructor").lean();
                if (!conversation || String(conversation.student) === String(conversation.instructor)) {
                    return acknowledge(callback, { success: false, message: "Conversation not found." });
                }

                if (callByConversation.has(conversationId)) {
                    return acknowledge(callback, { success: false, message: "A call is already active in this conversation." });
                }
                const callerId = currentUser.id;
                const recipientId = String(
                    String(conversation.student) === callerId
                        ? conversation.instructor
                        : conversation.student
                );
                const recipientRoom = `user:${recipientId}`;
                if ((await io.in(recipientRoom).fetchSockets()).length === 0) {
                    return acknowledge(callback, { success: false, message: "The other participant is offline." });
                }

                const call = { callId, conversationId, callerId, recipientId, kind, status: "ringing" };
                activeCalls.set(callId, call);
                callByConversation.set(conversationId, callId);
                io.to(recipientRoom).emit("call:incoming", {
                    callId,
                    conversationId,
                    kind,
                    description,
                    caller: currentUser,
                });
                return acknowledge(callback, { success: true });
            } catch (error) {
                console.error("Call invitation failed:", error.message);
                return acknowledge(callback, { success: false, message: "Unable to start the call." });
            }
        });

        socket.on("call:answer", async (payload = {}, callback) => {
            const details = await getCallAndPeer(payload.callId, payload.conversationId);
            const description = readDescription(payload.description, "answer");
            if (
                !details ||
                details.call.recipientId !== currentUser.id ||
                details.call.status !== "ringing" ||
                !description
            ) {
                return acknowledge(callback, { success: false, message: "This call can no longer be answered." });
            }
            details.call.status = "answered";
            io.to(`user:${details.peerId}`).emit("call:answered", {
                callId: details.call.callId,
                conversationId: details.call.conversationId,
                description,
            });
            return acknowledge(callback, { success: true });
        });

        socket.on("call:ice", async (payload = {}, callback) => {
            const details = await getCallAndPeer(payload.callId, payload.conversationId);
            const candidate = payload.candidate;
            if (
                !details ||
                !candidate ||
                typeof candidate.candidate !== "string" ||
                candidate.candidate.length > 8192
            ) {
                return acknowledge(callback, { success: false, message: "Invalid call connection data." });
            }
            io.to(`user:${details.peerId}`).emit("call:ice", {
                callId: details.call.callId,
                conversationId: details.call.conversationId,
                candidate,
            });
            return acknowledge(callback, { success: true });
        });

        socket.on("call:decline", async (payload = {}, callback) => {
            const details = await getCallAndPeer(payload.callId, payload.conversationId);
            if (
                !details ||
                details.call.recipientId !== currentUser.id ||
                details.call.status !== "ringing"
            ) {
                return acknowledge(callback, { success: false, message: "This call can no longer be declined." });
            }
            activeCalls.delete(details.call.callId);
            callByConversation.delete(details.call.conversationId);
            io.to(`user:${details.peerId}`).emit("call:declined", {
                callId: details.call.callId,
                conversationId: details.call.conversationId,
            });
            return acknowledge(callback, { success: true });
        });

        socket.on("call:end", async (payload = {}, callback) => {
            const details = await getCallAndPeer(payload.callId, payload.conversationId);
            if (!details) {
                return acknowledge(callback, { success: false, message: "This call has already ended." });
            }
            activeCalls.delete(details.call.callId);
            callByConversation.delete(details.call.conversationId);
            io.to(`user:${details.peerId}`).emit("call:ended", {
                callId: details.call.callId,
                conversationId: details.call.conversationId,
            });
            return acknowledge(callback, { success: true });
        });

        socket.on("call:screen-share", async (payload = {}, callback) => {
            const details = await getCallAndPeer(payload.callId, payload.conversationId);
            if (!details || details.call.status !== "answered" || typeof payload.active !== "boolean") {
                return acknowledge(callback, { success: false, message: "Unable to update screen sharing." });
            }
            io.to(`user:${details.peerId}`).emit("call:screen-share", {
                callId: details.call.callId,
                conversationId: details.call.conversationId,
                active: payload.active,
            });
            return acknowledge(callback, { success: true });
        });

        socket.on("disconnect", async () => {
            try {
                if ((await io.in(currentRoom).fetchSockets()).length) return;
                for (const call of activeCalls.values()) {
                    if (call.callerId !== currentUser.id && call.recipientId !== currentUser.id) continue;
                    activeCalls.delete(call.callId);
                    callByConversation.delete(call.conversationId);
                    const peerId = call.callerId === currentUser.id ? call.recipientId : call.callerId;
                    io.to(`user:${peerId}`).emit("call:ended", {
                        callId: call.callId,
                        conversationId: call.conversationId,
                    });
                }
            } catch (error) {
                console.error("Unable to clean up disconnected calls:", error.message);
            }
        });
    });

    return io;
}

module.exports = { createCallSignaling };
