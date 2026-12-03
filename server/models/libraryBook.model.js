const mongoose = require("mongoose");

const libraryBookSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 200 },
        author: { type: String, required: true, trim: true, maxlength: 120 },
        isbn: { type: String, trim: true, maxlength: 32, default: "" },
        description: { type: String, trim: true, maxlength: 3000, default: "" },
        coverUrl: { type: String, trim: true, maxlength: 1000, default: "" },
        category: { type: mongoose.Schema.Types.ObjectId, ref: "LibraryCategory", required: true },
        totalCopies: { type: Number, required: true, min: 0 },
        availableCopies: { type: Number, required: true, min: 0 },
        active: { type: Boolean, default: true },
    },
    { timestamps: true }
);

libraryBookSchema.index({ title: "text", author: "text", isbn: "text" });
libraryBookSchema.index({ category: 1, active: 1 });

module.exports = mongoose.model("LibraryBook", libraryBookSchema);
