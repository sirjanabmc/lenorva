const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const Category = require("../models/category.model");
const Product = require("../models/product.model");

const demoCategories = [
    { name: "Korean Skincare", slug: "korean-skincare", description: "Everyday Korean skincare favorites." },
    { name: "Beauty & Makeup", slug: "beauty-makeup", description: "Beauty picks and makeup essentials." },
    { name: "Korean Snacks", slug: "korean-snacks", description: "Tasty imported snacks and drinks." },
    { name: "Lifestyle", slug: "lifestyle", description: "Useful little finds for everyday life." },
];

const demoProducts = [
    {
        name: "Daily Hydration Essence",
        description: "A lightweight hydrating essence for a comfortable, dewy skincare routine.",
        category: "korean-skincare",
        brand: "Seoul Select",
        priceNpr: 1450,
        compareAtPriceNpr: 1650,
        imageUrl: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85",
        stock: 18,
        featured: true,
    },
    {
        name: "Gentle Daily Cleanser",
        description: "A gentle daily face cleanser selected for a simple morning and evening routine.",
        category: "korean-skincare",
        brand: "Seoul Select",
        priceNpr: 990,
        imageUrl: "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85",
        stock: 24,
        featured: true,
    },
    {
        name: "Soft Glow Lip Tint",
        description: "A buildable lip tint with a soft finish for everyday wear.",
        category: "beauty-makeup",
        brand: "Color Studio",
        priceNpr: 850,
        imageUrl: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85",
        stock: 16,
        featured: true,
    },
    {
        name: "Sheet Mask Set",
        description: "A set of five hydrating sheet masks for a relaxing at-home routine.",
        category: "korean-skincare",
        brand: "Seoul Select",
        priceNpr: 650,
        imageUrl: "https://images.unsplash.com/photo-1596755389378-c31d21fd1273?auto=format&fit=crop&w=900&q=85",
        stock: 32,
        featured: false,
    },
    {
        name: "Korean Crispy Snack Box",
        description: "A mixed box of crunchy imported snacks. Contains assorted flavors.",
        category: "korean-snacks",
        brand: "Seoul Pantry",
        priceNpr: 750,
        imageUrl: "https://images.unsplash.com/photo-1621939514649-280e2aa2f0f3?auto=format&fit=crop&w=900&q=85",
        stock: 12,
        featured: true,
    },
    {
        name: "Reusable Travel Pouch",
        description: "A compact zip pouch for organizing skincare and small travel essentials.",
        category: "lifestyle",
        brand: "Everyday Edit",
        priceNpr: 590,
        imageUrl: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85",
        stock: 20,
        featured: false,
    },
];

async function seedDemoShop() {
    if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured in server/.env");
    await mongoose.connect(process.env.MONGODB_URI);
    const categoryIds = new Map();
    for (const category of demoCategories) {
        const saved = await Category.findOneAndUpdate(
            { slug: category.slug },
            { $setOnInsert: category },
            { upsert: true, new: true, runValidators: true }
        );
        categoryIds.set(category.slug, saved._id);
    }

    for (const product of demoProducts) {
        const { category, ...productData } = product;
        await Product.updateOne(
            { name: product.name },
            { $setOnInsert: { ...productData, category: categoryIds.get(category), origin: "South Korea" } },
            { upsert: true, runValidators: true }
        );
    }
    console.log(`Seeded ${demoCategories.length} categories and ${demoProducts.length} demo products.`);
}

seedDemoShop()
    .catch((error) => {
        console.error("Shop seed failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
