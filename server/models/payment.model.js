const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        reference: { type: String, required: true, unique: true, index: true },
        provider: {
            type: String,
            required: true,
            enum: ["esewa", "khalti", "stripe"],
        },
        status: {
            type: String,
            required: true,
            enum: ["pending", "paid", "failed", "expired"],
            default: "pending",
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },
        instructor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        amountNpr: { type: Number, required: true, min: 1 },
        currency: { type: String, required: true, enum: ["NPR"], default: "NPR" },
        providerCurrency: { type: String, enum: ["NPR", "USD"], default: "NPR" },
        providerAmountMinor: { type: Number, min: 1 },
        simulated: { type: Boolean, default: false },
        gatewayTransactionId: { type: String, default: "" },
        checkoutUrl: { type: String, default: "" },
        paidAt: { type: Date, default: null },
        failureMessage: { type: String, default: "" },
    },
    { timestamps: true }
);

paymentSchema.index(
    { provider: 1, gatewayTransactionId: 1 },
    { unique: true, partialFilterExpression: { gatewayTransactionId: { $type: "string", $gt: "" } } }
);
paymentSchema.index({ instructor: 1, status: 1, paidAt: 1 });
paymentSchema.index({ student: 1, course: 1, status: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
