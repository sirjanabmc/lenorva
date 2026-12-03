const Course = require("../models/course.model");
const CourseCategory = require("../models/courseCategory.model");

async function listCourseCategories(req, res) {
    try {
        const [categories, existingCourseCategories] = await Promise.all([
            CourseCategory.find().sort({ name: 1 }).lean(),
            Course.distinct("category", req.user ? {} : { published: { $ne: false } }),
        ]);
        const names = new Map();
        for (const category of categories) {
            names.set(category.name.trim().toLocaleLowerCase(), {
                id: String(category._id),
                name: category.name,
            });
        }
        for (const name of existingCourseCategories) {
            if (typeof name !== "string" || !name.trim()) continue;
            const key = name.trim().toLocaleLowerCase();
            if (!names.has(key)) names.set(key, { id: key, name: name.trim() });
        }
        return res.json({
            success: true,
            categories: [...names.values()].sort((first, second) => first.name.localeCompare(second.name)),
        });
    } catch (error) {
        console.error("List course categories error:", error);
        return res.status(500).json({ success: false, message: "Unable to load course categories." });
    }
}

async function createCourseCategory(req, res) {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 60) {
        return res.status(400).json({
            success: false,
            message: "Category name is required and must be 60 characters or fewer.",
        });
    }

    const key = name.normalize("NFKC").toLocaleLowerCase();
    try {
        const existingCategory = await CourseCategory.findOne({ key }).lean();
        if (existingCategory) {
            return res.status(409).json({ success: false, message: "That course category already exists." });
        }

        const category = await CourseCategory.create({ name, key });
        return res.status(201).json({
            success: true,
            category: { id: String(category._id), name: category.name },
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: "That course category already exists." });
        }
        console.error("Create course category error:", error);
        return res.status(500).json({ success: false, message: "Unable to create the course category." });
    }
}

module.exports = { createCourseCategory, listCourseCategories };
