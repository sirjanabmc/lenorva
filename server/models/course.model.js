const mongoose = require("mongoose");

const lessonSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    videoUrl: { type: String, trim: true, maxlength: 500, default: "" },
    order: { type: Number, required: true, min: 1 },
});

const courseSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 120 },
        slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
        description: { type: String, required: true, trim: true, maxlength: 2000 },
        category: { type: String, required: true, trim: true, maxlength: 60 },
        level: {
            type: String,
            required: true,
            enum: ["Beginner", "Intermediate", "Advanced"],
        },
        instructor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        instructorName: { type: String, required: true, trim: true, maxlength: 120 },
        thumbnailUrl: { type: String, default: "" },
        priceNpr: { type: Number, required: true, min: 0, default: 0 },
        lessons: {
            type: [lessonSchema],
            validate: {
                validator: (lessons) => lessons.length > 0,
                message: "A course must have at least one lesson.",
            },
        },
        published: { type: Boolean, default: true },
    },
    { timestamps: true }
);

courseSchema.index({ published: 1, category: 1 });

module.exports = mongoose.model("Course", courseSchema);
