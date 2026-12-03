const fs = require("node:fs/promises");
const path = require("node:path");

const uploadDirectory = path.join(__dirname, "..", "uploads");

function isManagedProfilePhoto(photoUrl) {
    return /^\/uploads\/[0-9a-f-]+\.(?:jpg|png|webp|gif)$/i.test(photoUrl || "");
}

async function deleteProfilePhoto(photoUrl) {
    if (!isManagedProfilePhoto(photoUrl)) return;
    try {
        await fs.unlink(path.join(uploadDirectory, path.basename(photoUrl)));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = { deleteProfilePhoto, isManagedProfilePhoto };
