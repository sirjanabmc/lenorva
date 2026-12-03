const mongoose = require("mongoose");

const enrollmentSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },
        completedLessons: [{
            type: mongoose.Schema.Types.ObjectId,
        }],
        enrolledAt: { type: Date, default: Date.now },
        completedAt: { type: Date, default: null },
        certificateCode: { type: String, default: "" },
    },
    { timestamps: true }
);

enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ course: 1, createdAt: 1 });

module.exports = mongoose.model("Enrollment", enrollmentSchema);
