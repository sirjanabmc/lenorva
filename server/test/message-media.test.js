const assert = require("node:assert/strict");
const test = require("node:test");
const {
    getMessageMediaExtension,
    isManagedMessageMedia,
} = require("../lib/messageMedia");
const Message = require("../models/message.model");

test("message attachments accept supported image and video signatures", () => {
    assert.equal(getMessageMediaExtension({ mimetype: "image/jpeg" }, Buffer.from([0xff, 0xd8, 0xff, 0x00])), ".jpg");
    assert.equal(getMessageMediaExtension({
        mimetype: "image/png",
    }, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), ".png");
    assert.equal(getMessageMediaExtension({ mimetype: "image/gif" }, Buffer.from("GIF89a")), ".gif");
    assert.equal(getMessageMediaExtension({
        mimetype: "image/webp",
    }, Buffer.from("RIFF1234WEBP")), ".webp");
    assert.equal(getMessageMediaExtension({
        mimetype: "video/mp4",
    }, Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])), ".mp4");
    assert.equal(getMessageMediaExtension({
        mimetype: "video/webm",
    }, Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x93])), ".webm");
});

test("message attachment validation rejects mismatched MIME types and unsafe paths", () => {
    assert.equal(getMessageMediaExtension({ mimetype: "image/jpeg" }, Buffer.from("not a jpeg")), null);
    assert.equal(getMessageMediaExtension({ mimetype: "text/plain" }, Buffer.from("GIF89a")), null);
    assert.equal(isManagedMessageMedia("/uploads/messages/123e4567-e89b-12d3-a456-426614174000.jpg"), true);
    assert.equal(isManagedMessageMedia("/uploads/messages/../../secret.txt"), false);
    assert.equal(isManagedMessageMedia("https://example.com/image.jpg"), false);
});

test("a message must contain text or a complete image/video attachment", async () => {
    const message = new Message({
        conversation: "507f1f77bcf86cd799439011",
        sender: "507f1f77bcf86cd799439012",
        recipient: "507f1f77bcf86cd799439013",
        attachment: {
            kind: "image",
            url: "/uploads/messages/123e4567-e89b-12d3-a456-426614174000.jpg",
            fileName: "lesson.jpg",
            mimeType: "image/jpeg",
            size: 1024,
        },
    });
    await assert.doesNotReject(message.validate());

    message.attachment = undefined;
    await assert.rejects(message.validate());
});
