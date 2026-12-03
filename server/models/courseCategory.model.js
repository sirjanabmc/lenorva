const mongoose = require("mongoose");

const courseCategorySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 60 },
        key: { type: String, required: true, trim: true, lowercase: true, unique: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model("CourseCategory", courseCategorySchema);
