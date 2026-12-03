const express = require("express");
const {
    completeLesson,
    enrollInCourse,
    getStudentDashboard,
    listCertificates,
} = require("../controllers/course.controller");
const {
    getPaymentMethods,
    initiateEsewaCheckout,
    initiateKhaltiCheckout,
    initiateStripeCheckout,
    completeSandboxSimulation,
    verifyEsewaCheckout,
    verifyKhaltiCheckout,
    verifyStripeCheckout,
} = require("../controllers/payment.controller");
const { authenticate, requireStudent, requireStudentWorkspace } = require("../middleware/authenticate");
const { getStudentReviews, submitCourseReview } = require("../controllers/review.controller");
const {
    createStudentConversation,
    deleteStudentConversationMessage,
    editStudentConversationMessage,
    getStudentConversationMessages,
    listStudentMessageInstructors,
    listStudentConversations,
    sendStudentConversationAttachment,
    sendStudentConversationMessage,
} = require("../controllers/message.controller");
const messageMediaUpload = require("../middleware/messageMediaUpload");
const {
    listStudentAssessments,
    submitStudentAssessment,
} = require("../controllers/assessment.controller");

const router = express.Router();

router.use(authenticate);
router.get("/dashboard", requireStudentWorkspace, getStudentDashboard);
router.get("/certificates", requireStudentWorkspace, listCertificates);
router.get("/reviews", requireStudentWorkspace, getStudentReviews);
router.get("/payments/methods", requireStudentWorkspace, getPaymentMethods);
router.use(requireStudent);
router.get("/messages/instructors", listStudentMessageInstructors);
router.get("/messages/conversations", listStudentConversations);
router.post("/messages/conversations", createStudentConversation);
router.get("/messages/conversations/:conversationId/messages", getStudentConversationMessages);
router.post("/messages/conversations/:conversationId/messages", sendStudentConversationMessage);
router.patch(
    "/messages/conversations/:conversationId/messages/:messageId",
    messageMediaUpload,
    editStudentConversationMessage
);
router.delete(
    "/messages/conversations/:conversationId/messages/:messageId",
    deleteStudentConversationMessage
);
router.post(
    "/messages/conversations/:conversationId/attachments",
    messageMediaUpload,
    sendStudentConversationAttachment
);
router.post("/courses/:courseId/reviews", submitCourseReview);
router.get("/courses/:courseId/assessments", listStudentAssessments);
router.post("/assessments/:assessmentId/submissions", submitStudentAssessment);
router.post("/enrollments", enrollInCourse);
router.post("/payments/sandbox/complete", completeSandboxSimulation);
router.post("/payments/esewa/checkout", initiateEsewaCheckout);
router.post("/payments/esewa/verify", verifyEsewaCheckout);
router.post("/payments/khalti/checkout", initiateKhaltiCheckout);
router.post("/payments/khalti/verify", verifyKhaltiCheckout);
router.post("/payments/stripe/checkout", initiateStripeCheckout);
router.post("/payments/stripe/verify", verifyStripeCheckout);
router.post("/enrollments/:enrollmentId/lessons/:lessonId/complete", completeLesson);

module.exports = router;
