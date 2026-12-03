require("dotenv").config();
const mongoose = require("mongoose");
const Course = require("../models/course.model");

const demoCourses = [
    {
        title: "Web Development Foundations",
        slug: "demo-web-development-foundations",
        description: "Learn how the web works and build your first responsive web page.",
        category: "Web Development",
        level: "Beginner",
        instructorName: "Learnova Demo Team",
        priceNpr: 0,
        lessons: [
            {
                title: "How the web works",
                description: "Understand browsers, servers, and web pages.",
                content: "A browser requests a page from a web server using HTTP. The server responds with resources such as HTML, CSS, images, and JavaScript. The browser combines those resources to display an interactive page.",
                order: 1,
            },
            {
                title: "HTML page structure",
                description: "Explore the building blocks of an accessible page.",
                content: "HTML gives content its meaning. Use landmarks such as header, nav, main, and footer, and use headings in a logical order. Pair form controls with labels so they are usable with assistive technology.",
                order: 2,
            },
            {
                title: "Responsive CSS basics",
                description: "Make a layout adapt to different screen sizes.",
                content: "Start with a single-column layout, use flexible widths such as percentages and max-width, and add media queries when the content needs more room. Test both narrow and wide viewports.",
                order: 3,
            },
        ],
    },
    {
        title: "JavaScript Essentials",
        slug: "demo-javascript-essentials",
        description: "Practice variables, functions, arrays, and everyday problem solving.",
        category: "Programming",
        level: "Beginner",
        instructorName: "Learnova Demo Team",
        priceNpr: 0,
        lessons: [
            {
                title: "Values and variables",
                description: "Store and work with information in JavaScript.",
                content: "Use const for bindings that will not be reassigned and let when reassignment is needed. JavaScript values include strings, numbers, booleans, null, and objects.",
                order: 1,
            },
            {
                title: "Functions and decisions",
                description: "Organize reusable logic and branch on conditions.",
                content: "A function packages behavior behind a name. Parameters provide input and return sends a result back. Use if and else when behavior depends on a condition.",
                order: 2,
            },
            {
                title: "Working with arrays",
                description: "Transform collections with common array methods.",
                content: "Arrays hold ordered values. map creates a transformed array, filter keeps matching values, and find returns the first matching value. These methods help express collection logic clearly.",
                order: 3,
            },
        ],
    },
    {
        title: "Python for Beginners",
        slug: "demo-python-for-beginners",
        description: "Write small Python programs and learn core programming concepts.",
        category: "Programming",
        level: "Beginner",
        instructorName: "Learnova Demo Team",
        priceNpr: 0,
        lessons: [
            {
                title: "Your first Python program",
                description: "Run a script and display a helpful message.",
                content: "A Python file contains statements that the interpreter executes in order. The print function displays a value. Keep code readable with clear names and consistent indentation.",
                order: 1,
            },
            {
                title: "Conditions and loops",
                description: "Repeat work and choose a path in your program.",
                content: "An if statement runs a block when its condition is true. A for loop processes each item in a sequence. Use loops to avoid repeating the same statement manually.",
                order: 2,
            },
            {
                title: "Lists and dictionaries",
                description: "Represent groups of values and named data.",
                content: "A list stores ordered items and supports indexing. A dictionary maps keys to values, which is useful when each value has a descriptive name.",
                order: 3,
            },
        ],
    },
];

async function seedDemoCourses() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI must be configured in server/.env");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    for (const course of demoCourses) {
        await Course.updateOne(
            { slug: course.slug },
            {
                $set: {
                    ...course,
                    priceNpr: 0,
                },
                $setOnInsert: {
                    slug: course.slug,
                    createdAt: new Date(),
                },
            },
            { upsert: true, runValidators: true }
        );
    }
    console.log(`Demo course seed complete (${demoCourses.length} courses).`);
}

seedDemoCourses()
    .catch((error) => {
        console.error("Unable to seed demo courses:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
