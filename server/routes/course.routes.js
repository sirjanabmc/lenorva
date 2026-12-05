const express = require("express");
const { getCourse, listCourseRecommendations, listCourses } = require("../controllers/course.controller");
const { listCourseCategories } = require("../controllers/courseCategory.controller");
const { optionalAuthenticate } = require("../middleware/authenticate");

const router = express.Router();

router.get("/categories", listCourseCategories);
router.get("/", listCourses);
router.get("/:courseId/recommendations", optionalAuthenticate, listCourseRecommendations);
router.get("/:courseId", optionalAuthenticate, getCourse);

module.exports = router;
