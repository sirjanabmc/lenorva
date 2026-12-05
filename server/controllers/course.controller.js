const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const { hasRole } = require("../lib/userRoles");

function serializeCourse(course, { isEnrolled = true } = {}) {
    return {
        id: course._id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        category: course.category,
        level: course.level,
        priceNpr: course.priceNpr || 0,
        instructorId: course.instructor ? String(course.instructor._id || course.instructor) : null,
        instructorName: course.instructorName,
        thumbnailUrl: course.thumbnailUrl,
        lessons: course.lessons.map((lesson, index) => {
            const isFreePreview = index === 0;
            const canAccessLesson = isEnrolled || isFreePreview;
            return {
            id: lesson._id,
            title: lesson.title,
            description: lesson.description,
            content: canAccessLesson ? lesson.content : "",
            videoUrl: canAccessLesson ? lesson.videoUrl || "" : "",
            order: lesson.order,
            isFreePreview,
            };
        }),
        lessonCount: course.lessons.length,
    };
}

function serializeCourseSummary(course) {
    return {
        id: course._id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        category: course.category,
        level: course.level,
        priceNpr: course.priceNpr || 0,
        instructorName: course.instructorName,
        thumbnailUrl: course.thumbnailUrl,
        lessonCount: course.lessons.length,
    };
}

async function getRelatedCourses(courseId, limit = 6, sourceCourse = null) {
    let course = sourceCourse;
    if (!course) {
        const courseQuery = Course.findOne({
            _id: courseId,
            published: { $ne: false },
        });
        course = typeof courseQuery.lean === "function"
            ? await courseQuery.lean()
            : await courseQuery;
    }
    if (!course) return null;

    const candidateQuery = Course.find({
        _id: { $ne: course._id },
        published: { $ne: false },
    });
    const candidates = (typeof candidateQuery.lean === "function"
        ? await candidateQuery.lean()
        : await candidateQuery) || [];

    const category = String(course.category || "").trim().toLowerCase();
    const level = String(course.level || "").trim().toLowerCase();
    const instructorId = course.instructor ? String(course.instructor) : "";

    const ranked = candidates
        .map((candidate) => {
            const candidateCategory = String(candidate.category || "").trim().toLowerCase();
            const candidateLevel = String(candidate.level || "").trim().toLowerCase();
            const candidateInstructorId = candidate.instructor ? String(candidate.instructor) : "";
            let score = 0;
            if (category && candidateCategory === category) score += 100;
            if (level && candidateLevel === level) score += 20;
            if (instructorId && candidateInstructorId === instructorId) score += 10;
            return { candidate, score };
        })
        .sort((first, second) => {
            if (second.score !== first.score) return second.score - first.score;
            return new Date(second.createdAt || 0) - new Date(first.createdAt || 0);
        })
        .slice(0, limit)
        .map(({ candidate }) => serializeCourseSummary(candidate));

    return ranked;
}

async function listCourses(req, res) {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const filter = { published: { $ne: false } };
    if (search) {
        const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$or = [
            { title: { $regex: safeSearch, $options: "i" } },
            { description: { $regex: safeSearch, $options: "i" } },
            { category: { $regex: safeSearch, $options: "i" } },
            { instructorName: { $regex: safeSearch, $options: "i" } },
        ];
    }
    if (category && category !== "All") {
        filter.category = category;
    }

    try {
        const courses = await Course.find(filter).sort({ createdAt: -1 }).limit(100).lean();
        return res.json({
            success: true,
            courses: courses.map((course) => ({
                id: course._id,
                title: course.title,
                slug: course.slug,
                description: course.description,
                category: course.category,
                level: course.level,
                priceNpr: course.priceNpr || 0,
                instructorName: course.instructorName,
                thumbnailUrl: course.thumbnailUrl,
                lessonCount: course.lessons.length,
            })),
        });
    } catch (error) {
        console.error("List courses error:", error);
        return res.status(500).json({ success: false, message: "Unable to load courses." });
    }
}

async function getCourse(req, res) {
    if (!mongoose.isValidObjectId(req.params.courseId)) {
        return res.status(400).json({ success: false, message: "Invalid course ID." });
    }
    try {
        const course = await Course.findOne({ _id: req.params.courseId, published: { $ne: false } });
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found." });
        }
        const enrollment = hasRole(req.user, "student")
            ? await Enrollment.exists({
                student: req.user._id,
                course: course._id,
            })
            : null;
        return res.json({
            success: true,
            course: serializeCourse(course, { isEnrolled: Boolean(enrollment) }),
            recommendations: [],
        });
    } catch (error) {
        console.error("Get course error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this course." });
    }
}

async function listCourseRecommendations(req, res) {
    if (!mongoose.isValidObjectId(req.params.courseId)) {
        return res.status(400).json({ success: false, message: "Invalid course ID." });
    }
    try {
        const recommendations = await getRelatedCourses(req.params.courseId);
        if (recommendations === null) {
            return res.status(404).json({ success: false, message: "Course not found." });
        }
        return res.json({ success: true, recommendations });
    } catch (error) {
        console.error("List course recommendations error:", error);
        return res.status(500).json({ success: false, message: "Unable to load course recommendations." });
    }
}

