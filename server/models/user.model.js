const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true,
            trim: true,
        },
        lastName: {
            type: String,
            required: true,
            trim: true,
        },
        emailAddress: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
        },
        emailVerified: {
            type: Boolean,
            default: false,
        },
        emailVerificationToken: {
            type: String,
            select: false,
        },
        emailVerificationExpires: {
            type: Date,
            select: false,
        },
        emailVerificationRequestedAt: {
            type: Date,
            select: false,
        },
        loginVerificationToken: {
            type: String,
            select: false,
        },
        loginVerificationExpires: {
            type: Date,
            select: false,
        },
        resetPasswordToken: {
            type: String,
            select: false,
        },
        resetPasswordExpires: {
            type: Date,
            select: false,
        },
        resetPasswordRequestedAt: {
            type: Date,
            select: false,
        },
        role: {
            type: String,
            enum: ["student", "instructor", "admin"],
            default: "student",
        },
        roles: {
            type: [{
                type: String,
                enum: ["student", "instructor", "admin"],
            }],
            default: undefined,
        },
        photoUrl: {
            type: String,
            default: ""
        },
        active: {
            type: Boolean,
            default: true,
        },
        enrolledCourses: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Course",
            },
        ],

    },
    { timestamps: true }
);

const User = mongoose.model("User", userSchema);

module.exports = User;