const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const LibraryBook = require("../models/libraryBook.model");
const LibraryCategory = require("../models/libraryCategory.model");
const LibraryLoan = require("../models/libraryLoan.model");
const User = require("../models/user.model");

function slugify(value) {
    return value.normalize("NFKD").toLowerCase().replace(/[^\w\s-]/g, "")
        .trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function publicBook(book) {
    const data = book.toObject ? book.toObject() : book;
    return {
        id: String(data._id),
        title: data.title,
        author: data.author,
        isbn: data.isbn,
        description: data.description,
        coverUrl: data.coverUrl,
        category: data.category && typeof data.category === "object"
            ? { id: String(data.category._id), name: data.category.name, slug: data.category.slug }
            : data.category,
        totalCopies: data.totalCopies,
        availableCopies: data.availableCopies,
        active: data.active,
    };
}

function publicMember(user) {
    return {
        id: String(user._id),
        firstName: user.firstName,
        lastName: user.lastName,
        emailAddress: user.emailAddress,
        role: user.role,
        active: user.active !== false,
        createdAt: user.createdAt,
    };
}

function publicLoan(loan) {
    const data = loan.toObject ? loan.toObject() : loan;
    return {
        id: String(data._id),
        book: data.book && typeof data.book === "object" ? publicBook(data.book) : data.book,
        member: data.member && typeof data.member === "object" ? publicMember(data.member) : data.member,
        issuedBy: data.issuedBy && typeof data.issuedBy === "object"
            ? `${data.issuedBy.firstName} ${data.issuedBy.lastName}` : data.issuedBy,
        issuedAt: data.issuedAt,
        dueAt: data.dueAt,
        returnedAt: data.returnedAt,
        status: data.status,
    };
}

function validId(id) {
    return mongoose.isValidObjectId(id);
}

async function listBooks(req, res, next) {
    try {
        const filter = { active: true };
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const category = typeof req.query.category === "string" ? req.query.category : "";
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { title: { $regex: escaped, $options: "i" } },
                { author: { $regex: escaped, $options: "i" } },
                { isbn: { $regex: escaped, $options: "i" } },
            ];
        }
        if (category && category !== "all") {
            if (!validId(category)) return res.status(400).json({ success: false, message: "Choose a valid category." });
            filter.category = category;
        }
        const books = await LibraryBook.find(filter).populate("category", "name slug").sort({ title: 1 }).limit(200);
        return res.json({ success: true, books: books.map(publicBook) });
    } catch (error) {
        return next(error);
    }
}

async function listCategories(_req, res, next) {
    try {
        const categories = await LibraryCategory.find().sort({ name: 1 }).lean();
        return res.json({
            success: true,
            categories: categories.map((item) => ({
                id: String(item._id), name: item.name, slug: item.slug, description: item.description,
            })),
        });
    } catch (error) {
        return next(error);
    }
}

async function dashboard(_req, res, next) {
    try {
        const [bookCount, categoryCount, memberCount, activeLoans, overdueLoans, recentLoans] = await Promise.all([
            LibraryBook.countDocuments({ active: true }),
            LibraryCategory.countDocuments(),
            User.countDocuments({ role: "student", active: { $ne: false } }),
            LibraryLoan.countDocuments({ status: "issued" }),
            LibraryLoan.countDocuments({ status: "issued", dueAt: { $lt: new Date() } }),
            LibraryLoan.find().populate("book").populate("member", "firstName lastName emailAddress role active createdAt")
                .populate("issuedBy", "firstName lastName").sort({ createdAt: -1 }).limit(6),
        ]);
        return res.json({
            success: true,
            summary: { bookCount, categoryCount, memberCount, activeLoans, overdueLoans },
            recentLoans: recentLoans.map(publicLoan),
        });
    } catch (error) {
        return next(error);
    }
}

function validateBook(body) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200) return "Enter a book title (up to 200 characters).";
    if (typeof body.author !== "string" || !body.author.trim() || body.author.length > 120) return "Enter an author (up to 120 characters).";
    if (!validId(body.categoryId)) return "Choose a valid book category.";
    if (!Number.isInteger(Number(body.totalCopies)) || Number(body.totalCopies) < 0) return "Total copies must be a non-negative whole number.";
    if (body.isbn !== undefined && (typeof body.isbn !== "string" || body.isbn.length > 32)) return "ISBN must be 32 characters or fewer.";
    if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 3000)) return "Description must be 3,000 characters or fewer.";
    if (body.coverUrl !== undefined && (typeof body.coverUrl !== "string" || body.coverUrl.length > 1000)) return "Cover URL must be 1,000 characters or fewer.";
    return "";
}

async function listAdminBooks(_req, res, next) {
    try {
        const books = await LibraryBook.find().populate("category", "name slug").sort({ title: 1 }).limit(500);
        return res.json({ success: true, books: books.map(publicBook) });
    } catch (error) {
        return next(error);
    }
}

