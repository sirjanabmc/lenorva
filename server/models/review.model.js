const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },
        instructor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, required: true, trim: true, maxlength: 2000 },
    },
    { timestamps: true }
);

reviewSchema.index({ student: 1, course: 1 }, { unique: true });
reviewSchema.index({ instructor: 1, updatedAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
