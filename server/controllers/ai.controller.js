const maxMessages = 12;
const maxMessageLength = 4000;

function validateMessages(messages) {
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > maxMessages) {
        return "Send between 1 and 12 chat messages.";
    }

    for (const message of messages) {
        if (
            !message
            || !["user", "assistant"].includes(message.role)
            || typeof message.content !== "string"
            || !message.content.trim()
            || message.content.length > maxMessageLength
        ) {
            return "Each message must contain valid text of up to 4,000 characters.";
        }
    }

    if (messages[messages.length - 1].role !== "user") {
        return "The latest chat message must be from the user.";
    }

    return null;
}

function getProviderFailure(status, result) {
    const error = result?.error || {};
    const details = Array.isArray(error.details)
        ? error.details.map((detail) => detail?.reason || "").join(" ")
        : "";
    const providerMessage = typeof error.message === "string" ? error.message : "";
    const diagnostic = `${error.status || ""} ${details} ${providerMessage}`;

    if (
        status === 401
        || status === 403
        || /API_KEY_INVALID|api key.{0,40}(invalid|not valid)|invalid.{0,40}api key/i.test(diagnostic)
    ) {
        return {
            status: 503,
            message: "Gemini rejected the API key or its permissions. Check the key in server/.env and ensure it has Generative Language API access.",
        };
    }

    if (
        status === 404
        || /model.{0,40}(not found|unsupported|not available)|not found.{0,40}model/i.test(diagnostic)
    ) {
        return {
            status: 503,
            message: "The configured Gemini model is unavailable. Set GEMINI_MODEL to a supported model in server/.env and restart the backend.",
        };
    }

    if (status === 400) {
        return {
            status: 502,
            message: "Gemini rejected the chat request. Check the backend terminal for the provider diagnostic.",
        };
    }

    return {
        status: 502,
        message: "The AI assistant could not answer right now. Check the backend terminal for the provider diagnostic.",
    };
}

async function chat(req, res) {
    const validationError = validateMessages(req.body?.messages);
    if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(503).json({
            success: false,
            code: "AI_NOT_CONFIGURED",
            message: "Gemini AI is not configured. Add a server-side Gemini API key to enable chat.",
            setupUrl: "https://aistudio.google.com/apikey",
        });
    }

    const page = typeof req.body.page === "string"
        ? req.body.page.slice(0, 200)
        : "Learnova";
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const contents = req.body.messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content.trim() }],
    }));
    const requestBody = {
        systemInstruction: {
            parts: [{
                text: [
                    "You are Learnova's helpful learning assistant.",
                    "Answer the learner's question clearly, directly, and accurately.",
                    "Use concise explanations, and give examples or steps when useful.",
                    "Do not claim access to private account information, course content, or actions you cannot see.",
                    "If you are unsure, say so instead of inventing facts.",
                    `The learner is currently viewing this Learnova page: ${page}.`,
                ].join(" "),
            }],
        },
        contents,
        generationConfig: { maxOutputTokens: 1024, temperature: 0.4 },
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
                signal: controller.signal,
            }
        );
        if (!response.ok) {
            const result = await response.json().catch(() => null);
            const providerError = result?.error || {};
            const providerMessage = typeof providerError.message === "string"
                ? providerError.message.replaceAll(apiKey, "[redacted]").slice(0, 500)
                : "";
            console.error("Gemini request failed:", {
                httpStatus: response.status,
                providerStatus: providerError.status || "unknown",
                providerMessage,
            });

            if (response.status === 429) {
                return res.status(429).json({
                    success: false,
                    message: "AI chat is busy right now. Please try again in a moment.",
                });
            }
            const failure = getProviderFailure(response.status, result);
            return res.status(failure.status).json({
                success: false,
                message: failure.message,
            });
        }

        const result = await response.json();
        const answer = result.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("")
            .trim();
        if (!answer) {
            return res.status(502).json({
                success: false,
                message: "The AI assistant returned an empty answer. Please try again.",
            });
        }
        return res.json({ success: true, answer });
    } catch (error) {
        if (error.name === "AbortError") {
            return res.status(504).json({
                success: false,
                message: "The AI assistant took too long to respond. Please try again.",
            });
        }
        console.error("Gemini request failed:", error.message);
        return res.status(502).json({
            success: false,
            message: "Could not reach the AI assistant. Check the server's internet connection.",
        });
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { chat, getProviderFailure, validateMessages };