async function saveBook(req, res, next) {
    const validationError = validateBook(req.body || {});
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    if (req.params.bookId && !validId(req.params.bookId)) return res.status(400).json({ success: false, message: "Invalid book." });
    try {
        const category = await LibraryCategory.findById(req.body.categoryId);
        if (!category) return res.status(400).json({ success: false, message: "The selected category does not exist." });

        let book;
        let copiesInUse = 0;
        if (req.params.bookId) {
            book = await LibraryBook.findById(req.params.bookId);
            if (!book) return res.status(404).json({ success: false, message: "Book not found." });
            copiesInUse = book.totalCopies - book.availableCopies;
            if (Number(req.body.totalCopies) < copiesInUse) {
                return res.status(409).json({ success: false, message: `At least ${copiesInUse} copies are currently issued.` });
            }
        } else {
            book = new LibraryBook();
            book.availableCopies = Number(req.body.totalCopies);
        }
        book.title = req.body.title.trim();
        book.author = req.body.author.trim();
        book.isbn = (req.body.isbn || "").trim();
        book.description = (req.body.description || "").trim();
        book.coverUrl = (req.body.coverUrl || "").trim();
        book.category = category._id;
        book.totalCopies = Number(req.body.totalCopies);
        book.availableCopies = req.params.bookId
            ? Number(req.body.totalCopies) - copiesInUse
            : Number(req.body.totalCopies);
        await book.save();
        await book.populate("category", "name slug");
        return res.status(req.params.bookId ? 200 : 201).json({ success: true, book: publicBook(book) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "A book with this ISBN already exists." });
        return next(error);
    }
}

async function archiveBook(req, res, next) {
    if (!validId(req.params.bookId)) return res.status(400).json({ success: false, message: "Invalid book." });
    try {
        const outstanding = await LibraryLoan.exists({ book: req.params.bookId, status: "issued" });
        if (outstanding) return res.status(409).json({ success: false, message: "Return all issued copies before archiving this book." });
        const book = await LibraryBook.findByIdAndUpdate(req.params.bookId, { active: false }, { new: true });
        if (!book) return res.status(404).json({ success: false, message: "Book not found." });
        return res.json({ success: true, message: "Book archived." });
    } catch (error) {
        return next(error);
    }
}

async function createCategory(req, res, next) {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    if (!name || name.length > 80 || description.length > 300) {
        return res.status(400).json({ success: false, message: "Enter a category name (up to 80 characters) and description (up to 300 characters)." });
    }
    const slug = slugify(name);
    if (!slug) return res.status(400).json({ success: false, message: "Enter a category name containing letters or numbers." });
    try {
        const category = await LibraryCategory.create({ name, description, slug });
        return res.status(201).json({
            success: true,
            category: { id: String(category._id), name: category.name, slug: category.slug, description: category.description },
        });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "That category already exists." });
        return next(error);
    }
}

async function deleteCategory(req, res, next) {
    if (!validId(req.params.categoryId)) return res.status(400).json({ success: false, message: "Invalid category." });
    try {
        const hasBooks = await LibraryBook.exists({ category: req.params.categoryId });
        if (hasBooks) return res.status(409).json({ success: false, message: "Move or archive books in this category before deleting it." });
        const category = await LibraryCategory.findByIdAndDelete(req.params.categoryId);
        if (!category) return res.status(404).json({ success: false, message: "Category not found." });
        return res.json({ success: true, message: "Category deleted." });
    } catch (error) {
        return next(error);
    }
}

async function listMembers(_req, res, next) {
    try {
        const members = await User.find({ role: "student" }).select("firstName lastName emailAddress role active createdAt")
            .sort({ createdAt: -1 }).limit(500);
        return res.json({ success: true, members: members.map(publicMember) });
    } catch (error) {
        return next(error);
    }
}

async function createMember(req, res, next) {
    const { firstName, lastName, emailAddress, password } = req.body || {};
    if (![firstName, lastName, emailAddress, password].every((value) => typeof value === "string" && value.trim())) {
        return res.status(400).json({ success: false, message: "Name, email, and password are required." });
    }
    if (firstName.trim().length > 60 || lastName.trim().length > 60 || emailAddress.trim().length > 254 || password.length < 8) {
        return res.status(400).json({ success: false, message: "Use names up to 60 characters, a valid email, and a password of at least 8 characters." });
    }
    try {
        const member = await User.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            emailAddress: emailAddress.trim().toLowerCase(),
            password: await bcrypt.hash(password, 12),
            role: "student",
            roles: ["student"],
        });
        return res.status(201).json({ success: true, member: publicMember(member) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
        return next(error);
    }
}

