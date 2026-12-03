const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { getVideoExtension } = require("./lessonVideo");

const uploadDirectory = path.join(__dirname, "..", "uploads", "messages");

function getImageExtension(file, header) {
    const { mimetype } = file;
    const isPng = header.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isGif = /^GIF8[79]a$/.test(header.subarray(0, 6).toString("ascii"));
    const isWebp = header.subarray(0, 4).toString("ascii") === "RIFF"
        && header.subarray(8, 12).toString("ascii") === "WEBP";

    return [
        [isJpeg, "image/jpeg", ".jpg"],
        [isPng, "image/png", ".png"],
        [isWebp, "image/webp", ".webp"],
        [isGif, "image/gif", ".gif"],
    ].find(([matches, type]) => matches && type === mimetype)?.[2] || null;
}

function getMessageMediaExtension(file, header) {
    return getImageExtension(file, header) || getVideoExtension(file, header);
}

async function removeTemporaryMessageMedia(filePath) {
    if (!filePath) return;
    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

async function saveMessageMedia(file) {
    if (!file?.path) {
        const error = new Error("Choose an image or video to attach.");
        error.status = 400;
        throw error;
    }

    const handle = await fs.open(file.path, "r");
    let header;
    try {
        header = Buffer.alloc(16);
        const { bytesRead } = await handle.read(header, 0, header.length, 0);
        header = header.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }

    const extension = getMessageMediaExtension(file, header);
    if (!extension) {
        const error = new Error("The selected file is not a valid supported image or video.");
        error.status = 400;
        throw error;
    }

    await fs.mkdir(uploadDirectory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    const url = `/uploads/messages/${filename}`;
    await fs.rename(file.path, path.join(uploadDirectory, filename));
    const originalName = String(file.originalname || "attachment")
        .split(/[\\/]/)
        .pop()
        .replace(/[\r\n]/g, "")
        .slice(0, 120);

    return {
        kind: file.mimetype.startsWith("image/") ? "image" : "video",
        url,
        fileName: originalName || "attachment",
        mimeType: file.mimetype,
        size: file.size,
    };
}

function isManagedMessageMedia(url) {
    return /^\/uploads\/messages\/[0-9a-f-]+\.(?:jpg|png|webp|gif|mp4|mov|webm|ogv)$/i.test(url || "");
}

async function deleteMessageMedia(url) {
    if (!isManagedMessageMedia(url)) return;
    try {
        await fs.unlink(path.join(uploadDirectory, path.basename(url)));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = {
    deleteMessageMedia,
    getMessageMediaExtension,
    isManagedMessageMedia,
    removeTemporaryMessageMedia,
    saveMessageMedia,
};
