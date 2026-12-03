const assert = require("node:assert/strict");
const test = require("node:test");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Payment = require("../models/payment.model");
const {
    buildCourseActivity,
    getInstructorDashboard,
    listInstructorCourses,
} = require("../controllers/instructor.controller");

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

test("course activity includes courses with no recent enrollments and classifies relative activity", () => {
    const result = buildCourseActivity([
        { _id: "course-1", title: "High activity", published: true },
        { _id: "course-2", title: "Moderate activity", published: true },
        { _id: "course-3", title: "No activity", published: false },
    ], [
        { _id: "course-1", count: 8 },
        { _id: "course-2", count: 4 },
    ]);

    assert.deepEqual(result.courseActivity, [
        { courseId: "course-1", title: "High activity", published: true, enrollments: 8 },
        { courseId: "course-2", title: "Moderate activity", published: true, enrollments: 4 },
        { courseId: "course-3", title: "No activity", published: false, enrollments: 0 },
    ]);
    assert.deepEqual(result.activityDistribution, { high: 1, moderate: 1, low: 1 });
});

test("empty course activity returns an empty distribution", () => {
    assert.deepEqual(buildCourseActivity([], []), {
        courseActivity: [],
        activityDistribution: { high: 0, moderate: 0, low: 0 },
    });
});

test("instructor course workspace lists only courses owned by that instructor", async () => {
    const originalFind = Course.find;
    const originalAggregate = Enrollment.aggregate;
    const instructorId = "507f1f77bcf86cd799439011";
    let courseFilter;
    Course.find = (filter) => {
        courseFilter = filter;
        return {
            sort() { return this; },
            lean: async () => [{
                _id: "507f1f77bcf86cd799439012",
                title: "My course",
                description: "My course description",
                category: "Programming",
                level: "Beginner",
                priceNpr: 0,
                thumbnailUrl: "",
                published: true,
                instructorName: "My name",
                lessons: [{ _id: "lesson-1", title: "Lesson 1", description: "Intro", content: "Content" }],
            }],
        };
    };
    Enrollment.aggregate = async () => [];

    try {
        const response = responseRecorder();
        await listInstructorCourses({ user: { _id: instructorId } }, response);
        assert.deepEqual(courseFilter, { instructor: instructorId });
        assert.deepEqual(response.body.courses.map((course) => course.title), ["My course"]);
    } finally {
        Course.find = originalFind;
        Enrollment.aggregate = originalAggregate;
    }
});

test("instructor revenue dashboard counts only payments assigned to that instructor", async () => {
    const originals = {
        courseFind: Course.find,
        enrollmentCount: Enrollment.countDocuments,
        enrollmentDistinct: Enrollment.distinct,
        enrollmentAggregate: Enrollment.aggregate,
        paymentAggregate: Payment.aggregate,
    };
    const instructorId = "507f1f77bcf86cd799439011";
    const paymentFilters = [];
    Course.find = () => ({
        select: async () => [{ _id: "507f1f77bcf86cd799439012", title: "My course", published: true }],
    });
    Enrollment.countDocuments = async () => 1;
    Enrollment.distinct = async () => ["507f1f77bcf86cd799439013"];
    Enrollment.aggregate = async () => [];
    Payment.aggregate = async (pipeline) => {
        paymentFilters.push(pipeline[0].$match);
        return pipeline[0].$match.paidAt
            ? []
            : [{ total: 2500, transactions: 1 }];
    };

    try {
        const response = responseRecorder();
        await getInstructorDashboard({
            user: { _id: instructorId },
            query: { days: "7" },
        }, response);
        assert.equal(response.body.summary.totalRevenueNpr, 2500);
        assert.equal(response.body.summary.paidTransactions, 1);
        assert.equal(paymentFilters.length, 2);
        for (const filter of paymentFilters) {
            assert.equal(filter.instructor, instructorId);
            assert.equal(filter.status, "paid");
        }
        assert.ok(paymentFilters[1].paidAt.$gte instanceof Date);
    } finally {
        Course.find = originals.courseFind;
        Enrollment.countDocuments = originals.enrollmentCount;
        Enrollment.distinct = originals.enrollmentDistinct;
        Enrollment.aggregate = originals.enrollmentAggregate;
        Payment.aggregate = originals.paymentAggregate;
    }
});
