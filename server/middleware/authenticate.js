const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { hasRole } = require("../lib/userRoles");

async function authenticate(req, res, next) {
    const authorization = req.get("authorization") || "";
    if (!authorization.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, message: "Please sign in." });
    }

    try {
        const payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
        const user = await User.findById(payload.userId)
            .select("_id role roles firstName lastName active emailVerified");
        if (!user) {
            return res.status(401).json({ success: false, message: "Please sign in again." });
        }
        if (user.emailVerified !== true) {
            return res.status(403).json({
                success: false,
                code: "EMAIL_NOT_VERIFIED",
                message: "Verify your email address before signing in.",
            });
        }
        if (user.active === false) {
            return res.status(403).json({ success: false, message: "This account has been deactivated. Contact the administrator." });
        }
        req.user = user;
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
            return res.status(401).json({ success: false, message: "Please sign in again." });
        }
        return next(error);
    }
}

function optionalAuthenticate(req, res, next) {
    const authorization = req.get("authorization") || "";
    if (!authorization.startsWith("Bearer ")) {
        return next();
    }
    return authenticate(req, res, next);
}

function requireStudent(req, res, next) {
    if (!hasRole(req.user, "student")) {
        return res.status(403).json({ success: false, message: "Student access is required." });
    }
    return next();
}

function requireStudentWorkspace(req, res, next) {
    if (
        !hasRole(req.user, "student")
        && !hasRole(req.user, "instructor")
        && !hasRole(req.user, "admin")
    ) {
        return res.status(403).json({ success: false, message: "Student workspace access is required." });
    }
    return next();
}

function requireInstructor(req, res, next) {
    if (!hasRole(req.user, "instructor") && !hasRole(req.user, "admin")) {
        return res.status(403).json({ success: false, message: "Instructor access is required." });
    }
    return next();
}

function requireAdmin(req, res, next) {
    if (!hasRole(req.user, "admin")) {
        return res.status(403).json({ success: false, message: "Administrator access is required." });
    }
    return next();
}

function requireLibraryAdmin(req, res, next) {
    if (!hasRole(req.user, "admin") && !hasRole(req.user, "instructor")) {
        return res.status(403).json({ success: false, message: "Library administrator access is required." });
    }
    return next();
}

module.exports = {
    authenticate,
    optionalAuthenticate,
    requireAdmin,
    requireInstructor,
    requireLibraryAdmin,
    requireStudent,
    requireStudentWorkspace,
};
