const mongoose = require("mongoose");
const Conversation = require("../models/conversation.model");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Message = require("../models/message.model");
const User = require("../models/user.model");
const {
    deleteMessageMedia,
    removeTemporaryMessageMedia,
    saveMessageMedia,
} = require("../lib/messageMedia");

const MAX_MESSAGE_LENGTH = 2000;

function serializeMessage(message) {
    return {
        id: String(message._id),
        senderId: String(message.sender),
        body: message.body,
        attachment: message.attachment?.url
            ? {
                kind: message.attachment.kind,
                url: message.attachment.url,
                fileName: message.attachment.fileName,
                mimeType: message.attachment.mimeType,
                size: message.attachment.size,
            }
            : null,
        createdAt: message.createdAt,
        editedAt: message.editedAt,
        unsent: Boolean(message.unsentAt),
        readAt: message.readAt,
    };
}

function serializePerson(person) {
    if (!person) return null;
    return {
        id: String(person._id),
        firstName: person.firstName,
        lastName: person.lastName,
    };
}

function serializeConversation(conversation, latest) {
    return {
        id: String(conversation._id),
        student: serializePerson(conversation.student),
        instructor: serializePerson(conversation.instructor),
        latestMessage: latest?.latestMessage
            ? serializeMessage(latest.latestMessage)
            : null,
        unreadCount: latest?.unreadCount || 0,
    };
}

function getPersonId(person) {
    return String(person?._id || person);
}

async function mergeLegacyCourseThreads(conversations) {
    const groups = new Map();
    for (const conversation of conversations) {
        const key = `${getPersonId(conversation.student)}:${getPersonId(conversation.instructor)}`;
        const group = groups.get(key) || [];
        group.push(conversation);
        groups.set(key, group);
    }

    const merged = [];
    for (const group of groups.values()) {
        group.sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt));
        const [canonical, ...duplicates] = group;
        if (duplicates.length) {
            const duplicateIds = duplicates.map((conversation) => conversation._id);
            await Message.updateMany(
                { conversation: { $in: duplicateIds } },
                { $set: { conversation: canonical._id } }
            );
            await Conversation.deleteMany({ _id: { $in: duplicateIds } });
        }
        if (getPersonId(canonical.student) !== getPersonId(canonical.instructor)) {
            merged.push(canonical);
        }
    }
    return merged;
}

function validatedMessage(body) {
    if (typeof body !== "string" || !body.trim() || body.trim().length > MAX_MESSAGE_LENGTH) {
        return null;
    }
    return body.trim();
}

function reportFailure(res, error, message) {
    console.error(message, error);
    return res.status(500).json({ success: false, message });
}

