const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
    prompt: { type: String, required: true, trim: true, maxlength: 500 },
    options: {
        type: [{ type: String, required: true, trim: true, maxlength: 200 }],
        validate: {
            validator: (options) => options.length >= 2 && options.length <= 6,
            message: "A quiz question must have between 2 and 6 options.",
        },
    },
    correctOptionIndex: { type: Number, required: true, min: 0 },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    explanation: { type: String, trim: true, maxlength: 1000, default: "" },
});

questionSchema.path("correctOptionIndex").validate(function (value) {
    return Number.isInteger(value) && value < this.options.length;
}, "Choose a correct option that exists.");

const assessmentSchema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
            index: true,
        },
        instructor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        type: {
            type: String,
            enum: ["quiz", "assignment"],
            required: true,
        },
        title: { type: String, required: true, trim: true, maxlength: 120 },
        instructions: { type: String, required: true, trim: true, maxlength: 2000 },
        dueAt: { type: Date, default: null },
        maxPoints: { type: Number, required: true, min: 1, max: 1000, default: 100 },
        questions: {
            type: [questionSchema],
            default: [],
        },
        published: { type: Boolean, default: true },
    },
    { timestamps: true }
);

assessmentSchema.pre("validate", function () {
    if (this.type === "quiz" && (this.questions.length < 1 || this.questions.length > 50)) {
        this.invalidate("questions", "A quiz must contain between 1 and 50 questions.");
    }
    if (this.type === "assignment" && this.questions.length) {
        this.invalidate("questions", "Assignments cannot contain quiz questions.");
    }
});

assessmentSchema.index({ course: 1, createdAt: -1 });

module.exports = mongoose.model("Assessment", assessmentSchema);
