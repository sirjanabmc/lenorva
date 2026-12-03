const assert = require("node:assert/strict");
const test = require("node:test");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Review = require("../models/review.model");
const { submitCourseReview } = require("../controllers/review.controller");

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

test("review schema validates a required 1-to-5 rating and a bounded comment", async () => {
    const review = new Review({
        course: "507f1f77bcf86cd799439011",
        instructor: "507f1f77bcf86cd799439012",
        student: "507f1f77bcf86cd799439013",
        rating: 5,
        comment: "Clear and practical course.",
    });
    await assert.doesNotReject(review.validate());

    review.rating = 6;
    await assert.rejects(review.validate(), /is more than maximum allowed value/);
    review.rating = 4;
    review.comment = "x".repeat(2001);
    await assert.rejects(review.validate(), /longer than the maximum allowed length/);
});

test("students cannot submit a review without an enrollment", async () => {
    const originalFindById = Course.findById;
    const originalExists = Enrollment.exists;
    const originalFindOneAndUpdate = Review.findOneAndUpdate;
    const courseId = "507f1f77bcf86cd799439011";
    let writeAttempted = false;
    Course.findById = () => ({
        select: async () => ({ _id: courseId, instructor: "507f1f77bcf86cd799439014" }),
    });
    Enrollment.exists = async () => null;
    Review.findOneAndUpdate = async () => {
        writeAttempted = true;
    };
    try {
        const response = responseRecorder();
        await submitCourseReview({
            params: { courseId },
            body: { rating: 5, comment: "Great course." },
            user: { _id: "507f1f77bcf86cd799439013" },
        }, response);
        assert.equal(response.statusCode, 403);
        assert.equal(writeAttempted, false);
    } finally {
        Course.findById = originalFindById;
        Enrollment.exists = originalExists;
        Review.findOneAndUpdate = originalFindOneAndUpdate;
    }
});

test("enrolled students can create or update one review for a course", async () => {
    const originalFindById = Course.findById;
    const originalExists = Enrollment.exists;
    const originalFindOneAndUpdate = Review.findOneAndUpdate;
    const courseId = "507f1f77bcf86cd799439011";
    const studentId = "507f1f77bcf86cd799439013";
    const instructorId = "507f1f77bcf86cd799439014";
    const reviewId = "507f1f77bcf86cd799439015";
    let savedFilter;
    let savedUpdate;
    Course.findById = () => ({
        select: async () => ({ _id: courseId, instructor: instructorId }),
    });
    Enrollment.exists = async (filter) => {
        assert.deepEqual(filter, { student: studentId, course: courseId });
        return { _id: "507f1f77bcf86cd799439016" };
    };
    Review.findOneAndUpdate = async (filter, update, options) => {
        savedFilter = filter;
        savedUpdate = update;
        assert.equal(options.upsert, true);
        return {
            _id: reviewId,
            course: courseId,
            rating: 4,
            comment: "Practical and well explained.",
            updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        };
    };
    try {
        const response = responseRecorder();
        await submitCourseReview({
            params: { courseId },
            body: { rating: 4, comment: "  Practical and well explained.  " },
            user: { _id: studentId },
        }, response);

        assert.equal(response.statusCode, 200);
        assert.deepEqual(savedFilter, { student: studentId, course: courseId });
        assert.deepEqual(savedUpdate.$set, {
            instructor: instructorId,
            rating: 4,
            comment: "Practical and well explained.",
        });
        assert.equal(response.body.review.id, reviewId);
        assert.equal(response.body.review.courseId, courseId);
        assert.equal(response.body.review.comment, "Practical and well explained.");
    } finally {
        Course.findById = originalFindById;
        Enrollment.exists = originalExists;
        Review.findOneAndUpdate = originalFindOneAndUpdate;
    }
});

test("reviews reject invalid ratings and empty comments before database access", async () => {
    const originalFindById = Course.findById;
    let databaseAccessed = false;
    Course.findById = () => {
        databaseAccessed = true;
        throw new Error("Unexpected database access");
    };
    try {
        const invalidRatingResponse = responseRecorder();
        await submitCourseReview({
            params: { courseId: "507f1f77bcf86cd799439011" },
            body: { rating: 0, comment: "Comment" },
            user: { _id: "507f1f77bcf86cd799439013" },
        }, invalidRatingResponse);
        assert.equal(invalidRatingResponse.statusCode, 400);

        const emptyCommentResponse = responseRecorder();
        await submitCourseReview({
            params: { courseId: "507f1f77bcf86cd799439011" },
            body: { rating: 4, comment: "  " },
            user: { _id: "507f1f77bcf86cd799439013" },
        }, emptyCommentResponse);
        assert.equal(emptyCommentResponse.statusCode, 400);
        assert.equal(databaseAccessed, false);
    } finally {
        Course.findById = originalFindById;
    }
});
