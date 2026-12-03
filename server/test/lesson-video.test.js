const assert = require("node:assert/strict");
const test = require("node:test");
const { getVideoExtension, isManagedLessonVideo } = require("../lib/lessonVideo");

test("lesson video upload accepts supported media signatures", () => {
    assert.equal(getVideoExtension({
        mimetype: "video/mp4",
    }, Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])), ".mp4");
    assert.equal(getVideoExtension({
        mimetype: "video/webm",
    }, Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x93])), ".webm");
    assert.equal(getVideoExtension({
        mimetype: "video/ogg",
    }, Buffer.from("OggS0000")), ".ogv");
    assert.equal(getVideoExtension({
        mimetype: "video/quicktime",
    }, Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])), ".mov");
});

test("lesson video upload rejects mismatched or unsupported signatures", () => {
    assert.equal(getVideoExtension({
        mimetype: "video/mp4",
    }, Buffer.from("not an mp4")), null);
    assert.equal(getVideoExtension({
        mimetype: "text/plain",
    }, Buffer.from("OggS0000")), null);
});

test("only generated lesson video paths are eligible for deletion", () => {
    assert.equal(isManagedLessonVideo("/uploads/course-videos/123e4567-e89b-12d3-a456-426614174000.mp4"), true);
    assert.equal(isManagedLessonVideo("https://example.com/video.mp4"), false);
    assert.equal(isManagedLessonVideo("/uploads/course-videos/../../secrets.txt"), false);
});
