const express = require("express");
const {
    archiveBook,
    createCategory,
    createMember,
    dashboard,
    deleteCategory,
    issueBook,
    listAdminBooks,
    listBooks,
    listCategories,
    listLoans,
    listMembers,
    myLoans,
    returnBook,
    saveBook,
    setMemberStatus,
} = require("../controllers/library.controller");
const { authenticate, requireLibraryAdmin, requireStudent } = require("../middleware/authenticate");

const router = express.Router();

router.get("/books", listBooks);
router.get("/categories", listCategories);
router.use(authenticate);
router.get("/my-loans", requireStudent, myLoans);

router.use(requireLibraryAdmin);
router.get("/dashboard", dashboard);
router.get("/admin/books", listAdminBooks);
router.post("/books", saveBook);
router.patch("/books/:bookId", saveBook);
router.delete("/books/:bookId", archiveBook);
router.post("/categories", createCategory);
router.delete("/categories/:categoryId", deleteCategory);
router.get("/members", listMembers);
router.post("/members", createMember);
router.patch("/members/:memberId/status", setMemberStatus);
router.get("/loans", listLoans);
router.post("/loans", issueBook);
router.patch("/loans/:loanId/return", returnBook);

module.exports = router;
