const bcrypt = require("bcryptjs");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const { getUserRoles, hasRole } = require("../lib/userRoles");
const { isManagedProfilePhoto: isManagedPhotoUrl } = require("../lib/profilePhoto");
const User = require("../models/user.model");

const uploadDirectory = path.join(__dirname, "..", "uploads");
const passwordResetLifetimeMs = 60 * 60 * 1000;
const passwordResetRequestCooldownMs = 60 * 1000;
const emailVerificationLifetimeMs = 24 * 60 * 60 * 1000;
const emailVerificationRequestCooldownMs = 60 * 1000;
const loginVerificationLifetimeMs = 15 * 60 * 1000;

function hashResetToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

async function sendPasswordResetEmail(user, token) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error("SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS must be configured");
    }

    const password = SMTP_HOST.toLowerCase() === "smtp.gmail.com"
        ? SMTP_PASS.replace(/\s+/g, "")
        : SMTP_PASS;
    const port = Number(SMTP_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("SMTP_PORT must be a valid port number");
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: SMTP_USER, pass: password },
    });
    const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");
    const resetUrl = new URL("/reset-password", `${clientOrigin}/`);
    resetUrl.searchParams.set("token", token);
    resetUrl.searchParams.set("email", user.emailAddress);
    const name = escapeHtml(user.firstName);
    const resetLink = escapeHtml(resetUrl.toString());

    await transporter.sendMail({
        from: process.env.SMTP_FROM || SMTP_USER,
        to: user.emailAddress,
        subject: "Reset your Learnova LMS password",
        text: `Hi ${user.firstName},\n\nUse this one-time link within 1 hour to verify your email and set a new Learnova LMS password:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `<div style="margin:0;padding:40px 16px;background:#f5f3ff;font-family:Arial,sans-serif;color:#1f2937"><div style="max-width:520px;margin:0 auto;padding:36px 32px;background:#fff;border:1px solid #e9e5f5;border-radius:20px"><div style="margin-bottom:28px;color:#6d28d9;font-size:14px;font-weight:700;letter-spacing:1px">LEARNOVA</div><h1 style="margin:0 0 16px;font-size:25px;line-height:1.3">Reset your password</h1><p style="font-size:15px;line-height:1.7">Hi ${name}, we received a request to reset your Learnova password. Use the button below to choose a new one.</p><p style="margin:28px 0"><a href="${resetLink}" style="display:inline-block;padding:14px 22px;border-radius:10px;background:#6d28d9;color:#fff;text-decoration:none;font-size:15px;font-weight:700">Reset password</a></p><p style="font-size:13px;line-height:1.7;color:#6b7280">This one-time link expires in 1 hour. If you did not request a reset, you can safely ignore this email. Never share this link with anyone.</p><div style="margin-top:28px;padding-top:20px;border-top:1px solid #eeeaf5;font-size:12px;color:#9ca3af">Learnova · Learn, practice, grow</div></div></div>`,
    });
}

async function sendEmailVerification(user, token) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error("SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS must be configured");
    }

    const password = SMTP_HOST.toLowerCase() === "smtp.gmail.com"
        ? SMTP_PASS.replace(/\s+/g, "")
        : SMTP_PASS;
    const port = Number(SMTP_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("SMTP_PORT must be a valid port number");
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: SMTP_USER, pass: password },
    });
    const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");
    const verifyUrl = new URL("/verify-email", `${clientOrigin}/`);
    verifyUrl.searchParams.set("token", token);
    verifyUrl.searchParams.set("email", user.emailAddress);
    const name = escapeHtml(user.firstName);
    const verifyLink = escapeHtml(verifyUrl.toString());

    await transporter.sendMail({
        from: process.env.SMTP_FROM || SMTP_USER,
        to: user.emailAddress,
        subject: "Verify your Learnova LMS email",
        text: `Hi ${user.firstName},\n\nVerify your email address within 24 hours to sign in to Learnova LMS:\n${verifyUrl}\n\nIf you did not create this account, you can ignore this email.`,
        html: `<div style="margin:0;padding:40px 16px;background:#f5f3ff;font-family:Arial,sans-serif;color:#1f2937"><div style="max-width:520px;margin:0 auto;padding:36px 32px;background:#fff;border:1px solid #e9e5f5;border-radius:20px"><div style="margin-bottom:28px;color:#6d28d9;font-size:14px;font-weight:700;letter-spacing:1px">LEARNOVA</div><h1 style="margin:0 0 16px;font-size:25px;line-height:1.3">Verify your email</h1><p style="font-size:15px;line-height:1.7">Hi ${name}, verify your email address to finish creating your Learnova account.</p><p style="margin:28px 0"><a href="${verifyLink}" style="display:inline-block;padding:14px 22px;border-radius:10px;background:#6d28d9;color:#fff;text-decoration:none;font-size:15px;font-weight:700">Verify email</a></p><p style="font-size:13px;line-height:1.7;color:#6b7280">This one-time link expires in 24 hours. If you did not create this account, ignore this email.</p></div></div>`,
    });
}

async function sendLoginVerificationEmail(user, token) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error("SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS must be configured");
    }

    const password = SMTP_HOST.toLowerCase() === "smtp.gmail.com"
        ? SMTP_PASS.replace(/\s+/g, "")
        : SMTP_PASS;
    const port = Number(SMTP_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("SMTP_PORT must be a valid port number");
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: SMTP_USER, pass: password },
    });
    const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");
    const loginUrl = new URL("/verify-email", `${clientOrigin}/`);
    loginUrl.searchParams.set("loginToken", token);
    loginUrl.searchParams.set("email", user.emailAddress);
    const name = escapeHtml(user.firstName);
    const loginLink = escapeHtml(loginUrl.toString());

    await transporter.sendMail({
        from: process.env.SMTP_FROM || SMTP_USER,
        to: user.emailAddress,
        subject: "Confirm your Learnova sign-in",
        text: `Hi ${user.firstName},\n\nSomeone signed in to your Learnova account. Confirm this sign-in within 15 minutes by opening this one-time link:\n${loginUrl}\n\nIf you did not try to sign in, ignore this email and your account will remain protected.`,
        html: `<div style="margin:0;padding:40px 16px;background:#f5f3ff;font-family:Arial,sans-serif;color:#1f2937"><div style="max-width:520px;margin:0 auto;padding:36px 32px;background:#fff;border:1px solid #e9e5f5;border-radius:20px"><div style="margin-bottom:28px;color:#6d28d9;font-size:14px;font-weight:700;letter-spacing:1px">LEARNOVA</div><h1 style="margin:0 0 16px;font-size:25px;line-height:1.3">Confirm your sign-in</h1><p style="font-size:15px;line-height:1.7">Hi ${name}, confirm this sign-in to your Learnova account. The one-time link expires in 15 minutes.</p><p style="margin:28px 0"><a href="${loginLink}" style="display:inline-block;padding:14px 22px;border-radius:10px;background:#6d28d9;color:#fff;text-decoration:none;font-size:15px;font-weight:700">Confirm sign-in</a></p><p style="font-size:13px;line-height:1.7;color:#6b7280">If you did not try to sign in, ignore this email. Your account will remain protected.</p></div></div>`,
    });
}

function createToken(userId) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign({ userId }, secret, { expiresIn: "7d" });
}

function publicUser(user) {
    return {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        emailAddress: user.emailAddress,
        emailVerified: user.emailVerified === true,
        role: user.role,
        roles: getUserRoles(user),
        photoUrl: user.photoUrl,
    };
}

function getUserIdFromRequest(req) {
    const authorization = req.get("authorization") || "";
    const token = authorization.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";
    if (!token) {
        return null;
    }

    try {
        return jwt.verify(token, process.env.JWT_SECRET).userId;
    } catch {
        return null;
    }
}

function getImageExtension(file) {
    const { buffer, mimetype } = file;
    const isPng = buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isGif = /^GIF8[79]a$/.test(buffer.subarray(0, 6).toString("ascii"));
    const isWebp = buffer.subarray(0, 4).toString("ascii") === "RIFF"
        && buffer.subarray(8, 12).toString("ascii") === "WEBP";

    const imageTypes = [
        [isJpeg, "image/jpeg", ".jpg"],
        [isPng, "image/png", ".png"],
        [isWebp, "image/webp", ".webp"],
        [isGif, "image/gif", ".gif"],
    ];
    const imageType = imageTypes.find(([matches, type]) => matches && type === mimetype);
    return imageType?.[2] || null;
}

async function registerUser(req, res) {
    try {
        const { firstName, lastName, emailAddress, password } = req.body;
        if (![firstName, lastName, emailAddress, password].every(
            (value) => typeof value === "string" && value.trim()
        )) {
            return res.status(400).json({
                success: false,
                message: "First name, last name, email, and password are required.",
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters.",
            });
        }

        const normalizedEmail = emailAddress.trim().toLowerCase();
        const existingUser = await User.findOne({ emailAddress: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        const role = normalizedEmail === process.env.ADMIN_EMAIL?.trim().toLowerCase()
            ? "admin"
            : "student";
        const token = randomBytes(32).toString("hex");
        const user = await User.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            emailAddress: normalizedEmail,
            password: await bcrypt.hash(password, 12),
            emailVerified: false,
            emailVerificationToken: hashResetToken(token),
            emailVerificationExpires: new Date(Date.now() + emailVerificationLifetimeMs),
            emailVerificationRequestedAt: new Date(),
            role,
            roles: [role],
        });

        try {
            await sendEmailVerification(user, token);
        } catch (error) {
            user.emailVerificationToken = undefined;
            user.emailVerificationExpires = undefined;
            user.emailVerificationRequestedAt = undefined;
            await user.save();
            console.error("Email verification delivery failed:", error.message);
            return res.status(201).json({
                success: true,
                emailAddress: normalizedEmail,
                message: "Account created, but the verification email could not be sent. Use the resend option to try again.",
            });
        }

        return res.status(201).json({
            success: true,
            emailAddress: normalizedEmail,
            message: "Account created. Verify your email before signing in.",
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }
        console.error("Register error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create the account.",
        });
    }
}

async function loginUser(req, res) {
    try {
        const { emailAddress, password } = req.body;
        if (
            typeof emailAddress !== "string" ||
            !emailAddress.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required.",
            });
        }

        const user = await User.findOne({
            emailAddress: emailAddress.trim().toLowerCase(),
        });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }
        if (user.emailVerified !== true) {
            return res.status(403).json({
                success: false,
                code: "EMAIL_NOT_VERIFIED",
                message: "Verify your email address before signing in. Check your inbox or request a new verification link.",
            });
        }
        if (user.active === false) {
            return res.status(403).json({
                success: false,
                message: "This account has been deactivated. Contact the administrator.",
            });
        }

        const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        if (configuredAdminEmail && user.emailAddress === configuredAdminEmail && user.role !== "admin") {
            user.role = "admin";
            user.roles = ["admin"];
        }

        const loginVerificationToken = randomBytes(32).toString("hex");
        user.loginVerificationToken = hashResetToken(loginVerificationToken);
        user.loginVerificationExpires = new Date(Date.now() + loginVerificationLifetimeMs);
        await user.save();

        try {
            await sendLoginVerificationEmail(user, loginVerificationToken);
        } catch (error) {
            user.loginVerificationToken = undefined;
            user.loginVerificationExpires = undefined;
            await user.save();
            console.error("Login verification email delivery failed:", error.message);
            return res.status(503).json({
                success: false,
                message: "We couldn’t send your sign-in link right now. Please try again later.",
            });
        }

        return res.status(202).json({
            success: true,
            requiresEmailVerification: true,
            emailAddress: user.emailAddress,
            message: "We sent a one-time sign-in link to your email. Open it within 15 minutes to finish signing in.",
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to log in.",
        });
    }
}

async function verifyLoginEmail(req, res) {
    const { emailAddress, token } = req.body || {};
    if (
        typeof emailAddress !== "string"
        || !emailAddress.trim()
        || typeof token !== "string"
        || !/^[a-f0-9]{64}$/i.test(token)
    ) {
        return res.status(400).json({ success: false, message: "Use a valid sign-in link." });
    }

    try {
        const user = await User.findOneAndUpdate(
            {
                emailAddress: emailAddress.trim().toLowerCase(),
                emailVerified: true,
                active: { $ne: false },
                loginVerificationToken: hashResetToken(token),
                loginVerificationExpires: { $gt: new Date() },
            },
            {
                $unset: {
                    loginVerificationToken: 1,
                    loginVerificationExpires: 1,
                },
            },
            { new: true }
        );
        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This sign-in link is invalid or expired. Sign in again to request a new link.",
            });
        }

        return res.json({
            success: true,
            message: "Sign-in confirmed.",
            token: createToken(user._id.toString()),
            user: publicUser(user),
        });
    } catch (error) {
        console.error("Login email verification failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to confirm sign-in. Please try again." });
    }
}

async function verifyEmail(req, res) {
    const { emailAddress, token } = req.body || {};
    if (
        typeof emailAddress !== "string"
        || !emailAddress.trim()
        || typeof token !== "string"
        || !/^[a-f0-9]{64}$/i.test(token)
    ) {
        return res.status(400).json({ success: false, message: "Use a valid email verification link." });
    }

    try {
        const user = await User.findOne({
            emailAddress: emailAddress.trim().toLowerCase(),
            emailVerificationToken: hashResetToken(token),
            emailVerificationExpires: { $gt: new Date() },
        }).select("+emailVerificationToken +emailVerificationExpires");
        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This verification link is invalid or has expired. Request a new one.",
            });
        }
        user.emailVerified = true;
        user.emailVerificationToken = undefined;
        user.emailVerificationExpires = undefined;
        user.emailVerificationRequestedAt = undefined;
        await user.save();
        return res.json({ success: true, message: "Email verified. You can now sign in." });
    } catch (error) {
        console.error("Email verification failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to verify your email. Please try again." });
    }
}

async function resendEmailVerification(req, res) {
    const emailAddress = typeof req.body?.emailAddress === "string"
        ? req.body.emailAddress.trim().toLowerCase()
        : "";
    const genericResponse = {
        success: true,
        message: "If the account exists and still needs verification, a new link will be sent.",
    };
    if (!emailAddress || emailAddress.length > 254) {
        return res.json(genericResponse);
    }

    try {
        const user = await User.findOne({ emailAddress }).select(
            "+emailVerificationToken +emailVerificationExpires +emailVerificationRequestedAt"
        );
        if (
            !user
            || user.emailVerified === true
            || (
                user.emailVerificationRequestedAt
                && Date.now() - user.emailVerificationRequestedAt.getTime() < emailVerificationRequestCooldownMs
            )
        ) {
            return res.json(genericResponse);
        }

        const token = randomBytes(32).toString("hex");
        user.emailVerificationToken = hashResetToken(token);
        user.emailVerificationExpires = new Date(Date.now() + emailVerificationLifetimeMs);
        user.emailVerificationRequestedAt = new Date();
        await user.save();

        try {
            await sendEmailVerification(user, token);
        } catch (error) {
            user.emailVerificationToken = undefined;
            user.emailVerificationExpires = undefined;
            user.emailVerificationRequestedAt = undefined;
            await user.save();
            console.error("Email verification delivery failed:", error.message);
            return res.status(503).json({
                success: false,
                message: "We couldn’t send a verification email right now. Please try again later.",
            });
        }
        return res.json(genericResponse);
    } catch (error) {
        console.error("Resend email verification failed:", error.message);
        return res.status(503).json({
            success: false,
            message: "We couldn’t process the verification request right now. Please try again later.",
        });
    }
}

async function requestPasswordReset(req, res) {
    const genericResponse = {
        success: true,
        message: "If an account exists for this address, we’ll email a reset link. Check Spam or Junk, and wait a minute before requesting another link. Your password is never sent by email; never share the reset link.",
    };
    const emailAddress = typeof req.body?.emailAddress === "string"
        ? req.body.emailAddress.trim().toLowerCase()
        : "";

    if (!emailAddress || emailAddress.length > 254) {
        return res.status(200).json(genericResponse);
    }

    try {
        const user = await User.findOne({ emailAddress }).select(
            "+resetPasswordToken +resetPasswordExpires +resetPasswordRequestedAt"
        );
        if (
            !user ||
            (user.resetPasswordRequestedAt &&
                Date.now() - user.resetPasswordRequestedAt.getTime() < passwordResetRequestCooldownMs)
        ) {
            return res.status(200).json(genericResponse);
        }

        const token = randomBytes(32).toString("hex");
        user.resetPasswordToken = hashResetToken(token);
        user.resetPasswordExpires = new Date(Date.now() + passwordResetLifetimeMs);
        user.resetPasswordRequestedAt = new Date();
        await user.save();

        try {
            await sendPasswordResetEmail(user, token);
        } catch (error) {
            user.resetPasswordToken = undefined;
            user.resetPasswordExpires = undefined;
            user.resetPasswordRequestedAt = undefined;
            await user.save();
            const authenticationFailed = error.code === "EAUTH" || error.responseCode === 535;
            console.error(
                authenticationFailed
                    ? "Password reset SMTP authentication failed:"
                    : "Password reset email delivery failed:",
                error.message
            );
            const gmailHint = process.env.SMTP_HOST?.toLowerCase() === "smtp.gmail.com"
                ? " For Gmail, use a Gmail App Password."
                : "";
            return res.status(503).json({
                success: false,
                message: authenticationFailed
                    ? `Your configured email provider rejected its SMTP credentials. Check SMTP_USER and SMTP_PASS in server/.env.${gmailHint}`
                    : "We couldn’t send a reset email right now. Please try again later or contact support.",
            });
        }

        return res.status(200).json(genericResponse);
    } catch (error) {
        console.error("Password reset request failed:", error.message);
            return res.status(503).json({
                success: false,
                message: "We couldn’t process your reset request right now. Please try again later.",
            });
    }
}

async function resetPassword(req, res) {
    const { emailAddress, token, password } = req.body || {};
    if (
        typeof emailAddress !== "string" ||
        !emailAddress.trim() ||
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/i.test(token) ||
        typeof password !== "string" ||
        password.length < 8
    ) {
        return res.status(400).json({
            success: false,
            message: "Use a valid reset link and a password of at least 8 characters.",
        });
    }

    try {
        const user = await User.findOne({
            emailAddress: emailAddress.trim().toLowerCase(),
            resetPasswordToken: hashResetToken(token),
            resetPasswordExpires: { $gt: new Date() },
        }).select("+resetPasswordToken +resetPasswordExpires");

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired. Request a new one.",
            });
        }

        user.password = await bcrypt.hash(password, 12);
        user.emailVerified = true;
        user.emailVerificationToken = undefined;
        user.emailVerificationExpires = undefined;
        user.emailVerificationRequestedAt = undefined;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.resetPasswordRequestedAt = undefined;
        await user.save();

        return res.json({
            success: true,
            message: "Your password has been reset. You can now sign in.",
        });
    } catch (error) {
        console.error("Password reset failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to reset your password. Please try again.",
        });
    }
}

async function addUserRole(req, res) {
    const { role } = req.body || {};
    if (!["student", "instructor"].includes(role)) {
        return res.status(400).json({
            success: false,
            message: "Choose a valid student or instructor role.",
        });
    }

    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(401).json({ success: false, message: "Please sign in again." });
        }
        if (hasRole(user, "admin")) {
            return res.status(403).json({
                success: false,
                message: "Administrator accounts cannot change learning roles.",
            });
        }

        const roles = getUserRoles(user);
        if (!roles.includes(role)) {
            user.roles = [...roles, role];
            await user.save();
        }

        return res.json({ success: true, user: publicUser(user) });
    } catch (error) {
        console.error("Add user role error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your roles.",
        });
    }
}

async function getCurrentUser(req, res) {
    try {
        const userId = getUserIdFromRequest(req);
        if (!userId) {
            return res.status(401).json({ success: false, message: "Please sign in." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(401).json({ success: false, message: "Please sign in." });
        }
        if (user.emailVerified !== true) {
            return res.status(403).json({
                success: false,
                code: "EMAIL_NOT_VERIFIED",
                message: "Verify your email address before signing in.",
            });
        }
        const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        if (configuredAdminEmail && user.emailAddress === configuredAdminEmail && user.role !== "admin") {
            user.role = "admin";
            user.roles = ["admin"];
            await user.save();
        }

        return res.json({ success: true, user: publicUser(user) });
    } catch {
        return res.status(401).json({ success: false, message: "Please sign in again." });
    }
}

async function updateCurrentUser(req, res) {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
        return res.status(401).json({ success: false, message: "Please sign in." });
    }

    const firstName = typeof req.body.firstName === "string" ? req.body.firstName.trim() : "";
    const lastName = typeof req.body.lastName === "string" ? req.body.lastName.trim() : "";
    if (!firstName || !lastName || firstName.length > 60 || lastName.length > 60) {
        return res.status(400).json({
            success: false,
            message: "Enter a first and last name, each no longer than 60 characters.",
        });
    }

    let newPhotoUrl;
    if (req.file) {
        const extension = getImageExtension(req.file);
        if (!extension) {
            return res.status(400).json({
                success: false,
                message: "The selected file is not a valid supported image.",
            });
        }

        const filename = `${randomUUID()}${extension}`;
        await fs.promises.mkdir(uploadDirectory, { recursive: true });
        await fs.promises.writeFile(path.join(uploadDirectory, filename), req.file.buffer);
        newPhotoUrl = `/uploads/${filename}`;
    }

    try {
        const user = await User.findById(userId);
        if (!user) {
            if (newPhotoUrl) {
                await fs.promises.unlink(path.join(uploadDirectory, path.basename(newPhotoUrl)));
            }
            return res.status(401).json({ success: false, message: "Please sign in again." });
        }
        if (user.emailVerified !== true) {
            if (newPhotoUrl) {
                await fs.promises.unlink(path.join(uploadDirectory, path.basename(newPhotoUrl)));
            }
            return res.status(403).json({
                success: false,
                code: "EMAIL_NOT_VERIFIED",
                message: "Verify your email address before signing in.",
            });
        }

        const previousPhotoUrl = user.photoUrl;
        user.firstName = firstName;
        user.lastName = lastName;
        if (newPhotoUrl) {
            user.photoUrl = newPhotoUrl;
        }
        await user.save();

        if (newPhotoUrl && isManagedPhotoUrl(previousPhotoUrl)) {
            try {
                await fs.promises.unlink(
                    path.join(uploadDirectory, path.basename(previousPhotoUrl))
                );
            } catch (error) {
                if (error.code !== "ENOENT") {
                    console.error("Unable to remove the previous profile image:", error.message);
                }
            }
        }

        return res.json({ success: true, user: publicUser(user) });
    } catch (error) {
        if (newPhotoUrl) {
            await fs.promises.unlink(path.join(uploadDirectory, path.basename(newPhotoUrl)))
                .catch((cleanupError) => {
                    if (cleanupError.code !== "ENOENT") {
                        console.error("Unable to remove an unsaved profile image:", cleanupError.message);
                    }
                });
        }
        console.error("Update profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile.",
        });
    }
}

module.exports = {
    registerUser,
    loginUser,
    verifyLoginEmail,
    verifyEmail,
    resendEmailVerification,
    requestPasswordReset,
    resetPassword,
    getCurrentUser,
    addUserRole,
    updateCurrentUser,
};
