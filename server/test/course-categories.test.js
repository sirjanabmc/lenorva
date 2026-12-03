const assert = require("node:assert/strict");
const test = require("node:test");
const Course = require("../models/course.model");
const CourseCategory = require("../models/courseCategory.model");
const {
    createCourseCategory,
    listCourseCategories,
} = require("../controllers/courseCategory.controller");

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

test("course category schema requires a bounded name and normalized key", async () => {
    const category = new CourseCategory({ name: "Programming", key: "programming" });
    await assert.doesNotReject(category.validate());

    category.name = "x".repeat(61);
    await assert.rejects(category.validate(), /longer than the maximum allowed length/);
});

test("course categories list registered names and existing course categories without duplicates", async () => {
    const originalFind = CourseCategory.find;
    const originalDistinct = Course.distinct;
    CourseCategory.find = () => ({
        sort: () => ({
            lean: async () => [{ _id: "category-1", name: "Programming" }],
        }),
    });
    Course.distinct = async () => ["Programming", "Design", " "];

    try {
        const response = responseRecorder();
        await listCourseCategories({}, response);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(response.body.categories.map((category) => category.name), ["Design", "Programming"]);
    } finally {
        CourseCategory.find = originalFind;
        Course.distinct = originalDistinct;
    }
});

test("course category creation validates names and reports duplicates", async () => {
    const originalFindOne = CourseCategory.findOne;
    const originalCreate = CourseCategory.create;
    let createCalls = 0;
    CourseCategory.findOne = () => ({ lean: async () => ({ _id: "existing", name: "Programming" }) });
    CourseCategory.create = async () => {
        createCalls += 1;
        return { _id: "new", name: "Programming" };
    };

    try {
        const invalidResponse = responseRecorder();
        await createCourseCategory({ body: { name: " " } }, invalidResponse);
        assert.equal(invalidResponse.statusCode, 400);

        const duplicateResponse = responseRecorder();
        await createCourseCategory({ body: { name: " programming " } }, duplicateResponse);
        assert.equal(duplicateResponse.statusCode, 409);
        assert.equal(createCalls, 0);
    } finally {
        CourseCategory.findOne = originalFindOne;
        CourseCategory.create = originalCreate;
    }
});

test("course category creation stores normalized keys and returns the new category", async () => {
    const originalFindOne = CourseCategory.findOne;
    const originalCreate = CourseCategory.create;
    let storedCategory;
    CourseCategory.findOne = () => ({ lean: async () => null });
    CourseCategory.create = async (input) => {
        storedCategory = input;
        return { _id: "category-1", name: input.name };
    };

    try {
        const response = responseRecorder();
        await createCourseCategory({ body: { name: "  Web Development  " } }, response);
        assert.equal(response.statusCode, 201);
        assert.deepEqual(storedCategory, { name: "Web Development", key: "web development" });
        assert.deepEqual(response.body.category, { id: "category-1", name: "Web Development" });
    } finally {
        CourseCategory.findOne = originalFindOne;
        CourseCategory.create = originalCreate;
    }
});
