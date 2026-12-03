const express = require("express");
const {
    createInstructorCourse,
    getInstructorDashboard,
    listEnrolledStudents,
    listInstructorCourses,
    setCoursePublication,
    updateInstructorCourse,
} = require("../controllers/instructor.controller");
const { authenticate, requireInstructor } = require("../middleware/authenticate");
const courseMediaUpload = require("../middleware/courseMediaUpload");
const { getInstructorReviews } = require("../controllers/review.controller");
const { createCourseCategory, listCourseCategories } = require("../controllers/courseCategory.controller");
const {
    deleteInstructorConversationMessage,
    editInstructorConversationMessage,
    getInstructorConversationMessages,
    listInstructorConversations,
    sendInstructorConversationAttachment,
    sendInstructorConversationMessage,
} = require("../controllers/message.controller");
const messageMediaUpload = require("../middleware/messageMediaUpload");
const {
    createInstructorAssessment,
    generateInstructorQuiz,
    gradeAssignmentSubmission,
    listInstructorAssessments,
    listInstructorSubmissions,
} = require("../controllers/assessment.controller");

const router = express.Router();

router.use(authenticate, requireInstructor);
router.get("/dashboard", getInstructorDashboard);
router.get("/reviews", getInstructorReviews);
router.get("/messages/conversations", listInstructorConversations);
router.get("/messages/conversations/:conversationId/messages", getInstructorConversationMessages);
router.post("/messages/conversations/:conversationId/messages", sendInstructorConversationMessage);
router.patch(
    "/messages/conversations/:conversationId/messages/:messageId",
    messageMediaUpload,
    editInstructorConversationMessage
);
router.delete(
    "/messages/conversations/:conversationId/messages/:messageId",
    deleteInstructorConversationMessage
);
router.post(
    "/messages/conversations/:conversationId/attachments",
    messageMediaUpload,
    sendInstructorConversationAttachment
);
router.get("/categories", listCourseCategories);
router.post("/categories", createCourseCategory);
router.get("/courses", listInstructorCourses);
router.post("/courses/:courseId/assessments/generate", generateInstructorQuiz);
router.get("/courses/:courseId/assessments", listInstructorAssessments);
router.post("/courses/:courseId/assessments", createInstructorAssessment);
router.get("/assessments/:assessmentId/submissions", listInstructorSubmissions);
router.patch(
    "/assessments/:assessmentId/submissions/:submissionId/grade",
    gradeAssignmentSubmission
);
router.post("/courses", courseMediaUpload, createInstructorCourse);
router.patch("/courses/:courseId", courseMediaUpload, updateInstructorCourse);
router.patch("/courses/:courseId/publication", setCoursePublication);
router.get("/students", listEnrolledStudents);

module.exports = router;
