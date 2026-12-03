const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        instructor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
        },
    },
    { timestamps: true }
);

conversationSchema.index({ student: 1, instructor: 1, course: 1 }, { unique: true });
conversationSchema.index({ student: 1, instructor: 1 });
conversationSchema.index({ student: 1, updatedAt: -1 });
conversationSchema.index({ instructor: 1, updatedAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