async function getStudentDashboard(req, res) {
    try {
        const [enrollments, courseCount] = await Promise.all([
            Enrollment.find({ student: req.user._id })
                .populate("course")
                .sort({ updatedAt: -1 }),
            Course.countDocuments({ published: { $ne: false } }),
        ]);
        const validEnrollments = enrollments.filter((enrollment) => enrollment.course);
        const activeEnrollments = validEnrollments.filter((enrollment) => !enrollment.completedAt);
        const completedEnrollments = validEnrollments.filter((enrollment) => enrollment.completedAt);
        return res.json({
            success: true,
            summary: {
                enrolledCourses: validEnrollments.length,
                inProgress: activeEnrollments.length,
                completed: completedEnrollments.length,
                availableCourses: courseCount,
            },
            enrollments: validEnrollments.map(serializeEnrollment),
        });
    } catch (error) {
        console.error("Load student dashboard error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your learning dashboard." });
    }
}

function serializeEnrollment(enrollment) {
    const course = enrollment.course;
    const lessonCount = course.lessons.length;
    return {
        id: enrollment._id,
        course: serializeCourse(course),
        completedLessons: enrollment.completedLessons.map(String),
        completedLessonCount: enrollment.completedLessons.length,
        progress: lessonCount
            ? Math.round((enrollment.completedLessons.length / lessonCount) * 100)
            : 0,
        enrolledAt: enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        certificateCode: enrollment.certificateCode,
    };
}

async function enrollInCourse(req, res) {
    const { courseId } = req.body || {};
    if (!mongoose.isValidObjectId(courseId)) {
        return res.status(400).json({ success: false, message: "Select a valid course." });
    }
    try {
        const course = await Course.findOne({ _id: courseId, published: { $ne: false } });
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found." });
        }
        if ((course.priceNpr || 0) > 0) {
            return res.status(402).json({
                success: false,
                message: "This paid course requires a verified checkout before enrollment.",
            });
        }
        const enrollment = await Enrollment.findOneAndUpdate(
            { student: req.user._id, course: course._id },
            { $setOnInsert: { student: req.user._id, course: course._id } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        ).populate("course");
        return res.status(201).json({
            success: true,
            enrollment: serializeEnrollment(enrollment),
        });
    } catch (error) {
        console.error("Enroll student error:", error);
        return res.status(500).json({ success: false, message: "Unable to enroll in this course." });
    }
}

async function completeLesson(req, res) {
    const { enrollmentId, lessonId } = req.params;
    if (!mongoose.isValidObjectId(enrollmentId) || !mongoose.isValidObjectId(lessonId)) {
        return res.status(400).json({ success: false, message: "Invalid enrollment or lesson." });
    }
    try {
        const enrollment = await Enrollment.findOne({
            _id: enrollmentId,
            student: req.user._id,
        }).populate("course");
        if (!enrollment || !enrollment.course) {
            return res.status(404).json({ success: false, message: "Enrollment not found." });
        }
        const lessonExists = enrollment.course.lessons.some(
            (lesson) => lesson._id.toString() === lessonId
        );
        if (!lessonExists) {
            return res.status(404).json({ success: false, message: "Lesson not found in this course." });
        }
        if (!enrollment.completedAt) {
            await Enrollment.updateOne(
                { _id: enrollment._id, student: req.user._id },
                { $addToSet: { completedLessons: lessonId } }
            );
            const updatedEnrollment = await Enrollment.findById(enrollment._id).populate("course");
            if (
                updatedEnrollment
                && !updatedEnrollment.completedAt
                && updatedEnrollment.completedLessons.length === updatedEnrollment.course.lessons.length
            ) {
                await Enrollment.updateOne(
                    { _id: updatedEnrollment._id, student: req.user._id, completedAt: null },
                    {
                        $set: {
                            completedAt: new Date(),
                            certificateCode: `LN-${randomUUID().toUpperCase()}`,
                        },
                    }
                );
            }
        }
        const finalEnrollment = await Enrollment.findById(enrollment._id).populate("course");
        if (!finalEnrollment) {
            return res.status(404).json({ success: false, message: "Enrollment not found." });
        }
        return res.json({ success: true, enrollment: serializeEnrollment(finalEnrollment) });
    } catch (error) {
        console.error("Complete lesson error:", error);
        return res.status(500).json({ success: false, message: "Unable to save lesson progress." });
    }
}

async function listCertificates(req, res) {
    try {
        const completed = await Enrollment.find({
            student: req.user._id,
            completedAt: { $ne: null },
        }).populate("course").sort({ completedAt: -1 });
        return res.json({
            success: true,
            certificates: completed
                .filter((enrollment) => enrollment.course)
                .map((enrollment) => ({
                    id: enrollment._id,
                    courseTitle: enrollment.course.title,
                    instructorName: enrollment.course.instructorName,
                    completedAt: enrollment.completedAt,
                    certificateCode: enrollment.certificateCode,
                })),
        });
    } catch (error) {
        console.error("List certificates error:", error);
        return res.status(500).json({ success: false, message: "Unable to load certificates." });
    }
}

module.exports = {
    completeLesson,
    enrollInCourse,
    getCourse,
    getRelatedCourses,
    listCourseRecommendations,
    getStudentDashboard,
    listCertificates,
    listCourses,
    serializeEnrollment,
};
