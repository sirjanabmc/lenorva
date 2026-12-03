const fs = require("node:fs");
const fsPromises = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");

const temporaryDirectory = path.join(__dirname, "..", ".tmp", "message-media");
const allowedTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/ogg",
]);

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
        fileSize: 50 * 1024 * 1024,
        files: 1,
        fields: 2,
        fieldSize: 2000,
    },
    fileFilter(_req, file, callback) {
        if (!allowedTypes.has(file.mimetype)) {
            const error = new Error("Attach a JPEG, PNG, WebP, GIF, MP4, WebM, MOV, or OGG file.");
            error.status = 400;
            return callback(error);
        }
        return callback(null, true);
    },
});

function messageMediaUpload(req, res, next) {
    upload.single("attachment")(req, res, (error) => {
        if (error?.code === "LIMIT_FILE_SIZE") {
            error.status = 413;
            error.message = "Attachments must be 50 MB or smaller.";
        }
        if (!error) {
            next();
            return;
        }
        fsPromises.unlink(req.file?.path || "")
            .catch((cleanupError) => {
                if (cleanupError.code !== "ENOENT") {
                    console.error("Unable to clean a failed message upload:", cleanupError.message);
                }
            })
            .finally(() => next(error));
    });
}

module.exports = messageMediaUpload;
