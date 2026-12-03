const assert = require("node:assert/strict");
const test = require("node:test");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const { enrollInCourse, getCourse, getStudentDashboard, completeLesson, listCourses } = require("../controllers/course.controller");
const { requireInstructor, requireStudent, requireStudentWorkspace } = require("../middleware/authenticate");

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

test("student course catalogue includes available courses from every instructor", async () => {
    const originalFind = Course.find;
    const firstInstructorId = "507f1f77bcf86cd799439011";
    const secondInstructorId = "507f1f77bcf86cd799439012";
    let catalogueFilter;
    Course.find = (filter) => {
        catalogueFilter = filter;
        return {
            sort() { return this; },
            limit() { return this; },
            lean: async () => [
                {
                    _id: "507f1f77bcf86cd799439013",
                    title: "Course one",
                    slug: "course-one",
                    description: "First course",
                    category: "Programming",
                    level: "Beginner",
                    instructor: firstInstructorId,
                    instructorName: "Instructor One",
                    lessons: [{}],
                },
                {
                    _id: "507f1f77bcf86cd799439014",
                    title: "Course two",
                    slug: "course-two",
                    description: "Second course",
                    category: "Design",
                    level: "Intermediate",
                    instructor: secondInstructorId,
                    instructorName: "Instructor Two",
                    lessons: [{}, {}],
                },
            ],
        };
    };

    try {
        const response = responseRecorder();
        await listCourses({ query: {} }, response);
        assert.deepEqual(catalogueFilter, { published: { $ne: false } });
        assert.deepEqual(response.body.courses.map((course) => course.instructorName), [
            "Instructor One",
            "Instructor Two",
        ]);
        assert.deepEqual(response.body.courses.map((course) => course.lessonCount), [1, 2]);
    } finally {
        Course.find = originalFind;
    }
});

test("course schema requires at least one lesson", async () => {
    const course = new Course({
        title: "Test course",
        slug: "test-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        instructorName: "Test instructor",
        lessons: [],
    });

    await assert.rejects(course.validate(), /at least one lesson/);
});

test("course schema accepts lesson content and rejects unknown levels", async () => {
    const course = new Course({
        title: "Test course",
        slug: "test-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        instructorName: "Test instructor",
        lessons: [{
            title: "First lesson",
            description: "Lesson overview",
            content: "Lesson material",
            order: 1,
        }],
    });
    await assert.doesNotReject(course.validate());
    course.level = "Expert";
    await assert.rejects(course.validate(), /is not a valid enum value/);
});

test("course schema defaults to free and accepts a whole-NPR price", async () => {
    const course = new Course({
        title: "Test course",
        slug: "priced-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        instructorName: "Test instructor",
        lessons: [{ title: "First", description: "Overview", content: "Material", order: 1 }],
    });
    assert.equal(course.priceNpr, 0);
    course.priceNpr = 1200;
    await assert.doesNotReject(course.validate());
    course.priceNpr = -1;
    await assert.rejects(course.validate(), /less than minimum allowed value/);
});

test("course schema stores lesson video URLs", async () => {
    const course = new Course({
        title: "Video course",
        slug: "video-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        instructorName: "Test instructor",
        lessons: [{
            title: "Introduction",
            description: "Course preview",
            content: "Welcome",
            videoUrl: "/uploads/course-videos/intro.mp4",
            order: 1,
        }],
    });
    await assert.doesNotReject(course.validate());
    assert.equal(course.lessons[0].videoUrl, "/uploads/course-videos/intro.mp4");
});

