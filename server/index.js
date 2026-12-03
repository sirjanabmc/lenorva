const dns = require("node:dns");
const http = require("node:http");
const path = require("node:path");
const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const authRoutes = require("./routes/auth.routes");
const aiRoutes = require("./routes/ai.routes");
const courseRoutes = require("./routes/course.routes");
const studentRoutes = require("./routes/student.routes");
const instructorRoutes = require("./routes/instructor.routes");
const adminRoutes = require("./routes/admin.routes");
const { createCallSignaling } = require("./lib/callSignaling");

const reconnectDelayMs = 5000;
const serverSelectionTimeoutMs = 10000;

function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function connectToDatabase() {
    while (mongoose.connection.readyState !== 1) {
        try {
            await mongoose.connect(process.env.MONGODB_URI, {
                serverSelectionTimeoutMS: serverSelectionTimeoutMs,
            });
            console.log("MongoDB Connected Successfully!");
        } catch (error) {
            console.error("MongoDB connection failed:", error.message);
            await wait(reconnectDelayMs);
        }
    }
}

async function startServer() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is not configured");
    }
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error("Set JWT_SECRET to a random value of at least 32 characters in server/.env");
    }

    const dnsServers = process.env.MONGODB_DNS_SERVERS
        ?.split(",")
        .map((server) => server.trim())
        .filter(Boolean);
    if (dnsServers?.length) {
        dns.setServers(dnsServers);
    }

    const app = express();
    const allowedOrigins = new Set([
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "https://localhost",
        "capacitor://localhost",
        process.env.CLIENT_ORIGIN,
    ].filter(Boolean));

    app.use(cors({
        credentials: true,
        origin(origin, callback) {
            if (!origin || allowedOrigins.has(origin)) {
                return callback(null, true);
            }
            return callback(new Error("Origin is not allowed by CORS"));
        },
    }));
    app.use(express.json({ limit: "2mb" }));
    app.use("/uploads", express.static(path.join(__dirname, "uploads")));
    app.get("/api/health", (_req, res) => {
        const databaseReady = mongoose.connection.readyState === 1;
        res.status(databaseReady ? 200 : 503).json({
            success: databaseReady,
            database: databaseReady,
        });
    });
    app.use("/api/auth", (req, res, next) => {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: "The database is temporarily unavailable. Please try again shortly.",
            });
        }
        return next();
    }, authRoutes);
    app.use("/api/ai", aiRoutes);
    app.use("/api/courses", (req, res, next) => {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: "The database is temporarily unavailable. Please try again shortly.",
            });
        }
        return next();
    }, courseRoutes);
    app.use("/api/admin", (req, res, next) => {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: "The database is temporarily unavailable. Please try again shortly.",
            });
        }
        return next();
    }, adminRoutes);
    app.use("/api/student", (req, res, next) => {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: "The database is temporarily unavailable. Please try again shortly.",
            });
        }
        return next();
    }, studentRoutes);
    app.use("/api/instructor", (req, res, next) => {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: "The database is temporarily unavailable. Please try again shortly.",
            });
        }
        return next();
    }, instructorRoutes);
    app.use((error, _req, res, _next) => {
        console.error("Request error:", error);
        const status = error.status
            || (error.name === "MulterError"
                ? error.code === "LIMIT_FILE_SIZE" ? 413 : 400
                : 500);
        res.status(status).json({
            success: false,
            message: error.status
                ? error.message
                : error.type === "entity.parse.failed"
                    ? "Request body must contain valid JSON."
                    : status === 413
                        ? "The selected image must be smaller than 5 MB."
                        : error.name === "MulterError"
                            ? "Upload one JPEG, PNG, WebP, or GIF image. Maximum file size is 5 MB."
                            : "The request could not be completed.",
        });
    });

    const port = Number(process.env.PORT) || 5000;
    const server = http.createServer(app);
    createCallSignaling(server, allowedOrigins);
    server.listen(port, () => {
        console.log(`API server listening on port ${port}`);
    });
    connectToDatabase();
}

startServer().catch((error) => {
    console.error("Backend startup failed:", error.message);
    process.exitCode = 1;
});
