const mongoose = require("mongoose");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Payment = require("../models/payment.model");
const { deleteCourseImage, saveCourseImage } = require("../lib/courseImage");
const { deleteLessonVideo, saveLessonVideo } = require("../lib/lessonVideo");
const courseMediaUpload = require("../middleware/courseMediaUpload");

const allowedLevels = new Set(["Beginner", "Intermediate", "Advanced"]);

function makeSlug(title) {
    const slug = title
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80);
    return `${slug || "course"}-${randomUUID().slice(0, 8)}`;
}

function validateCourse(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return "Course details are required.";
    }
    const { title, description, category, level, lessons } = input;
    if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
        return "Course title is required and must be 120 characters or fewer.";
    }
    if (typeof description !== "string" || !description.trim() || description.trim().length > 2000) {
        return "Course description is required and must be 2,000 characters or fewer.";
    }
    if (typeof category !== "string" || !category.trim() || category.trim().length > 60) {
        return "Course category is required and must be 60 characters or fewer.";
    }
    if (!allowedLevels.has(level)) {
        return "Choose Beginner, Intermediate, or Advanced as the course level.";
    }
    if (!Number.isSafeInteger(input.priceNpr) || input.priceNpr < 0 || input.priceNpr > 100000000) {
        return "Course price must be a whole NPR amount between 0 and 100,000,000.";
    }
    if (!Array.isArray(lessons) || lessons.length < 1 || lessons.length > 100) {
        return "Add between 1 and 100 lessons to the course.";
    }
    for (const [index, lesson] of lessons.entries()) {
        if (!lesson || typeof lesson !== "object") {
            return `Lesson ${index + 1} is invalid.`;
        }
        if (typeof lesson.title !== "string" || !lesson.title.trim() || lesson.title.trim().length > 120) {
            return `Lesson ${index + 1} needs a title of 120 characters or fewer.`;
        }
        if (typeof lesson.description !== "string" || !lesson.description.trim() || lesson.description.trim().length > 1000) {
            return `Lesson ${index + 1} needs a description of 1,000 characters or fewer.`;
        }
        if (typeof lesson.content !== "string" || !lesson.content.trim() || lesson.content.trim().length > 10000) {
            return `Lesson ${index + 1} needs content of 10,000 characters or fewer.`;
        }
    }
    return null;
}

function getCourseInput(req) {
    if (typeof req.body?.course !== "string") return req.body;
    try {
        return JSON.parse(req.body.course);
    } catch {
        return null;
    }
}

function getUploadedFiles(req) {
    return {
        thumbnail: req.files?.thumbnail?.[0] || null,
        lessonVideos: req.files?.lessonVideos || [],
    };
}

function validateVideoReferences(lessons, videos) {
    const referenced = new Set();
    for (const [index, lesson] of lessons.entries()) {
        if (lesson.videoUploadIndex === undefined || lesson.videoUploadIndex === null) continue;
        if (
            !Number.isInteger(lesson.videoUploadIndex)
            || lesson.videoUploadIndex < 0
            || lesson.videoUploadIndex >= videos.length
            || referenced.has(lesson.videoUploadIndex)
        ) {
            return `Lesson ${index + 1} has an invalid video upload reference.`;
        }
        referenced.add(lesson.videoUploadIndex);
    }
    return referenced.size === videos.length
        ? null
        : "Every uploaded lesson video must be assigned to a lesson.";
}

async function saveUploadedVideos(videos, lessons) {
    const videoUrls = new Map();
    const savedUrls = [];
    try {
        for (const lesson of lessons) {
            if (lesson.videoUploadIndex === undefined || lesson.videoUploadIndex === null) continue;
            const url = await saveLessonVideo(videos[lesson.videoUploadIndex]);
            videoUrls.set(lesson.videoUploadIndex, url);
            savedUrls.push(url);
        }
    } catch (error) {
        await cleanupLessonVideos(savedUrls);
        throw error;
    }
    return { videoUrls, savedUrls };
}

async function saveUploadedThumbnail(file) {
    if (!file) return "";
    if (file.size > 5 * 1024 * 1024) {
        const error = new Error("Choose a course image smaller than 5 MB.");
        error.status = 400;
        throw error;
    }
    return saveCourseImage({ ...file, buffer: await fs.readFile(file.path) });
}

async function cleanupTemporaryUploads(req) {
    try {
        await courseMediaUpload.removeTemporaryFiles(req.files);
    } catch (error) {
        console.error("Unable to clean temporary course uploads:", error.message);
    }
}

