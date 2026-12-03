const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");

const temporaryDirectory = path.join(__dirname, "..", ".tmp", "course-media");
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const videoTypes = new Set(["video/mp4", "video/webm", "video/quicktime", "video/ogg"]);

const upload = multer({
    storage: multer.diskStorage({
        destination(_req, _file, callback) {
            fs.mkdir(temporaryDirectory, { recursive: true }, (error) => {
                callback(error, temporaryDirectory);
            });
        },
        filename(_req, _file, callback) {
            callback(null, randomUUID());
        },
    }),
    limits: {
        fileSize: 250 * 1024 * 1024,
        files: 11,
        fields: 1,
        fieldSize: 2 * 1024 * 1024,
    },
    fileFilter(_req, file, callback) {
        const allowed = file.fieldname === "thumbnail"
            ? imageTypes.has(file.mimetype)
            : file.fieldname === "lessonVideos" && videoTypes.has(file.mimetype);
        if (!allowed) {
            const error = new Error(
                file.fieldname === "thumbnail"
                    ? "Choose a JPEG, PNG, WebP, or GIF course image."
                    : "Choose an MP4, WebM, MOV, or OGG lesson video."
            );
            error.status = 400;
            callback(error);
            return;
        }
        callback(null, true);
    },
});

function removeTemporaryFiles(files = {}) {
    const allFiles = Object.values(files).flat();
    return Promise.all(allFiles.map(async (file) => {
        if (!file?.path) return;
        try {
            await fs.promises.unlink(file.path);
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
        }
    }));
}

function courseMediaUpload(req, res, next) {
    upload.fields([
        { name: "thumbnail", maxCount: 1 },
        { name: "lessonVideos", maxCount: 10 },
    ])(req, res, async (error) => {
        if (!error) {
            next();
            return;
        }
        try {
            await removeTemporaryFiles(req.files);
        } catch (cleanupError) {
            console.error("Unable to clean temporary course uploads:", cleanupError.message);
        }
        next(error);
    });
}

courseMediaUpload.removeTemporaryFiles = removeTemporaryFiles;

module.exports = courseMediaUpload;
