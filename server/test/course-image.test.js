const assert = require("node:assert/strict");
const test = require("node:test");
const { getCourseImageExtension } = require("../lib/courseImage");

test("course cover upload accepts a matching JPEG signature and content type", () => {
    const file = {
        mimetype: "image/jpeg",
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
    };
    assert.equal(getCourseImageExtension(file), ".jpg");
});

test("course cover upload accepts PNG, WebP, and GIF signatures", () => {
    const png = {
        mimetype: "image/png",
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    };
    const webp = {
        mimetype: "image/webp",
        buffer: Buffer.from("RIFF0000WEBP"),
    };
    const gif = {
        mimetype: "image/gif",
        buffer: Buffer.from("GIF89a"),
    };
    assert.equal(getCourseImageExtension(png), ".png");
    assert.equal(getCourseImageExtension(webp), ".webp");
    assert.equal(getCourseImageExtension(gif), ".gif");
});

test("course cover upload rejects mismatched types and fake image signatures", () => {
    assert.equal(getCourseImageExtension({
        mimetype: "image/png",
        buffer: Buffer.from("not actually a png"),
    }), null);
    assert.equal(getCourseImageExtension({
        mimetype: "text/plain",
        buffer: Buffer.from([0xff, 0xd8, 0xff]),
    }), null);
    assert.equal(getCourseImageExtension(null), null);
});
