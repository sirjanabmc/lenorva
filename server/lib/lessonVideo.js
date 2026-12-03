const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const uploadDirectory = path.join(__dirname, "..", "uploads", "course-videos");

function getVideoExtension(file, header) {
    const { mimetype } = file;
    const isMp4 = header.subarray(4, 8).toString("ascii") === "ftyp";
    const isWebm = header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    const isOgg = header.subarray(0, 4).toString("ascii") === "OggS";

    if (mimetype === "video/mp4" && isMp4) return ".mp4";
    if (mimetype === "video/quicktime" && isMp4) return ".mov";
    if (mimetype === "video/webm" && isWebm) return ".webm";
    if (mimetype === "video/ogg" && isOgg) return ".ogv";
    return null;
}

async function saveLessonVideo(file) {
    if (!file?.path) {
        const error = new Error("The lesson video upload is missing.");
        error.status = 400;
        throw error;
    }

    const handle = await fs.open(file.path, "r");
    let header;
    try {
        header = Buffer.alloc(12);
        const { bytesRead } = await handle.read(header, 0, header.length, 0);
        header = header.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }

    const extension = getVideoExtension(file, header);
    if (!extension) {
        const error = new Error("The selected file is not a valid supported video.");
        error.status = 400;
        throw error;
    }

    await fs.mkdir(uploadDirectory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    await fs.rename(file.path, path.join(uploadDirectory, filename));
    return `/uploads/course-videos/${filename}`;
}

function isManagedLessonVideo(url) {
    return /^\/uploads\/course-videos\/[0-9a-f-]+\.(?:mp4|mov|webm|ogv)$/i.test(url || "");
}

async function deleteLessonVideo(url) {
    if (!isManagedLessonVideo(url)) return;
    try {
        await fs.unlink(path.join(uploadDirectory, path.basename(url)));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = {
    deleteLessonVideo,
    getVideoExtension,
    isManagedLessonVideo,
    saveLessonVideo,
};