async function setMemberStatus(req, res, next) {
    if (!validId(req.params.memberId)) return res.status(400).json({ success: false, message: "Invalid member." });
    if (typeof req.body?.active !== "boolean") return res.status(400).json({ success: false, message: "Choose an active status." });
    try {
        const member = await User.findOneAndUpdate(
            { _id: req.params.memberId, role: "student" },
            { active: req.body.active },
            { new: true, runValidators: true }
        ).select("firstName lastName emailAddress role active createdAt");
        if (!member) return res.status(404).json({ success: false, message: "Member not found." });
        return res.json({ success: true, member: publicMember(member) });
    } catch (error) {
        return next(error);
    }
}

async function listLoans(req, res, next) {
    try {
        const filter = {};
        if (req.query.status === "issued" || req.query.status === "returned") filter.status = req.query.status;
        const loans = await LibraryLoan.find(filter).populate("book").populate("member", "firstName lastName emailAddress role active createdAt")
            .populate("issuedBy", "firstName lastName").sort({ createdAt: -1 }).limit(500);
        return res.json({ success: true, loans: loans.map(publicLoan) });
    } catch (error) {
        return next(error);
    }
}

async function myLoans(req, res, next) {
    try {
        const loans = await LibraryLoan.find({ member: req.user._id }).populate("book").populate("member", "firstName lastName emailAddress role active createdAt")
            .populate("issuedBy", "firstName lastName").sort({ createdAt: -1 }).limit(200);
        return res.json({ success: true, loans: loans.map(publicLoan) });
    } catch (error) {
        return next(error);
    }
}

async function issueBook(req, res, next) {
    const { bookId, memberId } = req.body || {};
    if (!validId(bookId) || !validId(memberId)) return res.status(400).json({ success: false, message: "Choose a valid book and member." });
    try {
        const dueDays = Number(req.body.dueDays || 14);
        if (!Number.isInteger(dueDays) || dueDays < 1 || dueDays > 60) {
            return res.status(400).json({ success: false, message: "Due date must be 1 to 60 days from issue." });
        }
        const member = await User.findOne({ _id: memberId, role: "student", active: { $ne: false } });
        if (!member) return res.status(404).json({ success: false, message: "Active member not found." });
        const activeLoan = await LibraryLoan.exists({ member: memberId, book: bookId, status: "issued" });
        if (activeLoan) return res.status(409).json({ success: false, message: "This member already has this book issued." });
        const book = await LibraryBook.findOneAndUpdate(
            { _id: bookId, active: true, availableCopies: { $gt: 0 } },
            { $inc: { availableCopies: -1 } },
            { new: true }
        );
        if (!book) return res.status(409).json({ success: false, message: "This book is unavailable." });
        try {
            const loan = await LibraryLoan.create({
                book: book._id,
                member: member._id,
                issuedBy: req.user._id,
                dueAt: new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000),
            });
            await loan.populate([
                { path: "book" },
                { path: "member", select: "firstName lastName emailAddress role active createdAt" },
                { path: "issuedBy", select: "firstName lastName" },
            ]);
            return res.status(201).json({ success: true, loan: publicLoan(loan) });
        } catch (error) {
            await LibraryBook.updateOne({ _id: book._id }, { $inc: { availableCopies: 1 } });
            if (error.code === 11000) {
                return res.status(409).json({ success: false, message: "This member already has this book issued." });
            }
            throw error;
        }
    } catch (error) {
        return next(error);
    }
}

async function returnBook(req, res, next) {
    if (!validId(req.params.loanId)) return res.status(400).json({ success: false, message: "Invalid loan." });
    try {
        const loan = await LibraryLoan.findOneAndUpdate(
            { _id: req.params.loanId, status: "issued" },
            { status: "returned", returnedAt: new Date() },
            { new: true }
        );
        if (!loan) return res.status(404).json({ success: false, message: "Active loan not found; it may already be returned." });
        let book;
        try {
            book = await LibraryBook.findByIdAndUpdate(loan.book, { $inc: { availableCopies: 1 } });
        } catch (error) {
            await LibraryLoan.updateOne({ _id: loan._id }, { status: "issued", returnedAt: null });
            throw error;
        }
        if (!book) {
            await LibraryLoan.updateOne({ _id: loan._id }, { status: "issued", returnedAt: null });
            return res.status(409).json({ success: false, message: "The book record is missing; the return was not recorded." });
        }
        await loan.populate([
            { path: "book" },
            { path: "member", select: "firstName lastName emailAddress role active createdAt" },
            { path: "issuedBy", select: "firstName lastName" },
        ]);
        return res.json({ success: true, loan: publicLoan(loan) });
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    archiveBook,
    createCategory,
    createMember,
    dashboard,
    deleteCategory,
    issueBook,
    listAdminBooks,
    listCategories,
    listLoans,
    listMembers,
    listBooks,
    myLoans,
    returnBook,
    saveBook,
    setMemberStatus,
};
