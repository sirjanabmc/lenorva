const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const test = require("node:test");
const bcrypt = require("bcryptjs");
const User = require("../models/user.model");
const { requestPasswordReset, resetPassword } = require("../controllers/user.controller");

function responseRecorder() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test("password reset email sends a one-time Learnova link to the registered address", async () => {
    const originals = {
        findOne: User.findOne,
        fetch: global.fetch,
        BREVO_API_KEY: process.env.BREVO_API_KEY,
        EMAIL_FROM: process.env.EMAIL_FROM,
        EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
        CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
    };
    const user = {
        _id: "507f1f77bcf86cd799439011",
        firstName: "Sita",
        emailAddress: "sita@school.edu",
        resetPasswordRequestedAt: null,
        async save() { },
    };
    let capturedFilter;
    let capturedRequest;
    let sentMail;

    process.env.BREVO_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "no-reply@learnova.example";
    process.env.EMAIL_FROM_NAME = "Learnova LMS";
    process.env.CLIENT_ORIGIN = "https://learnova.example";
    User.findOne = (filter) => {
        capturedFilter = filter;
        return {
            select: async () => user,
        };
    };
    global.fetch = async (url, options) => {
        capturedRequest = { url, options };
        sentMail = JSON.parse(options.body);
        return {
            ok: true,
            status: 201,
            text: async () => JSON.stringify({ messageId: "test-message-id" }),
        };
    };

    try {
        const response = responseRecorder();
        await requestPasswordReset({ body: { emailAddress: " Sita@School.edu " } }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(capturedFilter, { emailAddress: "sita@school.edu" });
        assert.equal(capturedRequest.url, "https://api.brevo.com/v3/smtp/email");
        assert.equal(capturedRequest.options.headers["api-key"], "test-api-key");
        assert.deepEqual(sentMail.sender, {
            name: "Learnova LMS",
            email: "no-reply@learnova.example",
        });
        assert.equal(sentMail.to[0].email, "sita@school.edu");
        assert.match(sentMail.subject, /Learnova LMS/);
        assert.match(sentMail.htmlContent, /<h1[^>]*>Reset your password<\/h1>/);
        assert.match(sentMail.htmlContent, /href="https:\/\/learnova\.example\/reset-password\?token=[a-f0-9]{64}&amp;email=sita%40school\.edu"/);

        const link = sentMail.htmlContent.match(/href="(https:\/\/learnova\.example\/reset-password\?[^"]+)"/);
        assert.ok(link);
        const resetUrl = new URL(link[1].replace(/&amp;/g, "&"));
        const token = resetUrl.searchParams.get("token");
        assert.match(token, /^[a-f0-9]{64}$/);
        assert.equal(resetUrl.searchParams.get("email"), "sita@school.edu");
        assert.equal(
            user.resetPasswordToken,
            createHash("sha256").update(token).digest("hex")
        );
        assert.ok(user.resetPasswordExpires > new Date());
    } finally {
        User.findOne = originals.findOne;
        global.fetch = originals.fetch;
        for (const key of ["BREVO_API_KEY", "EMAIL_FROM", "EMAIL_FROM_NAME", "CLIENT_ORIGIN"]) {
            if (originals[key] === undefined) delete process.env[key];
            else process.env[key] = originals[key];
        }
    }
});

test("unknown email addresses receive the same generic response without sending mail", async () => {
    const originalFindOne = User.findOne;
    User.findOne = () => ({
        select: async () => null,
    });

    try {
        const response = responseRecorder();
        await requestPasswordReset({ body: { emailAddress: "unknown@gmail.com" } }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.match(response.body.message, /if an account exists/i);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("email API rejection leaves no usable reset token", async () => {
    const originals = {
        findOne: User.findOne,
        fetch: global.fetch,
        BREVO_API_KEY: process.env.BREVO_API_KEY,
        EMAIL_FROM: process.env.EMAIL_FROM,
        EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
        CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
    };
    const user = {
        firstName: "Sita",
        emailAddress: "student@gmail.com",
        async save() { },
    };

    process.env.BREVO_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "no-reply@learnova.example";
    process.env.CLIENT_ORIGIN = "https://learnova.example";
    User.findOne = () => ({
        select: async () => user,
    });
    global.fetch = async () => ({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Invalid API key" }),
    });

    try {
        const response = responseRecorder();
        await requestPasswordReset({ body: { emailAddress: user.emailAddress } }, response);
        assert.equal(response.statusCode, 503);
        assert.match(response.body.message, /couldn’t send a reset email/i);
        assert.equal(user.resetPasswordToken, undefined);
        assert.equal(user.resetPasswordExpires, undefined);
        assert.equal(user.resetPasswordRequestedAt, undefined);
    } finally {
        User.findOne = originals.findOne;
        global.fetch = originals.fetch;
        for (const key of ["BREVO_API_KEY", "EMAIL_FROM", "EMAIL_FROM_NAME", "CLIENT_ORIGIN"]) {
            if (originals[key] === undefined) delete process.env[key];
            else process.env[key] = originals[key];
        }
    }
});

test("password cannot be reset when the email verification token is invalid", async () => {
    const originalFindOne = User.findOne;
    User.findOne = () => ({
        select: async () => null,
    });

    try {
        const response = responseRecorder();
        await resetPassword({
            body: {
                emailAddress: "student@gmail.com",
                token: "a".repeat(64),
                password: "Asecurepassword123",
            },
        }, response);
        assert.equal(response.statusCode, 400);
        assert.match(response.body.message, /invalid or has expired/);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("a verified reset token changes the password and is invalidated", async () => {
    const originalFindOne = User.findOne;
    const token = "b".repeat(64);
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = {
        password: "old-hashed-password",
        emailVerified: false,
        resetPasswordToken: tokenHash,
        resetPasswordExpires: new Date(Date.now() + 60_000),
        resetPasswordRequestedAt: new Date(),
        async save() { },
    };
    let capturedFilter;
    User.findOne = (filter) => {
        capturedFilter = filter;
        return {
            select: async () => user,
        };
    };

    try {
        const response = responseRecorder();
        await resetPassword({
            body: {
                emailAddress: " Student@Gmail.com ",
                token,
                password: "NewSecurePassword123",
            },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(capturedFilter.emailAddress, "student@gmail.com");
        assert.equal(capturedFilter.resetPasswordToken, tokenHash);
        assert.equal(await bcrypt.compare("NewSecurePassword123", user.password), true);
        assert.equal(user.emailVerified, true);
        assert.equal(user.resetPasswordToken, undefined);
        assert.equal(user.resetPasswordExpires, undefined);
        assert.equal(user.resetPasswordRequestedAt, undefined);
    } finally {
        User.findOne = originalFindOne;
    }
});
