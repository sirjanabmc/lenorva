const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 160 },
        description: { type: String, required: true, trim: true, maxlength: 4000 },
        category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
        brand: { type: String, trim: true, maxlength: 100, default: "" },
        origin: { type: String, trim: true, maxlength: 100, default: "South Korea" },
        priceNpr: { type: Number, required: true, min: 0 },
        compareAtPriceNpr: { type: Number, min: 0, default: null },
        imageUrl: { type: String, trim: true, default: "" },
        stock: { type: Number, required: true, min: 0, default: 0 },
        active: { type: Boolean, default: true },
        featured: { type: Boolean, default: false },
    },
    { timestamps: true }
);

productSchema.index({ name: "text", description: "text", brand: "text" });
productSchema.index({ category: 1, active: 1 });

module.exports = mongoose.model("Product", productSchema);