async function cleanupLessonVideos(urls) {
    await Promise.all(urls.map(async (url) => {
        try {
            await deleteLessonVideo(url);
        } catch (error) {
            console.error("Unable to remove an unused lesson video:", error.message);
        }
    }));
}

async function removeImageAfterFailure(imageUrl) {
    if (!imageUrl) return;
    try {
        await deleteCourseImage(imageUrl);
    } catch (error) {
        console.error("Unable to remove an unused course image:", error.message);
    }
}

function courseValues(input, instructor, {
    creating = false,
    existingLessons = [],
    uploadedVideoUrls = new Map(),
} = {}) {
    const existingVideoById = new Map(
        existingLessons.map((lesson) => [String(lesson._id), lesson.videoUrl || ""])
    );
    return {
        title: input.title.trim(),
        ...(creating ? { slug: makeSlug(input.title) } : {}),
        description: input.description.trim(),
        category: input.category.trim(),
        level: input.level,
        priceNpr: input.priceNpr,
        instructor: instructor._id,
        instructorName: `${instructor.firstName} ${instructor.lastName}`.trim(),
        thumbnailUrl: typeof input.thumbnailUrl === "string" ? input.thumbnailUrl.trim().slice(0, 500) : "",
        lessons: input.lessons.map((lesson, index) => ({
            ...(lesson.id && existingVideoById.has(String(lesson.id))
                ? { _id: lesson.id }
                : {}),
            title: lesson.title.trim(),
            description: lesson.description.trim(),
            content: lesson.content.trim(),
            videoUrl: lesson.removeVideo
                ? ""
                : lesson.videoUploadIndex !== undefined && lesson.videoUploadIndex !== null
                    ? uploadedVideoUrls.get(lesson.videoUploadIndex)
                    : lesson.id ? existingVideoById.get(String(lesson.id)) || "" : "",
            order: index + 1,
        })),
    };
}

function serializeCourse(course, enrollmentCount = 0) {
    return {
        id: course._id,
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        priceNpr: course.priceNpr || 0,
        thumbnailUrl: course.thumbnailUrl,
        published: course.published,
        instructorName: course.instructorName,
        lessonCount: course.lessons.length,
        enrollmentCount,
        createdAt: course.createdAt,
        lessons: course.lessons.map((lesson) => ({
            id: lesson._id,
            title: lesson.title,
            description: lesson.description,
            content: lesson.content,
            videoUrl: lesson.videoUrl || "",
            order: lesson.order,
        })),
    };
}

function buildCourseActivity(courses, enrollmentRows) {
    const countByCourse = new Map(
        enrollmentRows.map((entry) => [String(entry._id), entry.count])
    );
    const courseActivity = courses.map((course) => ({
        courseId: String(course._id),
        title: course.title,
        published: course.published,
        enrollments: countByCourse.get(String(course._id)) || 0,
    }));
    const averageEnrollments = courseActivity.length
        ? courseActivity.reduce((sum, course) => sum + course.enrollments, 0) / courseActivity.length
        : 0;
    const activityDistribution = { high: 0, moderate: 0, low: 0 };

    for (const course of courseActivity) {
        const level = course.enrollments >= averageEnrollments * 1.5 && course.enrollments > 0
            ? "high"
            : course.enrollments >= averageEnrollments * 0.5 && course.enrollments > 0
                ? "moderate"
                : "low";
        activityDistribution[level] += 1;
    }

    return { courseActivity, activityDistribution };
}

