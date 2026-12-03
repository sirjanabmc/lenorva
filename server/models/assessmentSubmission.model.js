const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema({
    question: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },
    selectedOptionIndex: { type: Number, required: true, min: 0, max: 5 },
    isCorrect: { type: Boolean, default: false },
    pointsEarned: { type: Number, min: 0, default: 0 },
    pointsPossible: { type: Number, min: 0, default: 0 },
});

const assessmentSubmissionSchema = new mongoose.Schema(
    {
        assessment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Assessment",
            required: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        answers: { type: [answerSchema], default: [] },
        answerText: { type: String, trim: true, maxlength: 10000, default: "" },
        status: {
            type: String,
            enum: ["submitted", "graded"],
            default: "submitted",
        },
        scorePoints: { type: Number, min: 0, max: 1000, default: null },
        feedback: { type: String, trim: true, maxlength: 2000, default: "" },
        submittedAt: { type: Date, default: Date.now },
        gradedAt: { type: Date, default: null },
        grader: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    { timestamps: true }
);

assessmentSubmissionSchema.index({ assessment: 1, student: 1 }, { unique: true });
assessmentSubmissionSchema.index({ course: 1, submittedAt: -1 });

module.exports = mongoose.model("AssessmentSubmission", assessmentSubmissionSchema);
