const mongoose = require("mongoose");
const Course = require("../models/course.model");
const Assessment = require("../models/assessment.model");
const AssessmentSubmission = require("../models/assessmentSubmission.model");
const Conversation = require("../models/conversation.model");
const Enrollment = require("../models/enrollment.model");
const Message = require("../models/message.model");
const Payment = require("../models/payment.model");
const Review = require("../models/review.model");
const User = require("../models/user.model");
const { deleteCourseImage } = require("../lib/courseImage");
const { deleteLessonVideo } = require("../lib/lessonVideo");
const { deleteProfilePhoto } = require("../lib/profilePhoto");
const { getUserRoles, hasRole } = require("../lib/userRoles");

function requestError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

async function listAdminInstructors(_req, res) {
    try {
        const instructors = await User.find({
            $or: [{ role: "instructor" }, { roles: "instructor" }],
            $nor: [{ role: "admin" }, { roles: "admin" }],
        })
            .select("_id firstName lastName emailAddress role roles active createdAt")
            .sort({ createdAt: -1 })
            .limit(500)
            .lean();
        const instructorIds = instructors.map((instructor) => instructor._id);
        const courseCounts = instructorIds.length
            ? await Course.aggregate([
                { $match: { instructor: { $in: instructorIds } } },
                { $group: { _id: "$instructor", courseCount: { $sum: 1 } } },
            ])
            : [];
        const countsByInstructor = new Map(
            courseCounts.map((item) => [String(item._id), item.courseCount])
        );

        return res.json({
            success: true,
            instructors: instructors.map((instructor) => ({
                id: String(instructor._id),
                firstName: instructor.firstName,
                lastName: instructor.lastName,
                emailAddress: instructor.emailAddress,
                roles: getUserRoles(instructor),
                active: instructor.active !== false,
                createdAt: instructor.createdAt,
                courseCount: countsByInstructor.get(String(instructor._id)) || 0,
            })),
        });
    } catch (error) {
        console.error("List instructors error:", error);
        return res.status(500).json({ success: false, message: "Unable to load instructor accounts." });
    }
}

async function deleteAdminInstructor(req, res) {
    const instructorId = req.params.instructorId;
    if (!mongoose.isValidObjectId(instructorId)) {
        return res.status(400).json({ success: false, message: "Invalid instructor account." });
    }

    let mediaToDelete = [];
    let deletionSummary = null;
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const instructor = await User.findById(instructorId).session(session);
            if (!instructor) throw requestError(404, "Instructor account not found.");
            if (!hasRole(instructor, "instructor") || hasRole(instructor, "admin")) {
                throw requestError(409, "Only non-administrator instructor accounts can be deleted here.");
            }

            const courses = await Course.find({ instructor: instructor._id })
                .select("thumbnailUrl lessons.videoUrl")
                .session(session)
                .lean();
            const courseIds = courses.map((course) => course._id);
            const conversations = await Conversation.find({
                $or: [{ instructor: instructor._id }, { student: instructor._id }],
            })
                .select("_id")
                .session(session)
                .lean();
            const conversationIds = conversations.map((conversation) => conversation._id);
            mediaToDelete = [
                ...courses.map((course) => course.thumbnailUrl).filter(Boolean),
                ...courses.flatMap((course) => (course.lessons || []).map((lesson) => lesson.videoUrl).filter(Boolean)),
                instructor.photoUrl,
            ].filter(Boolean);

            const enrollmentResult = await Enrollment.deleteMany({
                $or: [{ course: { $in: courseIds } }, { student: instructor._id }],
            }, { session });
            const assessmentSubmissionResult = await AssessmentSubmission.deleteMany({
                $or: [{ course: { $in: courseIds } }, { student: instructor._id }],
            }, { session });
            const assessmentResult = await Assessment.deleteMany({
                course: { $in: courseIds },
            }, { session });
            const reviewResult = await Review.deleteMany({
                $or: [
                    { course: { $in: courseIds } },
                    { instructor: instructor._id },
                    { student: instructor._id },
                ],
            }, { session });
            const paymentResult = await Payment.deleteMany({
                $or: [
                    { course: { $in: courseIds } },
                    { instructor: instructor._id },
                    { student: instructor._id },
                ],
            }, { session });
            const messageResult = await Message.deleteMany({
                conversation: { $in: conversationIds },
            }, { session });
            const conversationResult = await Conversation.deleteMany({
                $or: [{ instructor: instructor._id }, { student: instructor._id }],
            }, { session });
            const courseResult = await Course.deleteMany({ instructor: instructor._id }, { session });
            if (courseResult.deletedCount !== courseIds.length) {
                throw requestError(409, "The instructor's courses changed during deletion. Please retry.");
            }
            const userResult = await User.deleteOne({ _id: instructor._id }, { session });
            if (userResult.deletedCount !== 1) {
                throw requestError(409, "The instructor account changed during deletion. Please retry.");
            }

            deletionSummary = {
                courses: courseResult.deletedCount,
                enrollments: enrollmentResult.deletedCount,
                assessments: assessmentResult.deletedCount,
                assessmentSubmissions: assessmentSubmissionResult.deletedCount,
                reviews: reviewResult.deletedCount,
                payments: paymentResult.deletedCount,
                conversations: conversationResult.deletedCount,
                messages: messageResult.deletedCount,
            };
        });
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error("Delete instructor cascade failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete the instructor and related learning data. No records were intentionally removed.",
        });
    } finally {
        await session.endSession();
    }

    const uniqueMedia = [...new Set(mediaToDelete)];
    const cleanupResults = await Promise.allSettled(
        uniqueMedia.map(async (url) => {
            await deleteCourseImage(url);
            await deleteLessonVideo(url);
            await deleteProfilePhoto(url);
        })
    );
    const cleanupFailures = cleanupResults.filter((result) => result.status === "rejected");
    for (const failure of cleanupFailures) {
        console.error("Instructor media cleanup failed:", failure.reason);
    }

    return res.json({
        success: true,
        deleted: deletionSummary,
        warning: cleanupFailures.length
            ? "The account and database records were deleted, but some uploaded files could not be removed. Check the server logs."
            : "",
    });
}

module.exports = { deleteAdminInstructor, listAdminInstructors };
