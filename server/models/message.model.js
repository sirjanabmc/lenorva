const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema(
    {
        kind: {
            type: String,
            enum: ["image", "video"],
            required: true,
        },
        url: {
            type: String,
            required: true,
            match: /^\/uploads\/messages\/[0-9a-f-]+\.(?:jpg|png|webp|gif|mp4|mov|webm|ogv)$/i,
        },
        fileName: {
            type: String,
            required: true,
            maxlength: 120,
        },
        mimeType: {
            type: String,
            enum: [
                "image/jpeg",
                "image/png",
                "image/webp",
                "image/gif",
                "video/mp4",
                "video/webm",
                "video/quicktime",
                "video/ogg",
            ],
            required: true,
        },
        size: {
            type: Number,
            min: 1,
            max: 50 * 1024 * 1024,
            required: true,
        },
    },
    { _id: false }
);

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true,
        },
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        body: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: "",
        },
        attachment: {
            type: attachmentSchema,
            default: undefined,
        },
        readAt: {
            type: Date,
            default: null,
        },
        editedAt: {
            type: Date,
            default: null,
        },
        unsentAt: {
            type: Date,
            default: null,
        },
        deletedFor: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        }],
    },
    { timestamps: true }
);

messageSchema.pre("validate", function validateBodyOrAttachment() {
    if (!this.unsentAt && !this.body?.trim() && !this.attachment?.url) {
        this.invalidate("body", "A message must contain text or an attachment.");
    }
});

messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ recipient: 1, readAt: 1, conversation: 1 });

module.exports = mongoose.model("Message", messageSchema);
