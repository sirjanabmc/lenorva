const assert = require("node:assert/strict");
const test = require("node:test");
const Assessment = require("../models/assessment.model");
const AssessmentController = require("../controllers/assessment.controller");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const AssessmentModel = require("../models/assessment.model");
const AssessmentSubmissionModel = require("../models/assessmentSubmission.model");

const courseId = "507f1f77bcf86cd799439011";
const instructorId = "507f1f77bcf86cd799439012";
const studentId = "507f1f77bcf86cd799439013";
const assessmentId = "507f1f77bcf86cd799439014";
const questionId = "507f1f77bcf86cd799439015";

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

function quizAssessment() {
    return {
        _id: assessmentId,
        course: courseId,
        type: "quiz",
        title: "HTML basics",
        instructions: "Choose the best answer.",
        maxPoints: 10,
        published: true,
        dueAt: null,
        questions: [{
            _id: questionId,
            prompt: "What does HTML describe?",
            options: ["Page structure", "Page styling"],
            correctOptionIndex: 0,
        }],
    };
}

test("quiz and assignment schemas enforce their different question requirements", async () => {
    const quiz = new Assessment({
        course: courseId,
        instructor: instructorId,
        type: "quiz",
        title: "HTML basics",
        instructions: "Choose the best answer.",
        questions: [{
            prompt: "What does HTML describe?",
            options: ["Page structure", "Page styling"],
            correctOptionIndex: 0,
        }],
    });
    await assert.doesNotReject(quiz.validate());

    quiz.questions[0].correctOptionIndex = 2;
    await assert.rejects(quiz.validate());

    const assignment = new Assessment({
        course: courseId,
        instructor: instructorId,
        type: "assignment",
        title: "Write a reflection",
        instructions: "Describe what you learned.",
        questions: [{
            prompt: "Question",
            options: ["A", "B"],
            correctOptionIndex: 0,
        }],
    });
    await assert.rejects(assignment.validate());
});

test("assessment input rejects incomplete quiz questions and invalid scores", () => {
    const invalidQuiz = AssessmentController.normalizeAssessmentInput({
        type: "quiz",
        title: "Quiz",
        instructions: "Answer all questions.",
        maxPoints: 10,
        questions: [{
            prompt: "Question",
            options: ["Only one option"],
            correctOptionIndex: 0,
        }],
    });
    assert.match(invalidQuiz.error, /2 to 6 non-empty options/);

    const invalidScore = AssessmentController.normalizeAssessmentInput({
        type: "assignment",
        title: "Reflection",
        instructions: "Write a reflection.",
        maxPoints: 0,
    });
    assert.match(invalidScore.error, /between 1 and 1,000/);
});

