const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");
const Conversation = require("../models/conversation.model");
const Course = require("../models/course.model");
const Assessment = require("../models/assessment.model");
const AssessmentSubmission = require("../models/assessmentSubmission.model");
const Enrollment = require("../models/enrollment.model");
const Message = require("../models/message.model");
const Payment = require("../models/payment.model");
const Review = require("../models/review.model");
const User = require("../models/user.model");
const { deleteAdminInstructor } = require("../controllers/instructorAdmin.controller");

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

test("instructor deletion removes owned learning records in one transaction", async () => {
    const originals = {
        startSession: mongoose.startSession,
        userFindById: User.findById,
        userDeleteOne: User.deleteOne,
        courseFind: Course.find,
        courseDeleteMany: Course.deleteMany,
        enrollmentDeleteMany: Enrollment.deleteMany,
        assessmentDeleteMany: Assessment.deleteMany,
        assessmentSubmissionDeleteMany: AssessmentSubmission.deleteMany,
        reviewDeleteMany: Review.deleteMany,
        paymentDeleteMany: Payment.deleteMany,
        conversationFind: Conversation.find,
        conversationDeleteMany: Conversation.deleteMany,
        messageDeleteMany: Message.deleteMany,
    };
    const instructorId = "507f1f77bcf86cd799439011";
    const courseId = "507f1f77bcf86cd799439012";
    const conversationId = "507f1f77bcf86cd799439013";
    const deletedFilters = {};
    let transactionCount = 0;
    let sessionEnded = false;
    const session = {
        async withTransaction(operation) {
            transactionCount += 1;
            await operation();
        },
        async endSession() {
            sessionEnded = true;
        },
    };

    mongoose.startSession = async () => session;
    User.findById = () => ({
        session: async () => ({
            _id: instructorId,
            role: "instructor",
            roles: ["student"],
            photoUrl: `/uploads/${"a".repeat(32)}.png`,
        }),
    });
    Course.find = () => ({
        select: () => ({
            session: () => ({
                lean: async () => [{
                    _id: courseId,
                    thumbnailUrl: `/uploads/course-covers/${"b".repeat(32)}.jpg`,
                    lessons: [{ videoUrl: `/uploads/course-videos/${"c".repeat(32)}.mp4` }],
                }],
            }),
        }),
    });
    Conversation.find = (filter) => {
        deletedFilters.conversationLookup = filter;
        return {
            select() { return this; },
            session() { return this; },
            lean: async () => [{ _id: conversationId }],
        };
    };
    Enrollment.deleteMany = async (filter) => {
        deletedFilters.enrollments = filter;
        return { deletedCount: 2 };
    };
    Assessment.deleteMany = async (filter) => {
        deletedFilters.assessments = filter;
        return { deletedCount: 3 };
    };
    AssessmentSubmission.deleteMany = async (filter) => {
        deletedFilters.assessmentSubmissions = filter;
        return { deletedCount: 4 };
    };
    Review.deleteMany = async (filter) => {
        deletedFilters.reviews = filter;
        return { deletedCount: 1 };
    };
    Payment.deleteMany = async (filter) => {
        deletedFilters.payments = filter;
        return { deletedCount: 3 };
    };
    Message.deleteMany = async (filter) => {
        deletedFilters.messages = filter;
        return { deletedCount: 4 };
    };
    Conversation.deleteMany = async (filter) => {
        deletedFilters.conversations = filter;
        return { deletedCount: 1 };
    };
    Course.deleteMany = async (filter) => {
        deletedFilters.courses = filter;
        return { deletedCount: 1 };
    };
    User.deleteOne = async (filter) => {
        deletedFilters.user = filter;
        return { deletedCount: 1 };
    };

    try {
        const response = responseRecorder();
        await deleteAdminInstructor({ params: { instructorId } }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(response.body.deleted, {
            courses: 1,
            enrollments: 2,
            assessments: 3,
            assessmentSubmissions: 4,
            reviews: 1,
            payments: 3,
            conversations: 1,
            messages: 4,
        });
        assert.equal(transactionCount, 1);
        assert.equal(sessionEnded, true);
        assert.deepEqual(deletedFilters.user, { _id: instructorId });
        assert.deepEqual(deletedFilters.courses, { instructor: instructorId });
        assert.deepEqual(deletedFilters.enrollments.$or[0].course.$in, [courseId]);
        assert.equal(deletedFilters.enrollments.$or[1].student, instructorId);
        assert.deepEqual(deletedFilters.assessments, { course: { $in: [courseId] } });
        assert.deepEqual(deletedFilters.assessmentSubmissions.$or, [
            { course: { $in: [courseId] } },
            { student: instructorId },
        ]);
        assert.equal(deletedFilters.reviews.$or[0].course.$in[0], courseId);
        assert.equal(deletedFilters.payments.$or[0].course.$in[0], courseId);
        assert.deepEqual(deletedFilters.conversationLookup.$or, [
            { instructor: instructorId },
            { student: instructorId },
        ]);
        assert.deepEqual(deletedFilters.messages, { conversation: { $in: [conversationId] } });
        assert.deepEqual(deletedFilters.conversations.$or, [
            { instructor: instructorId },
            { student: instructorId },
        ]);
    } finally {
        mongoose.startSession = originals.startSession;
        User.findById = originals.userFindById;
        User.deleteOne = originals.userDeleteOne;
        Course.find = originals.courseFind;
        Course.deleteMany = originals.courseDeleteMany;
        Enrollment.deleteMany = originals.enrollmentDeleteMany;
        Assessment.deleteMany = originals.assessmentDeleteMany;
        AssessmentSubmission.deleteMany = originals.assessmentSubmissionDeleteMany;
        Review.deleteMany = originals.reviewDeleteMany;
        Payment.deleteMany = originals.paymentDeleteMany;
        Conversation.find = originals.conversationFind;
        Conversation.deleteMany = originals.conversationDeleteMany;
        Message.deleteMany = originals.messageDeleteMany;
    }
});

test("instructor deletion rejects invalid IDs without opening a database session", async () => {
    const originalStartSession = mongoose.startSession;
    mongoose.startSession = async () => {
        assert.fail("Invalid IDs must be rejected before starting a transaction.");
    };
    try {
        const response = responseRecorder();
        await deleteAdminInstructor({ params: { instructorId: "not-an-id" } }, response);
        assert.equal(response.statusCode, 400);
        assert.match(response.body.message, /Invalid instructor account/);
    } finally {
        mongoose.startSession = originalStartSession;
    }
});

test("instructor deletion cannot remove an administrator account", async () => {
    const originalStartSession = mongoose.startSession;
    const originalFindById = User.findById;
    const originalCourseDeleteMany = Course.deleteMany;
    let deleteCoursesCalled = false;
    let sessionEnded = false;
    mongoose.startSession = async () => ({
        async withTransaction(operation) {
            await operation();
        },
        async endSession() {
            sessionEnded = true;
        },
    });
    User.findById = () => ({
        session: async () => ({ _id: "507f1f77bcf86cd799439011", role: "admin", roles: ["admin"] }),
    });
    Course.deleteMany = async () => {
        deleteCoursesCalled = true;
        return { deletedCount: 0 };
    };

    try {
        const response = responseRecorder();
        await deleteAdminInstructor({
            params: { instructorId: "507f1f77bcf86cd799439011" },
        }, response);
        assert.equal(response.statusCode, 409);
        assert.equal(deleteCoursesCalled, false);
        assert.equal(sessionEnded, true);
    } finally {
        mongoose.startSession = originalStartSession;
        User.findById = originalFindById;
        Course.deleteMany = originalCourseDeleteMany;
    }
});