async function listConversations(req, res, participantField, errorMessage) {
    try {
        const conversations = await Conversation.find({
            [participantField]: req.user._id,
        })
            .populate("student", "firstName lastName")
            .populate("instructor", "firstName lastName")
            .lean();

        if (!conversations.length) {
            return res.json({ success: true, conversations: [] });
        }

        const participantConversations = await mergeLegacyCourseThreads(conversations);
        if (!participantConversations.length) {
            return res.json({ success: true, conversations: [] });
        }

        const conversationIds = participantConversations.map((conversation) => conversation._id);
        const userId = new mongoose.Types.ObjectId(String(req.user._id));
        const latestMessages = await Message.aggregate([
            {
                $match: {
                    conversation: { $in: conversationIds },
                    deletedFor: { $ne: userId },
                },
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: "$conversation",
                    latestMessage: { $first: "$$ROOT" },
                    unreadCount: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$recipient", userId] },
                                        { $eq: ["$readAt", null] },
                                        { $eq: ["$unsentAt", null] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]);
        const latestByConversation = new Map(
            latestMessages.map((entry) => [String(entry._id), entry])
        );
        const result = participantConversations
            .map((conversation) => serializeConversation(
                conversation,
                latestByConversation.get(String(conversation._id))
            ))
            .sort((left, right) => (
                new Date(right.latestMessage?.createdAt || 0)
                - new Date(left.latestMessage?.createdAt || 0)
            ));

        return res.json({ success: true, conversations: result });
    } catch (error) {
        return reportFailure(res, error, errorMessage);
    }
}

async function getConversationMessages(req, res, participantField, errorMessage) {
    const { conversationId } = req.params;
    if (!mongoose.isValidObjectId(conversationId)) {
        return res.status(400).json({ success: false, message: "Select a valid conversation." });
    }

    try {
        const filter = { _id: conversationId, [participantField]: req.user._id };
        const conversation = await Conversation.findOne(filter).select("_id student instructor");
        if (!conversation
            || getPersonId(conversation.student) === getPersonId(conversation.instructor)) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }

        await Message.updateMany(
            {
                conversation: conversation._id,
                recipient: req.user._id,
                readAt: null,
                unsentAt: null,
                deletedFor: { $ne: req.user._id },
            },
            { $set: { readAt: new Date() } }
        );
        const messages = await Message.find({
            conversation: conversation._id,
            deletedFor: { $ne: req.user._id },
        })
            .sort({ createdAt: 1 })
            .lean();
        return res.json({
            success: true,
            messages: messages.map(serializeMessage),
        });
    } catch (error) {
        return reportFailure(res, error, errorMessage);
    }
}

async function sendConversationMessage(req, res, participantField, errorMessage) {
    const { conversationId } = req.params;
    const body = validatedMessage(req.body?.message);
    if (!mongoose.isValidObjectId(conversationId)) {
        return res.status(400).json({ success: false, message: "Select a valid conversation." });
    }
    if (!body) {
        return res.status(400).json({
            success: false,
            message: `Write a message of 1 to ${MAX_MESSAGE_LENGTH} characters.`,
        });
    }

    try {
        const conversation = await Conversation.findOne({
            _id: conversationId,
            [participantField]: req.user._id,
        }).select("_id student instructor");
        if (!conversation
            || getPersonId(conversation.student) === getPersonId(conversation.instructor)) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }

        const recipient = participantField === "student"
            ? conversation.instructor
            : conversation.student;
        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            recipient,
            body,
        });
        return res.status(201).json({
            success: true,
            message: serializeMessage(message),
        });
    } catch (error) {
        return reportFailure(res, error, errorMessage);
    }
}

async function sendConversationAttachment(req, res, participantField, errorMessage) {
    const { conversationId } = req.params;
    const caption = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!mongoose.isValidObjectId(conversationId)) {
        await removeTemporaryMessageMedia(req.file?.path);
        return res.status(400).json({ success: false, message: "Select a valid conversation." });
    }
    if (!req.file) {
        return res.status(400).json({ success: false, message: "Choose an image or video to attach." });
    }
    if (caption.length > MAX_MESSAGE_LENGTH) {
        await removeTemporaryMessageMedia(req.file.path);
        return res.status(400).json({
            success: false,
            message: `Keep the caption under ${MAX_MESSAGE_LENGTH} characters.`,
        });
    }

    let attachment;
    try {
        const conversation = await Conversation.findOne({
            _id: conversationId,
            [participantField]: req.user._id,
        }).select("_id student instructor");
        if (!conversation
            || getPersonId(conversation.student) === getPersonId(conversation.instructor)) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }

        const recipient = participantField === "student"
            ? conversation.instructor
            : conversation.student;
        attachment = await saveMessageMedia(req.file);
        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            recipient,
            body: caption,
            attachment,
        });
        return res.status(201).json({
            success: true,
            message: serializeMessage(message),
        });
    } catch (error) {
        if (attachment?.url) {
            await deleteMessageMedia(attachment.url).catch((cleanupError) => {
                console.error("Unable to remove an unsaved message attachment:", cleanupError.message);
            });
        }
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        return reportFailure(res, error, errorMessage);
    } finally {
        await removeTemporaryMessageMedia(req.file.path);
    }
}