test("student assessment data never exposes quiz answer keys", async () => {
    const originals = {
        findById: Course.findById,
        exists: Enrollment.exists,
        findAssessments: AssessmentModel.find,
        findSubmissions: AssessmentSubmissionModel.find,
    };
    Course.findById = () => ({ select: async () => ({ _id: courseId }) });
    Enrollment.exists = async () => ({ _id: "enrolled" });
    AssessmentModel.find = () => ({
        sort() { return this; },
        lean: async () => [quizAssessment()],
    });
    AssessmentSubmissionModel.find = () => ({ lean: async () => [] });

    try {
        const response = responseRecorder();
        await AssessmentController.listStudentAssessments({
            params: { courseId },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.assessments[0].questions[0].prompt, "What does HTML describe?");
        assert.equal("correctOptionIndex" in response.body.assessments[0].questions[0], false);
    } finally {
        Course.findById = originals.findById;
        Enrollment.exists = originals.exists;
        AssessmentModel.find = originals.findAssessments;
        AssessmentSubmissionModel.find = originals.findSubmissions;
    }
});

test("students who are not enrolled cannot list course assessments", async () => {
    const originals = {
        findById: Course.findById,
        exists: Enrollment.exists,
        findAssessments: AssessmentModel.find,
    };
    Course.findById = () => ({ select: async () => ({ _id: courseId }) });
    Enrollment.exists = async () => null;
    AssessmentModel.find = () => {
        assert.fail("Assessments must not be queried for a non-enrolled student.");
    };

    try {
        const response = responseRecorder();
        await AssessmentController.listStudentAssessments({
            params: { courseId },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 403);
    } finally {
        Course.findById = originals.findById;
        Enrollment.exists = originals.exists;
        AssessmentModel.find = originals.findAssessments;
    }
});

test("quiz submissions are auto-scored on the server and omit the answer key", async () => {
    const originals = {
        findOne: AssessmentModel.findOne,
        enrollmentExists: Enrollment.exists,
        submissionExists: AssessmentSubmissionModel.exists,
        submissionCreate: AssessmentSubmissionModel.create,
    };
    AssessmentModel.findOne = async () => quizAssessment();
    Enrollment.exists = async () => ({ _id: "enrolled" });
    AssessmentSubmissionModel.exists = async () => null;
    AssessmentSubmissionModel.create = async (submission) => ({
        _id: "507f1f77bcf86cd799439016",
        status: submission.status,
        submittedAt: new Date("2026-01-01T00:00:00.000Z"),
        answers: submission.answers,
        scorePoints: submission.scorePoints,
        feedback: "",
        gradedAt: submission.gradedAt,
    });

    try {
        const response = responseRecorder();
        await AssessmentController.submitStudentAssessment({
            params: { assessmentId },
            body: { answers: [{ questionId, selectedOptionIndex: 0 }] },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(response.body.submission.scorePoints, 10);
        assert.equal(response.body.submission.status, "graded");
        assert.equal(response.body.submission.answers[0].pointsEarned, 10);
        assert.equal(response.body.submission.answers[0].pointsPossible, 10);
        assert.equal(response.body.submission.answers[0].isCorrect, true);
        assert.equal("correctOptionIndex" in response.body.submission.answers[0], false);
    } finally {
        AssessmentModel.findOne = originals.findOne;
        Enrollment.exists = originals.enrollmentExists;
        AssessmentSubmissionModel.exists = originals.submissionExists;
        AssessmentSubmissionModel.create = originals.submissionCreate;
    }
});

test("AI quiz generation returns the requested difficulty and questions based on owned course lessons", async () => {
    const originals = {
        findOne: Course.findOne,
        fetch: globalThis.fetch,
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_MODEL: process.env.GEMINI_MODEL,
    };
    const generatedQuestions = Array.from({ length: 10 }, (_, index) => ({
        prompt: `Question ${index + 1}`,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correctOptionIndex: index % 4,
        explanation: "This follows from the lesson.",
    }));
    let capturedPrompt = "";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    delete process.env.GEMINI_MODEL;
    Course.findOne = () => ({
        select: async () => ({
            title: "HTML Basics",
            description: "Learn HTML structure.",
            category: "Web Development",
            level: "Beginner",
            lessons: [{
                title: "Semantic HTML",
                description: "Use semantic tags.",
                content: "Semantic tags describe the meaning of page content.",
            }],
        }),
    });
    globalThis.fetch = async (_url, options) => {
        capturedPrompt = JSON.parse(options.body).contents[0].parts[0].text;
        return {
            ok: true,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: JSON.stringify({ questions: generatedQuestions }) }] } }],
            }),
        };
    };

    try {
        const response = responseRecorder();
        await AssessmentController.generateInstructorQuiz({
            params: { courseId },
            body: { questionCount: 10, difficulty: "hard" },
            user: { _id: instructorId },
        }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.questions.length, 10);
        assert.ok(response.body.questions.every((question) => question.difficulty === "hard"));
        assert.match(capturedPrompt, /Semantic tags describe the meaning of page content/);
        assert.match(capturedPrompt, /exactly 10 distinct questions, all at hard difficulty/);
    } finally {
        Course.findOne = originals.findOne;
        globalThis.fetch = originals.fetch;
        if (originals.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = originals.GEMINI_API_KEY;
        if (originals.GEMINI_MODEL === undefined) delete process.env.GEMINI_MODEL;
        else process.env.GEMINI_MODEL = originals.GEMINI_MODEL;
    }
});

test("AI quiz generation rejects question counts outside the selected 10-to-50 range", async () => {
    const response = responseRecorder();
    await AssessmentController.generateInstructorQuiz({
        params: { courseId },
        body: { questionCount: 9, difficulty: "easy" },
        user: { _id: instructorId },
    }, response);
    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /between 10 and 50/);
});

test("assignment submissions require a non-empty bounded response", async () => {
    const originals = {
        findOne: AssessmentModel.findOne,
        enrollmentExists: Enrollment.exists,
        submissionExists: AssessmentSubmissionModel.exists,
    };
    AssessmentModel.findOne = async () => ({
        ...quizAssessment(),
        type: "assignment",
        questions: [],
    });
    Enrollment.exists = async () => ({ _id: "enrolled" });
    AssessmentSubmissionModel.exists = async () => null;

    try {
        const response = responseRecorder();
        await AssessmentController.submitStudentAssessment({
            params: { assessmentId },
            body: { answerText: "   " },
            user: { _id: studentId },
        }, response);
        assert.equal(response.statusCode, 400);
        assert.match(response.body.message, /Write an assignment response/);
    } finally {
        AssessmentModel.findOne = originals.findOne;
        Enrollment.exists = originals.enrollmentExists;
        AssessmentSubmissionModel.exists = originals.submissionExists;
    }
});

test("instructor grading is limited to assignments owned by that instructor", async () => {
    const originals = {
        assessmentFindById: AssessmentModel.findById,
        courseFindOne: Course.findOne,
        submissionFindOne: AssessmentSubmissionModel.findOne,
    };
    AssessmentModel.findById = () => ({
        select: async () => ({
            _id: assessmentId,
            course: courseId,
            type: "assignment",
            maxPoints: 50,
        }),
    });
    Course.findOne = () => ({ select: async () => null });
    AssessmentSubmissionModel.findOne = () => {
        assert.fail("A submission must not be loaded unless the instructor owns its course.");
    };

    try {
        const response = responseRecorder();
        await AssessmentController.gradeAssignmentSubmission({
            params: { assessmentId, submissionId: "507f1f77bcf86cd799439016" },
            body: { scorePoints: 45, feedback: "Good work." },
            user: { _id: instructorId },
        }, response);
        assert.equal(response.statusCode, 404);
    } finally {
        AssessmentModel.findById = originals.assessmentFindById;
        Course.findOne = originals.courseFindOne;
        AssessmentSubmissionModel.findOne = originals.submissionFindOne;
    }
});
