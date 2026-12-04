const apiUrl = "https://api.brevo.com/v3/smtp/email";

async function sendTransactionalEmail({ to, subject, html }) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.EMAIL_FROM?.trim();
    if (!apiKey || !senderEmail) {
        throw new Error("BREVO_API_KEY and EMAIL_FROM must be configured");
    }

    const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
            accept: "application/json",
            "api-key": apiKey,
            "content-type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
            sender: {
                name: process.env.EMAIL_FROM_NAME?.trim() || "Learnova LMS",
                email: senderEmail,
            },
            to: [{ email: to }],
            subject,
            htmlContent: html,
        }),
    });
    await response.text();
    if (!response.ok) {
        throw new Error(`Brevo email API rejected the message (HTTP ${response.status}).`);
    }
}

module.exports = { sendTransactionalEmail };