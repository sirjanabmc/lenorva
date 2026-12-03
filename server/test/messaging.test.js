const assert = require("node:assert/strict");
const test = require("node:test");
const Conversation = require("../models/conversation.model");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Message = require("../models/message.model");
const User = require("../models/user.model");
const {
    createStudentConversation,
    deleteInstructorConversationMessage,
    deleteStudentConversationMessage,
    editStudentConversationMessage,
    getInstructorConversationMessages,
    getStudentConversationMessages,
    listStudentConversations,
    sendInstructorConversationMessage,
} = require("../controllers/message.controller");

function responseRecorder() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test("message schema requires a non-empty body of at most 2,000 characters", async () => {
    const message = new Message({
        conversation: "507f1f77bcf86cd799439011",
        sender: "507f1f77bcf86cd799439012",
        recipient: "507f1f77bcf86cd799439013",
        body: "  Hello instructor  ",
    });
    await assert.doesNotReject(message.validate());
    assert.equal(message.body, "Hello instructor");

    message.body = " ".repeat(2001);
    await assert.rejects(message.validate());
    message.body = "x".repeat(2001);
    await assert.rejects(message.validate());

    message.body = "";
    message.unsentAt = new Date();
    await assert.doesNotReject(message.validate());
});

test("student conversation is keyed by instructor and message recipient is server-resolved", async () => {
    const originals = {
        courseExists: Course.exists,
        enrollmentDistinct: Enrollment.distinct,
        userFindOne: User.findOne,
        conversationFindOneAndUpdate: Conversation.findOneAndUpdate,
        messageCreate: Message.create,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const instructorId = "507f1f77bcf86cd799439012";
    const courseId = "507f1f77bcf86cd799439013";
    const conversationId = "507f1f77bcf86cd799439014";
    const messageId = "507f1f77bcf86cd799439015";
    let savedMessage;

    User.findOne = (filter) => ({
        select: async () => {
            assert.deepEqual(filter, { _id: instructorId, active: { $ne: false } });
            return { _id: instructorId, firstName: "Course", lastName: "Instructor" };
        },
    });
    Enrollment.distinct = async (field, filter) => {
        assert.equal(field, "course");
        assert.deepEqual(filter, { student: studentId });
        return [courseId, "507f1f77bcf86cd799439020"];
    };
    Course.exists = async (filter) => {
        assert.deepEqual(filter, {
            _id: { $in: [courseId, "507f1f77bcf86cd799439020"] },
            instructor: instructorId,
        });
        return { _id: courseId };
    };
    Conversation.findOneAndUpdate = async (filter, update, options) => {
        assert.deepEqual(filter, { student: studentId, instructor: instructorId });
        assert.deepEqual(update, { $setOnInsert: filter });
        assert.equal(options.upsert, true);
        return { _id: conversationId };
    };
    Message.create = async (message) => {
        savedMessage = message;
        return { _id: messageId, ...message, createdAt: new Date(), readAt: null };
    };

    try {
        const response = responseRecorder();
        await createStudentConversation({
            body: { instructorId, message: "  I need help with lesson one.  " },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(response.body.conversation.id, conversationId);
        assert.equal(response.body.conversation.instructor.firstName, "Course");
        assert.equal(savedMessage.sender, studentId);
        assert.equal(savedMessage.recipient, instructorId);
        assert.equal(savedMessage.body, "I need help with lesson one.");
    } finally {
        Course.exists = originals.courseExists;
        Enrollment.distinct = originals.enrollmentDistinct;
        User.findOne = originals.userFindOne;
        Conversation.findOneAndUpdate = originals.conversationFindOneAndUpdate;
        Message.create = originals.messageCreate;
    }
});

test("student cannot message an instructor they are not enrolled with", async () => {
    const originals = {
        courseExists: Course.exists,
        enrollmentDistinct: Enrollment.distinct,
        userFindOne: User.findOne,
        messageCreate: Message.create,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const instructorId = "507f1f77bcf86cd799439012";
    User.findOne = () => ({
        select: async () => ({ _id: instructorId, firstName: "Other", lastName: "Instructor" }),
    });
    Enrollment.distinct = async () => ["507f1f77bcf86cd799439013"];
    Course.exists = async () => null;
    Message.create = async () => {
        assert.fail("Messages must not be sent to a non-enrolled instructor.");
    };

    try {
        const response = responseRecorder();
        await createStudentConversation({
            body: { instructorId, message: "Please help." },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 403);
    } finally {
        Course.exists = originals.courseExists;
        Enrollment.distinct = originals.enrollmentDistinct;
        User.findOne = originals.userFindOne;
        Message.create = originals.messageCreate;
    }
});

test("student cannot start a conversation with their own instructor account", async () => {
    const originals = {
        userFindOne: User.findOne,
    };
    const studentId = "507f1f77bcf86cd799439011";
    User.findOne = async () => {
        assert.fail("Self-conversations must be rejected before loading an instructor.");
    };

    try {
        const response = responseRecorder();
        await createStudentConversation({
            body: { instructorId: studentId, message: "Please help." },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 409);
    } finally {
        User.findOne = originals.userFindOne;
    }
});

test("instructor cannot read a conversation addressed to another instructor", async () => {
    const originalFindOne = Conversation.findOne;
    const otherInstructorId = "507f1f77bcf86cd799439017";
    let filter;
    Conversation.findOne = (query) => {
        filter = query;
        return { select: async () => null };
    };

    try {
        const response = responseRecorder();
        await getInstructorConversationMessages({
            params: { conversationId: "507f1f77bcf86cd799439014" },
            user: { _id: otherInstructorId },
        }, response);
        assert.deepEqual(filter, {
            _id: "507f1f77bcf86cd799439014",
            instructor: otherInstructorId,
        });
        assert.equal(response.statusCode, 404);
    } finally {
        Conversation.findOne = originalFindOne;
    }
});

test("student cannot read another student's conversation", async () => {
    const originalFindOne = Conversation.findOne;
    const studentId = "507f1f77bcf86cd799439019";
    let filter;
    Conversation.findOne = (query) => {
        filter = query;
        return { select: async () => null };
    };

    try {
        const response = responseRecorder();
        await getStudentConversationMessages({
            params: { conversationId: "507f1f77bcf86cd799439014" },
            user: { _id: studentId },
        }, response);
        assert.deepEqual(filter, {
            _id: "507f1f77bcf86cd799439014",
            student: studentId,
        });
        assert.equal(response.statusCode, 404);
    } finally {
        Conversation.findOne = originalFindOne;
    }
});

test("legacy course-specific threads are merged into one instructor conversation", async () => {
    const originals = {
        conversationFind: Conversation.find,
        conversationDeleteMany: Conversation.deleteMany,
        messageUpdateMany: Message.updateMany,
        messageAggregate: Message.aggregate,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const instructorId = "507f1f77bcf86cd799439012";
    const canonicalId = "507f1f77bcf86cd799439014";
    const duplicateId = "507f1f77bcf86cd799439015";
    let removedConversations;
    let movedMessages;
    Conversation.find = (filter) => {
        assert.deepEqual(filter, { student: studentId });
        return {
            populate() { return this; },
            lean: async () => [
                {
                    _id: canonicalId,
                    student: { _id: studentId, firstName: "Student", lastName: "One" },
                    instructor: { _id: instructorId, firstName: "Teacher", lastName: "One" },
                    createdAt: new Date("2026-01-01T00:00:00Z"),
                },
                {
                    _id: duplicateId,
                    student: { _id: studentId, firstName: "Student", lastName: "One" },
                    instructor: { _id: instructorId, firstName: "Teacher", lastName: "One" },
                    createdAt: new Date("2026-02-01T00:00:00Z"),
                },
            ],
        };
    };
    Message.updateMany = async (filter, update) => {
        movedMessages = { filter, update };
        return { modifiedCount: 2 };
    };
    Conversation.deleteMany = async (filter) => {
        removedConversations = filter;
        return { deletedCount: 1 };
    };
    Message.aggregate = async (pipeline) => {
        assert.deepEqual(pipeline[0].$match.conversation.$in, [canonicalId]);
        return [];
    };

    try {
        const response = responseRecorder();
        await listStudentConversations({ user: { _id: studentId } }, response);
        assert.equal(response.body.conversations.length, 1);
        assert.equal(response.body.conversations[0].id, canonicalId);
        assert.equal(response.body.conversations[0].instructor.id, instructorId);
        assert.deepEqual(movedMessages.filter, { conversation: { $in: [duplicateId] } });
        assert.deepEqual(movedMessages.update, { $set: { conversation: canonicalId } });
        assert.deepEqual(removedConversations, { _id: { $in: [duplicateId] } });
    } finally {
        Conversation.find = originals.conversationFind;
        Conversation.deleteMany = originals.conversationDeleteMany;
        Message.updateMany = originals.messageUpdateMany;
        Message.aggregate = originals.messageAggregate;
    }
});

test("instructor reply is sent only to the student in that conversation", async () => {
    const originals = {
        conversationFindOne: Conversation.findOne,
        messageCreate: Message.create,
    };
    const instructorId = "507f1f77bcf86cd799439012";
    const studentId = "507f1f77bcf86cd799439011";
    const conversationId = "507f1f77bcf86cd799439014";
    let savedMessage;
    Conversation.findOne = (filter) => ({
        select: async () => {
            assert.deepEqual(filter, { _id: conversationId, instructor: instructorId });
            return { _id: conversationId, student: studentId, instructor: instructorId };
        },
    });
    Message.create = async (message) => {
        savedMessage = message;
        return { _id: "507f1f77bcf86cd799439018", ...message, createdAt: new Date(), readAt: null };
    };

    try {
        const response = responseRecorder();
        await sendInstructorConversationMessage({
            params: { conversationId },
            body: { message: "I can help.", recipient: "507f1f77bcf86cd799439019" },
            user: { _id: instructorId },
        }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(savedMessage.sender, instructorId);
        assert.equal(savedMessage.recipient, studentId);
        assert.equal(response.body.message.body, "I can help.");
    } finally {
        Conversation.findOne = originals.conversationFindOne;
        Message.create = originals.messageCreate;
    }
});

test("message editing is limited to the sender in a conversation they participate in", async () => {
    const originals = {
        conversationFindOne: Conversation.findOne,
        messageFindOne: Message.findOne,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const conversationId = "507f1f77bcf86cd799439014";
    const messageId = "507f1f77bcf86cd799439018";
    const message = {
        _id: messageId,
        conversation: conversationId,
        sender: studentId,
        body: "Updated message",
        attachment: { url: "/uploads/messages/photo.jpg", kind: "image", fileName: "photo.jpg" },
        editedAt: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        readAt: null,
        unsentAt: null,
        async save() { },
    };
    let capturedMessageFilter;
    Conversation.findOne = () => ({
        select: async () => ({ _id: conversationId }),
    });
    Message.findOne = async (filter) => {
        capturedMessageFilter = filter;
        return message.sender === filter.sender ? message : null;
    };

    try {
        const response = responseRecorder();
        await editStudentConversationMessage({
            params: { conversationId, messageId },
            body: { message: "  Updated message  " },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(capturedMessageFilter.sender, studentId);
        assert.equal(message.body, "Updated message");
        assert.ok(message.editedAt instanceof Date);
        assert.equal(response.body.message.body, "Updated message");

        const otherUserResponse = responseRecorder();
        await editStudentConversationMessage({
            params: { conversationId, messageId },
            body: { message: "An edit by the other person." },
            user: { _id: "507f1f77bcf86cd799439012" },
        }, otherUserResponse);
        assert.equal(otherUserResponse.statusCode, 404);
    } finally {
        Conversation.findOne = originals.conversationFindOne;
        Message.findOne = originals.messageFindOne;
    }
});

test("participants can unsend messages for everyone", async () => {
    const originals = {
        conversationFindOne: Conversation.findOne,
        messageFindOne: Message.findOne,
        messageFindOneAndUpdate: Message.findOneAndUpdate,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const conversationId = "507f1f77bcf86cd799439014";
    const messageId = "507f1f77bcf86cd799439018";
    let capturedFilter;
    let capturedUpdate;
    Conversation.findOne = () => ({
        select: async () => ({ _id: conversationId }),
    });
    Message.findOne = () => ({
        select: async () => ({ attachment: undefined }),
    });
    Message.findOneAndUpdate = async (filter, update) => {
        capturedFilter = filter;
        capturedUpdate = update;
        return {
            _id: messageId,
            sender: studentId,
            body: "",
            attachment: undefined,
            createdAt: new Date("2026-01-01T00:00:00Z"),
            readAt: null,
            unsentAt: new Date(),
        };
    };

    try {
        const response = responseRecorder();
        await deleteInstructorConversationMessage({
            params: { conversationId, messageId },
            body: { mode: "everyone" },
            user: { _id: "507f1f77bcf86cd799439012" },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(capturedFilter, {
            _id: messageId,
            conversation: conversationId,
            unsentAt: null,
        });
        assert.equal(capturedUpdate.$set.body, "");
        assert.ok(capturedUpdate.$set.unsentAt instanceof Date);
        assert.deepEqual(capturedUpdate.$unset, { attachment: 1 });
        assert.equal(response.body.message.unsent, true);
        assert.equal(response.body.message.attachment, null);
    } finally {
        Conversation.findOne = originals.conversationFindOne;
        Message.findOne = originals.messageFindOne;
        Message.findOneAndUpdate = originals.messageFindOneAndUpdate;
    }
});

test("delete for me hides a message only from the requesting participant", async () => {
    const originals = {
        conversationFindOne: Conversation.findOne,
        messageFindOneAndUpdate: Message.findOneAndUpdate,
    };
    const studentId = "507f1f77bcf86cd799439011";
    const conversationId = "507f1f77bcf86cd799439014";
    const messageId = "507f1f77bcf86cd799439018";
    let capturedFilter;
    let capturedUpdate;
    Conversation.findOne = () => ({
        select: async () => ({ _id: conversationId }),
    });
    Message.findOneAndUpdate = async (filter, update) => {
        capturedFilter = filter;
        capturedUpdate = update;
        return { _id: messageId };
    };

    try {
        const response = responseRecorder();
        await deleteStudentConversationMessage({
            params: { conversationId, messageId },
            body: { mode: "me" },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(capturedFilter, { _id: messageId, conversation: conversationId });
        assert.deepEqual(capturedUpdate, { $addToSet: { deletedFor: studentId } });
        assert.equal(response.body.deletedFor, "me");
    } finally {
        Conversation.findOne = originals.conversationFindOne;
        Message.findOneAndUpdate = originals.messageFindOneAndUpdate;
    }
});