async function getInstructorDashboard(req, res) {
    try {
        const courses = await Course.find({ instructor: req.user._id }).select("_id title published");
        const courseIds = courses.map((course) => course._id);
        const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
        const startDate = new Date();
        startDate.setUTCHours(0, 0, 0, 0);
        startDate.setUTCDate(startDate.getUTCDate() - days + 1);
        const [enrollmentCount, completedCount, studentIds, revenue, enrollmentTrend, revenueTrend, courseEnrollmentActivity] = await Promise.all([
            Enrollment.countDocuments({ course: { $in: courseIds } }),
            Enrollment.countDocuments({ course: { $in: courseIds }, completedAt: { $ne: null } }),
            Enrollment.distinct("student", { course: { $in: courseIds } }),
            Payment.aggregate([
                { $match: { instructor: req.user._id, status: "paid" } },
                { $group: { _id: null, total: { $sum: "$amountNpr" }, transactions: { $sum: 1 } } },
            ]),
            Enrollment.aggregate([
                { $match: { course: { $in: courseIds }, createdAt: { $gte: startDate } } },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
            Payment.aggregate([
                { $match: { instructor: req.user._id, status: "paid", paidAt: { $gte: startDate } } },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "UTC" } }, total: { $sum: "$amountNpr" } } },
                { $sort: { _id: 1 } },
            ]),
            Enrollment.aggregate([
                { $match: { course: { $in: courseIds }, createdAt: { $gte: startDate } } },
                { $group: { _id: "$course", count: { $sum: 1 } } },
            ]),
        ]);
        const { courseActivity, activityDistribution } = buildCourseActivity(courses, courseEnrollmentActivity);
        const enrollmentByDay = new Map(enrollmentTrend.map((entry) => [entry._id, entry.count]));
        const revenueByDay = new Map(revenueTrend.map((entry) => [entry._id, entry.total]));
        const trend = [];
        for (let offset = 0; offset < days; offset += 1) {
            const date = new Date(startDate);
            date.setUTCDate(date.getUTCDate() + offset);
            const day = date.toISOString().slice(0, 10);
            trend.push({
                date: day,
                enrollments: enrollmentByDay.get(day) || 0,
                revenueNpr: revenueByDay.get(day) || 0,
            });
        }
        return res.json({
            success: true,
            summary: {
                totalCourses: courses.length,
                publishedCourses: courses.filter((course) => course.published).length,
                draftCourses: courses.filter((course) => !course.published).length,
                enrolledStudents: enrollmentCount,
                uniqueStudents: studentIds.length,
                completedEnrollments: completedCount,
                totalRevenueNpr: revenue[0]?.total || 0,
                paidTransactions: revenue[0]?.transactions || 0,
            },
            courseActivity,
            activityDistribution,
            trend,
        });
    } catch (error) {
        console.error("Load instructor dashboard error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your instructor dashboard." });
    }
}

async function listInstructorCourses(req, res) {
    try {
        const courses = await Course.find({ instructor: req.user._id }).sort({ updatedAt: -1 }).lean();
        const counts = await Enrollment.aggregate([
            { $match: { course: { $in: courses.map((course) => course._id) } } },
            { $group: { _id: "$course", count: { $sum: 1 } } },
        ]);
        const countByCourse = new Map(counts.map((entry) => [String(entry._id), entry.count]));
        return res.json({
            success: true,
            courses: courses.map((course) => serializeCourse(course, countByCourse.get(String(course._id)) || 0)),
        });
    } catch (error) {
        console.error("List instructor courses error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your courses." });
    }
}

async function createInstructorCourse(req, res) {
    const input = getCourseInput(req);
    const validationError = validateCourse(input);
    const { thumbnail, lessonVideos } = getUploadedFiles(req);
    const videoReferenceError = input?.lessons
        ? validateVideoReferences(input.lessons, lessonVideos)
        : null;
    if (validationError || videoReferenceError) {
        await cleanupTemporaryUploads(req);
        return res.status(400).json({
            success: false,
            message: validationError || videoReferenceError,
        });
    }
    let uploadedImageUrl = "";
    let uploadedVideoUrls = [];
    try {
        uploadedImageUrl = await saveUploadedThumbnail(thumbnail);
        const savedVideos = await saveUploadedVideos(lessonVideos, input.lessons);
        uploadedVideoUrls = savedVideos.savedUrls;
        const course = await Course.create({
            ...courseValues({
                ...input,
                thumbnailUrl: uploadedImageUrl || input.thumbnailUrl,
            }, req.user, {
                creating: true,
                uploadedVideoUrls: savedVideos.videoUrls,
            }),
            published: input.published !== false,
        });
        return res.status(201).json({ success: true, course: serializeCourse(course) });
    } catch (error) {
        await removeImageAfterFailure(uploadedImageUrl);
        await cleanupLessonVideos(uploadedVideoUrls);
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error("Create instructor course error:", error);
        return res.status(500).json({ success: false, message: "Unable to create this course." });
    } finally {
        await cleanupTemporaryUploads(req);
    }
}

