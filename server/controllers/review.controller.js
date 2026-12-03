const mongoose = require("mongoose");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Review = require("../models/review.model");

function serializeStudentReview(review) {
    return {
        id: String(review._id),
        courseId: String(review.course),
        rating: review.rating,
        comment: review.comment,
        updatedAt: review.updatedAt,
    };
}

async function getStudentReviews(req, res) {
    try {
        const reviews = await Review.find({ student: req.user._id })
            .sort({ updatedAt: -1 })
            .lean();
        return res.json({
            success: true,
            reviews: reviews.map(serializeStudentReview),
        });
    } catch (error) {
        console.error("Load student reviews error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your course reviews." });
    }
}

async function submitCourseReview(req, res) {
    const { courseId } = req.params;
    const { rating, comment } = req.body || {};
    if (!mongoose.isValidObjectId(courseId)) {
        return res.status(400).json({ success: false, message: "Select a valid course." });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ success: false, message: "Choose a rating from 1 to 5 stars." });
    }
    if (typeof comment !== "string" || !comment.trim() || comment.trim().length > 2000) {
        return res.status(400).json({ success: false, message: "Write a review of 1 to 2,000 characters." });
    }

    try {
        const course = await Course.findById(courseId).select("_id instructor");
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found." });
        }
        if (!course.instructor) {
            return res.status(409).json({ success: false, message: "This course has no instructor to receive reviews." });
        }
        const enrollment = await Enrollment.exists({
            student: req.user._id,
            course: course._id,
        });
        if (!enrollment) {
            return res.status(403).json({ success: false, message: "Enroll in this course before writing a review." });
        }

        const filter = { student: req.user._id, course: course._id };
        const update = {
            $set: {
                instructor: course.instructor,
                rating,
                comment: comment.trim(),
            },
            $setOnInsert: filter,
        };
        const options = { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true };
        let review;
        try {
            review = await Review.findOneAndUpdate(filter, update, options);
        } catch (error) {
            if (error.code !== 11000) throw error;
            review = await Review.findOneAndUpdate(filter, update.$set, { new: true, runValidators: true });
        }

        return res.status(200).json({
            success: true,
            review: serializeStudentReview(review),
        });
    } catch (error) {
        console.error("Save course review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your course review." });
    }
}

async function getInstructorReviews(req, res) {
    try {
        const [summary, reviews] = await Promise.all([
            Review.aggregate([
                { $match: { instructor: req.user._id } },
                { $group: { _id: null, count: { $sum: 1 }, averageRating: { $avg: "$rating" } } },
            ]),
            Review.find({ instructor: req.user._id })
                .sort({ updatedAt: -1 })
                .limit(10)
                .populate("student", "firstName lastName")
                .populate("course", "title")
                .lean(),
        ]);
        const aggregate = summary[0];
        return res.json({
            success: true,
            summary: {
                count: aggregate?.count || 0,
                averageRating: aggregate ? Math.round(aggregate.averageRating * 10) / 10 : 0,
            },
            reviews: reviews
                .filter((review) => review.course && review.student)
                .map((review) => ({
                    id: String(review._id),
                    courseId: String(review.course._id),
                    courseTitle: review.course.title,
                    studentName: `${review.student.firstName} ${review.student.lastName}`.trim(),
                    rating: review.rating,
                    comment: review.comment,
                    updatedAt: review.updatedAt,
                })),
        });
    } catch (error) {
        console.error("Load instructor reviews error:", error);
        return res.status(500).json({ success: false, message: "Unable to load course reviews." });
    }
}

module.exports = {
    getInstructorReviews,
    getStudentReviews,
    submitCourseReview,
};