async function updateConversationMessage(req, res, participantField, errorMessage) {
    const { conversationId, messageId } = req.params;
    if (!mongoose.isValidObjectId(conversationId) || !mongoose.isValidObjectId(messageId)) {
        await removeTemporaryMessageMedia(req.file?.path);
        return res.status(400).json({ success: false, message: "Select a valid message." });
    }

    const body = typeof req.body?.message === "string" ? req.body.message.trim() : null;
    if (body === null || body.length > MAX_MESSAGE_LENGTH) {
        await removeTemporaryMessageMedia(req.file?.path);
        return res.status(400).json({
            success: false,
            message: `Write a message of at most ${MAX_MESSAGE_LENGTH} characters.`,
        });
    }

    let replacementAttachment;
    try {
        const conversation = await Conversation.findOne({
            _id: conversationId,
            [participantField]: req.user._id,
        }).select("_id");
        if (!conversation) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }

        const message = await Message.findOne({
            _id: messageId,
            conversation: conversation._id,
            sender: req.user._id,
            unsentAt: null,
        });
        if (!message) {
            return res.status(404).json({ success: false, message: "You can only edit your own available messages." });
        }
        const removeAttachment = req.body?.removeAttachment === true
            || req.body?.removeAttachment === "true";
        if (!body && !req.file && (!message.attachment?.url || removeAttachment)) {
            return res.status(400).json({
                success: false,
                message: "A message must contain text or an attachment.",
            });
        }

        const previousAttachmentUrl = message.attachment?.url;
        if (req.file) {
            replacementAttachment = await saveMessageMedia(req.file);
            message.attachment = replacementAttachment;
        } else if (removeAttachment) {
            message.attachment = undefined;
        }
        message.body = body;
        message.editedAt = new Date();
        await message.save();

        if ((req.file || removeAttachment) && previousAttachmentUrl) {
            await deleteMessageMedia(previousAttachmentUrl).catch((cleanupError) => {
                console.error("Unable to remove an edited message attachment:", cleanupError.message);
            });
        }
        return res.json({ success: true, message: serializeMessage(message) });
    } catch (error) {
        if (replacementAttachment?.url) {
            await deleteMessageMedia(replacementAttachment.url).catch((cleanupError) => {
                console.error("Unable to remove an unsaved replacement attachment:", cleanupError.message);
            });
        }
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        return reportFailure(res, error, errorMessage);
    } finally {
        await removeTemporaryMessageMedia(req.file?.path);
    }
}

async function deleteConversationMessage(req, res, participantField, errorMessage) {
    const { conversationId, messageId } = req.params;
    const mode = req.body?.mode;
    if (!mongoose.isValidObjectId(conversationId) || !mongoose.isValidObjectId(messageId)) {
        return res.status(400).json({ success: false, message: "Select a valid message." });
    }
    if (!["me", "everyone"].includes(mode)) {
        return res.status(400).json({ success: false, message: "Choose whether to delete this message for you or everyone." });
    }

    try {
        const conversation = await Conversation.findOne({
            _id: conversationId,
            [participantField]: req.user._id,
        }).select("_id");
        if (!conversation) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }

        if (mode === "me") {
            const message = await Message.findOneAndUpdate(
                { _id: messageId, conversation: conversation._id },
                { $addToSet: { deletedFor: req.user._id } },
                { new: true }
            );
            if (!message) {
                return res.status(404).json({ success: false, message: "Message not found." });
            }
            return res.json({ success: true, deletedFor: "me", messageId });
        }

        const existingMessage = await Message.findOne({
            _id: messageId,
            conversation: conversation._id,
            unsentAt: null,
        }).select("attachment");
        if (!existingMessage) {
            return res.status(404).json({ success: false, message: "Message not found or already unsent." });
        }
        const message = await Message.findOneAndUpdate(
            { _id: messageId, conversation: conversation._id, unsentAt: null },
            {
                $set: { body: "", unsentAt: new Date() },
                $unset: { attachment: 1 },
            },
            { new: true }
        );
        if (!message) {
            return res.status(404).json({ success: false, message: "Message not found or already unsent." });
        }
        if (existingMessage.attachment?.url) {
            await deleteMessageMedia(existingMessage.attachment.url).catch((cleanupError) => {
                console.error("Unable to remove an unsent message attachment:", cleanupError.message);
            });
        }
        return res.json({
            success: true,
            deletedFor: "everyone",
            message: serializeMessage(message),
        });
    } catch (error) {
        return reportFailure(res, error, errorMessage);
    }
}

async function listStudentConversations(req, res) {
    return listConversations(
        req,
        res,
        "student",
        "Unable to load your conversations."
    );
}