test("un-enrolled students can preview only the first lesson", async () => {
    const originalFindOne = Course.findOne;
    const originalExists = Enrollment.exists;
    const courseId = "507f1f77bcf86cd799439011";
    const course = {
        _id: courseId,
        title: "Preview course",
        slug: "preview-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        priceNpr: 1200,
        instructorName: "Test instructor",
        thumbnailUrl: "",
        lessons: [
            { _id: "507f1f77bcf86cd799439013", title: "Introduction", description: "Preview", content: "Free content", videoUrl: "/uploads/course-videos/intro.mp4", order: 1 },
            { _id: "507f1f77bcf86cd799439014", title: "Lesson two", description: "Paid content", content: "Locked content", videoUrl: "/uploads/course-videos/lesson-2.mp4", order: 2 },
        ],
    };
    Course.findOne = async () => course;
    Enrollment.exists = async () => null;
    try {
        const response = responseRecorder();
        await getCourse({
            params: { courseId },
            user: { _id: "507f1f77bcf86cd799439012" },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.course.lessons[0].isFreePreview, true);
        assert.equal(response.body.course.lessons[0].content, "Free content");
        assert.equal(response.body.course.lessons[0].videoUrl, "/uploads/course-videos/intro.mp4");
        assert.equal(response.body.course.lessons[1].content, "");
        assert.equal(response.body.course.lessons[1].videoUrl, "");
    } finally {
        Course.findOne = originalFindOne;
        Enrollment.exists = originalExists;
    }
});

test("public course previews do not require a student session or expose paid lessons", async () => {
    const originalFindOne = Course.findOne;
    const originalExists = Enrollment.exists;
    const courseId = "507f1f77bcf86cd799439021";
    Course.findOne = async () => ({
        _id: courseId,
        title: "Public preview",
        slug: "public-preview",
        description: "Preview the course",
        category: "Programming",
        level: "Beginner",
        priceNpr: 500,
        instructorName: "Test instructor",
        thumbnailUrl: "",
        lessons: [
            { _id: "507f1f77bcf86cd799439022", title: "Preview lesson", description: "Open lesson", content: "Preview content", order: 1 },
            { _id: "507f1f77bcf86cd799439023", title: "Paid lesson", description: "Locked lesson", content: "Private content", order: 2 },
        ],
    });
    Enrollment.exists = async () => {
        assert.fail("Public preview must not query an enrollment without a student session.");
    };
    try {
        const response = responseRecorder();
        await getCourse({ params: { courseId } }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.course.lessons[0].content, "Preview content");
        assert.equal(response.body.course.lessons[1].content, "");
        assert.equal(response.body.course.lessons[1].videoUrl, "");
    } finally {
        Course.findOne = originalFindOne;
        Enrollment.exists = originalExists;
    }
});

test("paid courses cannot be enrolled without a verified checkout", async () => {
    const originalFindOne = Course.findOne;
    const courseId = "507f1f77bcf86cd799439011";
    Course.findOne = async () => ({ _id: courseId, priceNpr: 1200 });
    try {
        const response = responseRecorder();
        await enrollInCourse({ body: { courseId }, user: { _id: "507f1f77bcf86cd799439012" } }, response);
        assert.equal(response.statusCode, 402);
        assert.match(response.body.message, /verified checkout/);
    } finally {
        Course.findOne = originalFindOne;
    }
});

test("free courses create or return the student's enrollment", async () => {
    const originalFindOne = Course.findOne;
    const originalFindOneAndUpdate = Enrollment.findOneAndUpdate;
    const courseId = "507f1f77bcf86cd799439011";
    const studentId = "507f1f77bcf86cd799439012";
    const enrollmentId = "507f1f77bcf86cd799439015";
    const course = {
        _id: courseId,
        title: "Free course",
        slug: "free-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        priceNpr: 0,
        instructorName: "Test instructor",
        thumbnailUrl: "",
        lessons: [{ _id: "507f1f77bcf86cd799439013", title: "Introduction", description: "Preview", content: "Welcome", order: 1 }],
    };
    const enrollment = {
        _id: enrollmentId,
        course,
        completedLessons: [],
        enrolledAt: new Date("2026-01-01T00:00:00.000Z"),
        completedAt: null,
        certificateCode: "",
    };
    let upsertOptions;
    Course.findOne = async () => course;
    Enrollment.findOneAndUpdate = (filter, update, options) => {
        assert.deepEqual(filter, { student: studentId, course: courseId });
        assert.deepEqual(update, { $setOnInsert: { student: studentId, course: courseId } });
        upsertOptions = options;
        return { populate: async () => enrollment };
    };
    try {
        const response = responseRecorder();
        await enrollInCourse({ body: { courseId }, user: { _id: studentId } }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.enrollment.id, enrollmentId);
        assert.equal(response.body.enrollment.course.id, courseId);
        assert.equal(upsertOptions.upsert, true);
    } finally {
        Course.findOne = originalFindOne;
        Enrollment.findOneAndUpdate = originalFindOneAndUpdate;
    }
});

test("course endpoints reject malformed identifiers before database access", async () => {
    const response = responseRecorder();
    await getCourse({ params: { courseId: "bad-id" } }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.success, false);

    const progressResponse = responseRecorder();
    await completeLesson({
        params: { enrollmentId: "bad-id", lessonId: "also-bad" },
        user: { _id: "student-id" },
    }, progressResponse);
    assert.equal(progressResponse.statusCode, 400);
});

test("student routes reject instructor accounts", () => {
    const response = responseRecorder();
    let advanced = false;
    requireStudent({ user: { role: "instructor" } }, response, () => {
        advanced = true;
    });
    assert.equal(response.statusCode, 403);
    assert.equal(advanced, false);
});

test("instructors can access read-only student workspace routes", () => {
    const response = responseRecorder();
    let advanced = false;
    requireStudentWorkspace({ user: { role: "instructor" } }, response, () => {
        advanced = true;
    });
    assert.equal(response.statusCode, 200);
    assert.equal(advanced, true);
});

test("student accounts cannot access instructor workspace routes", () => {
    const response = responseRecorder();
    let advanced = false;
    requireInstructor({ user: { role: "student" } }, response, () => {
        advanced = true;
    });
    assert.equal(response.statusCode, 403);
    assert.equal(advanced, false);
});

test("dual-role accounts can access both student and instructor routes", () => {
    const request = { user: { role: "student", roles: ["student", "instructor"] } };
    const response = responseRecorder();
    let studentRoutePassed = false;
    let instructorRoutePassed = false;

    requireStudent(request, response, () => {
        studentRoutePassed = true;
    });
    requireInstructor(request, response, () => {
        instructorRoutePassed = true;
    });

    assert.equal(studentRoutePassed, true);
    assert.equal(instructorRoutePassed, true);
});

test("legacy instructor role is not hidden by a stale roles array", () => {
    const request = { user: { role: "instructor", roles: ["student"] } };
    const studentResponse = responseRecorder();
    const instructorResponse = responseRecorder();
    let studentRoutePassed = false;
    let instructorRoutePassed = false;

    requireStudent(request, studentResponse, () => {
        studentRoutePassed = true;
    });
    requireInstructor(request, instructorResponse, () => {
        instructorRoutePassed = true;
    });

    assert.equal(studentRoutePassed, true);
    assert.equal(instructorRoutePassed, true);
});

test("administrator accounts can use the instructor workspace", () => {
    const response = responseRecorder();
    let passed = false;

    requireInstructor({ user: { role: "admin", roles: ["admin"] } }, response, () => {
        passed = true;
    });

    assert.equal(passed, true);
    assert.equal(response.statusCode, 200);
});

test("legacy single-role accounts retain access to their assigned routes", () => {
    const response = responseRecorder();
    let passed = false;

    requireStudent({ user: { role: "student" } }, response, () => {
        passed = true;
    });

    assert.equal(passed, true);
    assert.equal(response.statusCode, 200);
});

test("student dashboard excludes enrollments whose course was deleted", async () => {
    const originalFind = Enrollment.find;
    const originalCourseCount = Course.countDocuments;
    const course = {
        _id: "507f1f77bcf86cd799439011",
        title: "Available course",
        slug: "available-course",
        description: "Course description",
        category: "Programming",
        level: "Beginner",
        priceNpr: 0,
        instructorName: "Test instructor",
        thumbnailUrl: "",
        lessons: [],
    };
    const enrollments = [
        { _id: "507f1f77bcf86cd799439012", course, completedLessons: [], completedAt: null },
        { _id: "507f1f77bcf86cd799439013", course: null, completedLessons: [], completedAt: null },
    ];
    Enrollment.find = () => ({
        populate() {
            return this;
        },
        sort: async () => enrollments,
    });
    Course.countDocuments = async () => 3;
    try {
        const response = responseRecorder();
        await getStudentDashboard({ user: { _id: "507f1f77bcf86cd799439014" } }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(response.body.summary, {
            enrolledCourses: 1,
            inProgress: 1,
            completed: 0,
            availableCourses: 3,
        });
        assert.equal(response.body.enrollments.length, 1);
    } finally {
        Enrollment.find = originalFind;
        Course.countDocuments = originalCourseCount;
    }
});