async function updateInstructorCourse(req, res) {
    if (!mongoose.isValidObjectId(req.params.courseId)) {
        await cleanupTemporaryUploads(req);
        return res.status(400).json({ success: false, message: "Invalid course ID." });
    }
    const input = getCourseInput(req);
    const validationError = validateCourse(input);
    const { thumbnail, lessonVideos } = getUploadedFiles(req);
    const videoReferenceError = input?.lessons
        ? validateVideoReferences(input.lessons, lessonVideos)
        : null;
    if (validationError || videoReferenceError) {
        await cleanupTemporaryUploads(req);
        return res.status(400).json({
            success: false,
            message: validationError || videoReferenceError,
        });
    }
    let uploadedImageUrl = "";
    let uploadedVideoUrls = [];
    try {
        const course = await Course.findOne({
            _id: req.params.courseId,
            instructor: req.user._id,
        });
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found in your instructor account." });
        }
        const previousImageUrl = course.thumbnailUrl;
        const previousVideoUrls = course.lessons.map((lesson) => lesson.videoUrl).filter(Boolean);
        uploadedImageUrl = await saveUploadedThumbnail(thumbnail);
        const savedVideos = await saveUploadedVideos(lessonVideos, input.lessons);
        uploadedVideoUrls = savedVideos.savedUrls;
        const values = courseValues({
            ...input,
            thumbnailUrl: uploadedImageUrl || input.thumbnailUrl,
        }, req.user, {
            existingLessons: course.lessons,
            uploadedVideoUrls: savedVideos.videoUrls,
        });
        const existingLessonIds = new Set(course.lessons.map((lesson) => String(lesson._id)));
        course.set({
            ...values,
            ...(typeof input.published === "boolean" ? { published: input.published } : {}),
            lessons: values.lessons.map((lesson, index) => {
                const submittedId = input.lessons[index].id;
                return submittedId && existingLessonIds.has(String(submittedId))
                    ? { ...lesson, _id: submittedId }
                    : lesson;
            }),
        });
        await course.save();
        if (previousImageUrl !== course.thumbnailUrl) {
            try {
                await deleteCourseImage(previousImageUrl);
            } catch (error) {
                console.error("Unable to remove the replaced course image:", error.message);
            }
        }
        const retainedVideoUrls = new Set(course.lessons.map((lesson) => lesson.videoUrl).filter(Boolean));
        await cleanupLessonVideos(
            [...new Set(previousVideoUrls)].filter((url) => !retainedVideoUrls.has(url))
        );
        return res.json({ success: true, course: serializeCourse(course) });
    } catch (error) {
        await removeImageAfterFailure(uploadedImageUrl);
        await cleanupLessonVideos(uploadedVideoUrls);
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error("Update instructor course error:", error);
        return res.status(500).json({ success: false, message: "Unable to update this course." });
    } finally {
        await cleanupTemporaryUploads(req);
    }
}

async function setCoursePublication(req, res) {
    if (!mongoose.isValidObjectId(req.params.courseId)) {
        return res.status(400).json({ success: false, message: "Invalid course ID." });
    }
    if (typeof req.body?.published !== "boolean") {
        return res.status(400).json({ success: false, message: "Choose whether to publish this course." });
    }
    try {
        const course = await Course.findOneAndUpdate(
            { _id: req.params.courseId, instructor: req.user._id },
            { $set: { published: req.body.published } },
            { new: true }
        );
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found in your instructor account." });
        }
        return res.json({ success: true, course: serializeCourse(course) });
    } catch (error) {
        console.error("Update course publication error:", error);
        return res.status(500).json({ success: false, message: "Unable to update course publication." });
    }
}

async function listEnrolledStudents(req, res) {
    try {
        const courses = await Course.find({ instructor: req.user._id }).select("_id title lessons");
        const courseById = new Map(courses.map((course) => [String(course._id), course]));
        const enrollments = await Enrollment.find({ course: { $in: courses.map((course) => course._id) } })
            .populate("student", "firstName lastName emailAddress")
            .sort({ enrolledAt: -1 });
        const students = new Map();
        for (const enrollment of enrollments) {
            if (!enrollment.student || !courseById.has(String(enrollment.course))) continue;
            const studentId = String(enrollment.student._id);
            if (!students.has(studentId)) {
                students.set(studentId, {
                    id: studentId,
                    firstName: enrollment.student.firstName,
                    lastName: enrollment.student.lastName,
                    emailAddress: enrollment.student.emailAddress,
                    courses: [],
                });
            }
            const course = courseById.get(String(enrollment.course));
            const entry = students.get(studentId);
            entry.courses.push({
                id: String(course._id),
                title: course.title,
                progress: course.lessons?.length
                    ? Math.round((enrollment.completedLessons.length / course.lessons.length) * 100)
                    : 0,
                completedAt: enrollment.completedAt,
                enrolledAt: enrollment.enrolledAt,
            });
        }
        return res.json({ success: true, students: [...students.values()] });
    } catch (error) {
        console.error("List enrolled students error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your students." });
    }
}

module.exports = {
    buildCourseActivity,
    createInstructorCourse,
    getInstructorDashboard,
    listEnrolledStudents,
    listInstructorCourses,
    setCoursePublication,
    updateInstructorCourse,
};
