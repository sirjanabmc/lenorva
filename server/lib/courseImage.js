const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const uploadDirectory = path.join(__dirname, "..", "uploads", "course-covers");

function getCourseImageExtension(file) {
    if (!file?.buffer) return null;
    const { buffer, mimetype } = file;
    const isPng = buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isGif = /^GIF8[79]a$/.test(buffer.subarray(0, 6).toString("ascii"));
    const isWebp = buffer.subarray(0, 4).toString("ascii") === "RIFF"
        && buffer.subarray(8, 12).toString("ascii") === "WEBP";

    return [
        [isJpeg, "image/jpeg", ".jpg"],
        [isPng, "image/png", ".png"],
        [isWebp, "image/webp", ".webp"],
        [isGif, "image/gif", ".gif"],
    ].find(([matches, type]) => matches && type === mimetype)?.[2] || null;
}

async function saveCourseImage(file) {
    const extension = getCourseImageExtension(file);
    if (!extension) {
        const error = new Error("The selected file is not a valid supported image.");
        error.status = 400;
        throw error;
    }

    const filename = `${randomUUID()}${extension}`;
    await fs.mkdir(uploadDirectory, { recursive: true });
    await fs.writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: "wx" });
    return `/uploads/course-covers/${filename}`;
}

function isManagedCourseImage(url) {
    return /^\/uploads\/course-covers\/[0-9a-f-]+\.(?:jpg|png|webp|gif)$/i.test(url || "");
}

async function deleteCourseImage(url) {
    if (!isManagedCourseImage(url)) return;
    try {
        await fs.unlink(path.join(uploadDirectory, path.basename(url)));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = {
    deleteCourseImage,
    getCourseImageExtension,
    saveCourseImage,
};