async function createStudentConversation(req, res) {
    const { instructorId } = req.body || {};
    const body = validatedMessage(req.body?.message);
    if (!mongoose.isValidObjectId(instructorId)) {
        return res.status(400).json({ success: false, message: "Select a valid instructor." });
    }
    if (!body) {
        return res.status(400).json({
            success: false,
            message: `Write a message of 1 to ${MAX_MESSAGE_LENGTH} characters.`,
        });
    }

    try {
        if (String(req.user._id) === String(instructorId)) {
            return res.status(409).json({ success: false, message: "You cannot start a conversation with yourself." });
        }

        const instructor = await User.findOne({
            _id: instructorId,
            active: { $ne: false },
        }).select("_id firstName lastName");
        if (!instructor) {
            return res.status(404).json({ success: false, message: "Instructor not found." });
        }

        const enrolledCourseIds = await Enrollment.distinct("course", {
            student: req.user._id,
        });
        const eligible = await Course.exists({
            _id: { $in: enrolledCourseIds },
            instructor: instructor._id,
        });
        if (!eligible) {
            return res.status(403).json({
                success: false,
                message: "You can message instructors of courses you are enrolled in.",
            });
        }

        const participants = {
            student: req.user._id,
            instructor: instructor._id,
        };
        let conversation;
        try {
            conversation = await Conversation.findOneAndUpdate(
                participants,
                { $setOnInsert: participants },
                { new: true, upsert: true, setDefaultsOnInsert: true }
            );
        } catch (error) {
            if (error.code !== 11000) throw error;
            conversation = await Conversation.findOne(participants);
        }
        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            recipient: instructor._id,
            body,
        });

        return res.status(201).json({
            success: true,
            conversation: {
                id: String(conversation._id),
                student: { id: String(req.user._id) },
                instructor: serializePerson(instructor),
            },
            message: serializeMessage(message),
        });
    } catch (error) {
        return reportFailure(res, error, "Unable to send your message.");
    }
}

async function listStudentMessageInstructors(req, res) {
    try {
        const courseIds = await Enrollment.distinct("course", { student: req.user._id });
        if (!courseIds.length) {
            return res.json({ success: true, instructors: [] });
        }
        const instructorIds = await Course.distinct("instructor", {
            _id: { $in: courseIds },
            instructor: { $ne: null },
        });
        const instructors = await User.find({
            _id: { $in: instructorIds.filter((id) => String(id) !== String(req.user._id)) },
            active: { $ne: false },
        })
            .select("_id firstName lastName")
            .sort({ firstName: 1, lastName: 1 })
            .lean();
        return res.json({
            success: true,
            instructors: instructors.map(serializePerson),
        });
    } catch (error) {
        return reportFailure(res, error, "Unable to load instructors you can message.");
    }
}

async function listInstructorConversations(req, res) {
    return listConversations(
        req,
        res,
        "instructor",
        "Unable to load your conversations."
    );
}

async function getStudentConversationMessages(req, res) {
    return getConversationMessages(
        req,
        res,
        "student",
        "Unable to load this conversation."
    );
}

async function getInstructorConversationMessages(req, res) {
    return getConversationMessages(
        req,
        res,
        "instructor",
        "Unable to load this conversation."
    );
}

async function sendStudentConversationMessage(req, res) {
    return sendConversationMessage(
        req,
        res,
        "student",
        "Unable to send your message."
    );
}

async function sendInstructorConversationMessage(req, res) {
    return sendConversationMessage(
        req,
        res,
        "instructor",
        "Unable to send your reply."
    );
}

async function sendStudentConversationAttachment(req, res) {
    return sendConversationAttachment(
        req,
        res,
        "student",
        "Unable to send your attachment."
    );
}

async function sendInstructorConversationAttachment(req, res) {
    return sendConversationAttachment(
        req,
        res,
        "instructor",
        "Unable to send your attachment."
    );
}

async function editStudentConversationMessage(req, res) {
    return updateConversationMessage(req, res, "student", "Unable to edit your message.");
}

async function editInstructorConversationMessage(req, res) {
    return updateConversationMessage(req, res, "instructor", "Unable to edit your message.");
}

async function deleteStudentConversationMessage(req, res) {
    return deleteConversationMessage(req, res, "student", "Unable to delete your message.");
}

async function deleteInstructorConversationMessage(req, res) {
    return deleteConversationMessage(req, res, "instructor", "Unable to delete your message.");
}

module.exports = {
    createStudentConversation,
    deleteInstructorConversationMessage,
    deleteStudentConversationMessage,
    editInstructorConversationMessage,
    editStudentConversationMessage,
    getInstructorConversationMessages,
    getStudentConversationMessages,
    listInstructorConversations,
    listStudentMessageInstructors,
    listStudentConversations,
    sendInstructorConversationAttachment,
    sendInstructorConversationMessage,
    sendStudentConversationAttachment,
    sendStudentConversationMessage,
};
