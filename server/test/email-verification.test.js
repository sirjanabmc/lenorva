const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const test = require("node:test");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { authenticate } = require("../middleware/authenticate");
const {
    loginUser,
    registerUser,
    verifyEmail,
    verifyLoginEmail,
} = require("../controllers/user.controller");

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

test("registration creates an unverified account, sends a one-time email link, and returns no login token", async () => {
    const originals = {
        findOne: User.findOne,
        create: User.create,
        fetch: global.fetch,
    };
    const originalEnvironment = {};
    for (const key of ["BREVO_API_KEY", "EMAIL_FROM", "EMAIL_FROM_NAME", "CLIENT_ORIGIN", "ADMIN_EMAIL"]) {
        originalEnvironment[key] = process.env[key];
    }
    let createdUser;
    let sentMail;
    process.env.BREVO_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "no-reply@learnova.example";
    process.env.EMAIL_FROM_NAME = "Learnova LMS";
    process.env.CLIENT_ORIGIN = "https://learnova.example";
    delete process.env.ADMIN_EMAIL;
    User.findOne = async () => null;
    User.create = async (input) => {
        createdUser = { ...input, _id: "507f1f77bcf86cd799439011", async save() { } };
        return createdUser;
    };
    global.fetch = async (_url, options) => {
        sentMail = JSON.parse(options.body);
        return {
            ok: true,
            status: 201,
            text: async () => JSON.stringify({ messageId: "test-message-id" }),
        };
    };

    try {
        const response = responseRecorder();
        await registerUser({
            body: {
                firstName: "Sita",
                lastName: "Sharma",
                emailAddress: " Sita@School.edu ",
                password: "Asecurepassword123",
            },
        }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(createdUser.emailVerified, false);
        assert.equal(response.body.emailAddress, "sita@school.edu");
        assert.equal("token" in response.body, false);
        assert.equal("user" in response.body, false);
        assert.equal(sentMail.to[0].email, "sita@school.edu");

        const verifyLinkMatch = sentMail.htmlContent.match(/href="(https:\/\/learnova\.example\/verify-email\?[^"]+)"/);
        const verifyLink = new URL(verifyLinkMatch[1].replace(/&amp;/g, "&"));
        const rawToken = verifyLink.searchParams.get("token");
        assert.match(rawToken, /^[a-f0-9]{64}$/);
        assert.equal(verifyLink.searchParams.get("email"), "sita@school.edu");
        assert.equal(
            createdUser.emailVerificationToken,
            createHash("sha256").update(rawToken).digest("hex")
        );
    } finally {
        User.findOne = originals.findOne;
        User.create = originals.create;
        global.fetch = originals.fetch;
        for (const [key, value] of Object.entries(originalEnvironment)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
});

test("unverified accounts cannot sign in or receive an access token", async () => {
    const originalFindOne = User.findOne;
    const user = {
        emailAddress: "student@example.com",
        emailVerified: false,
        active: true,
        password: await bcrypt.hash("Asecurepassword123", 4),
    };
    User.findOne = async () => user;

    try {
        const response = responseRecorder();
        await loginUser({
            body: { emailAddress: user.emailAddress, password: "Asecurepassword123" },
        }, response);
        assert.equal(response.statusCode, 403);
        assert.equal(response.body.code, "EMAIL_NOT_VERIFIED");
        assert.equal("token" in response.body, false);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("previously issued tokens cannot access protected routes before email verification", async () => {
    const originalFindById = User.findById;
    const originalJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
    User.findById = () => ({
        select: async () => ({
            _id: "507f1f77bcf86cd799439012",
            emailVerified: false,
        }),
    });

    try {
        const response = responseRecorder();
        const token = jwt.sign(
            { userId: "507f1f77bcf86cd799439012" },
            process.env.JWT_SECRET
        );
        await authenticate({
            get: () => `Bearer ${token}`,
        }, response, () => assert.fail("Unverified users must not reach protected routes."));
        assert.equal(response.statusCode, 403);
        assert.equal(response.body.code, "EMAIL_NOT_VERIFIED");
    } finally {
        User.findById = originalFindById;
        if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = originalJwtSecret;
    }
});

test("a valid unexpired verification link marks the account verified and consumes the token", async () => {
    const originalFindOne = User.findOne;
    const token = "b".repeat(64);
    const user = {
        emailVerified: false,
        emailVerificationToken: createHash("sha256").update(token).digest("hex"),
        emailVerificationExpires: new Date(Date.now() + 60_000),
        emailVerificationRequestedAt: new Date(),
        async save() { },
    };
    let capturedFilter;
    User.findOne = (filter) => {
        capturedFilter = filter;
        return { select: async () => user };
    };

    try {
        const response = responseRecorder();
        await verifyEmail({
            body: { emailAddress: " Student@School.edu ", token },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(capturedFilter.emailAddress, "student@school.edu");
        assert.equal(user.emailVerified, true);
        assert.equal(user.emailVerificationToken, undefined);
        assert.equal(user.emailVerificationExpires, undefined);
        assert.equal(user.emailVerificationRequestedAt, undefined);
    } finally {
        User.findOne = originalFindOne;
    }
});

test("each login after initial email verification requires a fresh email link", async () => {
    const originalFindOne = User.findOne;
    const originalFetch = global.fetch;
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalEnvironment = {};
    for (const key of ["BREVO_API_KEY", "EMAIL_FROM", "EMAIL_FROM_NAME", "CLIENT_ORIGIN"]) {
        originalEnvironment[key] = process.env[key];
    }
    const token = "c".repeat(64);
    const user = {
        _id: "507f1f77bcf86cd799439013",
        firstName: "Sita",
        lastName: "Sharma",
        emailAddress: "student@example.com",
        emailVerified: false,
        active: true,
        role: "student",
        password: await bcrypt.hash("Asecurepassword123", 4),
        emailVerificationToken: createHash("sha256").update(token).digest("hex"),
        emailVerificationExpires: new Date(Date.now() + 60_000),
        async save() { },
    };
    const sentMails = [];
    process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
    process.env.BREVO_API_KEY = "test-api-key";
    process.env.EMAIL_FROM = "no-reply@learnova.example";
    process.env.EMAIL_FROM_NAME = "Learnova LMS";
    process.env.CLIENT_ORIGIN = "https://learnova.example";
    User.findOne = (filter) => filter.emailVerificationToken
        ? { select: async () => user }
        : Promise.resolve(user);
    global.fetch = async (_url, options) => {
        sentMails.push(JSON.parse(options.body));
        return {
            ok: true,
            status: 201,
            text: async () => JSON.stringify({ messageId: "test-message-id" }),
        };
    };

    try {
        const verificationResponse = responseRecorder();
        await verifyEmail({
            body: { emailAddress: user.emailAddress, token },
        }, verificationResponse);
        assert.equal(verificationResponse.statusCode, 200);
        assert.equal(user.emailVerified, true);

        for (let attempt = 0; attempt < 2; attempt += 1) {
            const loginResponse = responseRecorder();
            await loginUser({
                body: { emailAddress: user.emailAddress, password: "Asecurepassword123" },
            }, loginResponse);
            assert.equal(loginResponse.statusCode, 202);
            assert.equal(loginResponse.body.requiresEmailVerification, true);
            assert.equal(loginResponse.body.emailAddress, user.emailAddress);
            assert.equal("token" in loginResponse.body, false);
        }
        assert.equal(user.emailVerified, true);
        assert.equal(sentMails.length, 2);
        const firstLinkMatch = sentMails[0].htmlContent.match(/href="(https:\/\/learnova\.example\/verify-email\?[^"]+)"/);
        const secondLinkMatch = sentMails[1].htmlContent.match(/href="(https:\/\/learnova\.example\/verify-email\?[^"]+)"/);
        const firstLink = new URL(firstLinkMatch[1].replace(/&amp;/g, "&"));
        const secondLink = new URL(secondLinkMatch[1].replace(/&amp;/g, "&"));
        assert.match(firstLink.searchParams.get("loginToken"), /^[a-f0-9]{64}$/);
        assert.match(secondLink.searchParams.get("loginToken"), /^[a-f0-9]{64}$/);
        assert.notEqual(firstLink.searchParams.get("loginToken"), secondLink.searchParams.get("loginToken"));
        assert.equal(firstLink.searchParams.get("email"), user.emailAddress);
        assert.equal(user.loginVerificationToken, createHash("sha256")
            .update(secondLink.searchParams.get("loginToken")).digest("hex"));
    } finally {
        User.findOne = originalFindOne;
        global.fetch = originalFetch;
        if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = originalJwtSecret;
        for (const [key, value] of Object.entries(originalEnvironment)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
});

test("a valid one-time login link consumes its token and issues a session", async () => {
    const originalFindOneAndUpdate = User.findOneAndUpdate;
    const originalJwtSecret = process.env.JWT_SECRET;
    const token = "d".repeat(64);
    const user = {
        _id: "507f1f77bcf86cd799439014",
        firstName: "Sita",
        lastName: "Sharma",
        emailAddress: "student@example.com",
        emailVerified: true,
        active: true,
        role: "student",
    };
    process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
    let capturedFilter;
    let capturedUpdate;
    User.findOneAndUpdate = async (filter, update) => {
        capturedFilter = filter;
        capturedUpdate = update;
        return user;
    };

    try {
        const response = responseRecorder();
        await verifyLoginEmail({
            body: { emailAddress: " Student@School.edu ", token },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(capturedFilter.emailAddress, "student@school.edu");
        assert.equal(capturedFilter.loginVerificationToken, createHash("sha256").update(token).digest("hex"));
        assert.equal(capturedFilter.emailVerified, true);
        assert.deepEqual(capturedUpdate.$unset, {
            loginVerificationToken: 1,
            loginVerificationExpires: 1,
        });
        assert.ok(response.body.token);
        assert.equal(response.body.user.emailVerified, true);
    } finally {
        User.findOneAndUpdate = originalFindOneAndUpdate;
        if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = originalJwtSecret;
    }
});
