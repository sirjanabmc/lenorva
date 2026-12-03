
const express = require("express");
const {
    getCurrentUser,
    addUserRole,
    loginUser,
    requestPasswordReset,
    registerUser,
    resendEmailVerification,
    resetPassword,
    verifyEmail,
    verifyLoginEmail,
    updateCurrentUser,
} = require("../controllers/user.controller");
const { authenticate } = require("../middleware/authenticate");
const profileUpload = require("../middleware/profileUpload");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/verify-email", verifyEmail);
router.post("/verify-login", verifyLoginEmail);
router.post("/resend-verification", resendEmailVerification);
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password", resetPassword);
router.get("/me", getCurrentUser);
router.patch("/me", profileUpload.single("photo"), updateCurrentUser);
router.post("/me/roles", authenticate, addUserRole);

module.exports = router;
