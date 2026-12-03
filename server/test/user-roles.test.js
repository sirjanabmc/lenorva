const assert = require("node:assert/strict");
const test = require("node:test");
const User = require("../models/user.model");
const { addUserRole } = require("../controllers/user.controller");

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

test("students can enable the instructor role without losing their student role", async () => {
    const originalFindById = User.findById;
    const user = {
        _id: "507f1f77bcf86cd799439011",
        firstName: "Learn",
        lastName: "User",
        emailAddress: "learn@example.com",
        role: "student",
        roles: ["student"],
        photoUrl: "",
        async save() {},
    };
    User.findById = async () => user;

    try {
        const response = responseRecorder();
        await addUserRole({
            body: { role: "instructor" },
            user: { _id: user._id },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(user.roles, ["student", "instructor"]);
        assert.deepEqual(response.body.user.roles, ["student", "instructor"]);
    } finally {
        User.findById = originalFindById;
    }
});
