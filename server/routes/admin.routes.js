const express = require("express");
const { authenticate, requireAdmin } = require("../middleware/authenticate");
const { deleteAdminInstructor, listAdminInstructors } = require("../controllers/instructorAdmin.controller");

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get("/instructors", listAdminInstructors);
router.delete("/instructors/:instructorId", deleteAdminInstructor);

module.exports = router;
