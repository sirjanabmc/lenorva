const { randomUUID } = require("node:crypto");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Payment = require("../models/payment.model");
const { serializeEnrollment } = require("./course.controller");
const {
    decodeEsewaData,
    formatNpr,
    getEsewaEndpoints,
    signFields,
    verifySignedData,
} = require("../lib/esewa");

function getEsewaConfig() {
    const mode = process.env.ESEWA_MODE || "uat";
    const productCode = process.env.ESEWA_PRODUCT_CODE;
    const secret = process.env.ESEWA_SECRET_KEY;
    if (!["uat", "production"].includes(mode) || !productCode || !secret) {
        return null;
    }
    return { mode, productCode, secret, ...getEsewaEndpoints(mode) };
}

function getKhaltiConfig() {
    const mode = process.env.KHALTI_MODE || "uat";
    const secret = process.env.KHALTI_SECRET_KEY;
    if (!["uat", "production"].includes(mode) || !secret) {
        return null;
    }
    const baseUrl = mode === "production"
        ? "https://khalti.com/api/v2"
        : "https://dev.khalti.com/api/v2";
    return {
        mode,
        secret,
        initiateUrl: `${baseUrl}/epayment/initiate/`,
        lookupUrl: `${baseUrl}/epayment/lookup/`,
    };
}

function getStripeConfig() {
    const mode = process.env.STRIPE_MODE || "test";
    const secret = process.env.STRIPE_SECRET_KEY;
    const nprPerUsd = Number(process.env.STRIPE_NPR_PER_USD);
    const isTestKey = typeof secret === "string" && secret.startsWith("sk_test_");
    const isLiveKey = typeof secret === "string" && secret.startsWith("sk_live_");
    if (
        !["test", "production"].includes(mode)
        || !secret
        || (mode === "test" && !isTestKey)
        || (mode === "production" && !isLiveKey)
        || !Number.isFinite(nprPerUsd)
        || nprPerUsd <= 0
    ) {
        return null;
    }
    return { mode, secret, nprPerUsd };
}

function sandboxSimulatorEnabled() {
    return process.env.PAYMENT_SANDBOX_SIMULATOR === "true"
        && process.env.NODE_ENV !== "production";
}

function getPaymentMethods(_req, res) {
    const configs = {
        esewa: getEsewaConfig(),
        khalti: getKhaltiConfig(),
        stripe: getStripeConfig(),
    };
    const configured = {
        esewa: Boolean(configs.esewa),
        khalti: Boolean(configs.khalti),
        stripe: Boolean(configs.stripe),
    };
    const simulated = Object.fromEntries(
        Object.entries(configured).map(([provider, isConfigured]) => [
            provider,
            !isConfigured && sandboxSimulatorEnabled(),
        ])
    );
    return res.json({
        success: true,
        methods: Object.fromEntries(
            Object.keys(configured).map((provider) => [
                provider,
                configured[provider] || simulated[provider],
            ])
        ),
        simulated,
        environments: Object.fromEntries(
            Object.entries(configs).map(([provider, config]) => [
                provider,
                config?.mode || null,
            ])
        ),
    });
}

async function preparePayment(req, res, {
    provider,
    providerCurrency,
    providerAmountMinor,
    simulated = false,
}) {
    const { courseId } = req.body || {};
    if (!courseId || !/^[a-f\d]{24}$/i.test(courseId)) {
        res.status(400).json({ success: false, message: "Select a valid course." });
        return null;
    }

    const course = await Course.findOne({ _id: courseId, published: { $ne: false } });
    if (!course) {
        res.status(404).json({ success: false, message: "Course not found." });
        return null;
    }
    if (!(course.priceNpr > 0)) {
        res.status(400).json({
            success: false,
            message: "This course is free. Use the enroll button instead.",
        });
        return null;
    }
    if (!course.instructor) {
        res.status(409).json({
            success: false,
            message: "This course has no instructor assigned and cannot be purchased.",
        });
        return null;
    }
    const existingEnrollment = await Enrollment.exists({
        student: req.user._id,
        course: course._id,
    });
    if (existingEnrollment) {
        res.status(409).json({
            success: false,
            message: "You are already enrolled in this course.",
        });
        return null;
    }

    const amountMinor = typeof providerAmountMinor === "function"
        ? providerAmountMinor(course)
        : providerAmountMinor;
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 1) {
        res.status(400).json({
            success: false,
            message: "The course price is not valid for this payment method.",
        });
        return null;
    }

    const payment = await Payment.create({
        reference: randomUUID(),
        provider,
        status: "pending",
        student: req.user._id,
        course: course._id,
        instructor: course.instructor,
        amountNpr: course.priceNpr,
        providerCurrency,
        providerAmountMinor: amountMinor,
        simulated,
    });
    return { course, payment };
}

async function startSandboxSimulation(req, res, provider) {
    try {
        const prepared = await preparePayment(req, res, {
            provider,
            providerCurrency: "NPR",
            providerAmountMinor: (course) => Math.round(course.priceNpr * 100),
            simulated: true,
        });
        if (!prepared) return undefined;
        const { course, payment } = prepared;
        return res.status(201).json({
            success: true,
            simulation: true,
            reference: payment.reference,
            courseId: String(course._id),
            provider,
        });
    } catch (error) {
        console.error("Create local payment simulation error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to start the local test checkout.",
        });
    }
}

async function postJson(url, body, headers = {}) {
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), 15000);
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(body),
            signal: abortController.signal,
        });
        const result = await response.json().catch(() => null);
        return { response, result };
    } finally {
        clearTimeout(timeout);
    }
}

async function getJson(url, headers = {}) {
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), 15000);
    try {
        const response = await fetch(url, { headers, signal: abortController.signal });
        const result = await response.json().catch(() => null);
        return { response, result };
    } finally {
        clearTimeout(timeout);
    }
}

async function completePaidEnrollment(payment, gatewayTransactionId) {
    if (payment.status !== "paid") {
        payment.status = "paid";
        payment.gatewayTransactionId = gatewayTransactionId || payment.gatewayTransactionId;
        payment.paidAt = new Date();
        await payment.save();
    }

    const enrollment = await Enrollment.findOneAndUpdate(
        { student: payment.student, course: payment.course },
        { $setOnInsert: { student: payment.student, course: payment.course } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    ).populate("course");
    return {
        success: true,
        courseId: String(payment.course),
        enrollment: serializeEnrollment(enrollment),
    };
}

async function initiateEsewaCheckout(req, res) {
    const config = getEsewaConfig();
    if (!config) {
        if (sandboxSimulatorEnabled()) {
            return startSandboxSimulation(req, res, "esewa");
        }
        return res.status(503).json({
            success: false,
            message: "eSewa checkout is not configured. Set ESEWA_MODE, ESEWA_PRODUCT_CODE, and ESEWA_SECRET_KEY in server/.env.",
        });
    }

    try {
        const prepared = await preparePayment(req, res, {
            provider: "esewa",
            providerCurrency: "NPR",
            providerAmountMinor: (course) => Math.round(course.priceNpr * 100),
        });
        if (!prepared) return undefined;
        const { course, payment } = prepared;

        const amount = formatNpr(course.priceNpr);
        const fields = {
            amount,
            tax_amount: "0",
            total_amount: amount,
            transaction_uuid: payment.reference,
            product_code: config.productCode,
            product_service_charge: "0",
            product_delivery_charge: "0",
            success_url: `${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/student/checkout/result?provider=esewa&courseId=${course._id}`,
            failure_url: `${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/student/checkout/result?provider=esewa&result=failed&courseId=${course._id}`,
            signed_field_names: "total_amount,transaction_uuid,product_code",
        };
        fields.signature = signFields(
            fields,
            fields.signed_field_names.split(","),
            config.secret
        );

        return res.status(201).json({
            success: true,
            actionUrl: config.form,
            fields,
            reference: payment.reference,
        });
    } catch (error) {
        console.error("Create eSewa checkout error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to start checkout. Please try again.",
        });
    }
}

async function initiateKhaltiCheckout(req, res) {
    const config = getKhaltiConfig();
    if (!config) {
        if (sandboxSimulatorEnabled()) {
            return startSandboxSimulation(req, res, "khalti");
        }
        return res.status(503).json({
            success: false,
            message: "Khalti checkout is not configured. Set KHALTI_MODE and KHALTI_SECRET_KEY in server/.env.",
        });
    }

    try {
        const courseId = req.body?.courseId;
        const foundCourse = courseId && /^[a-f\d]{24}$/i.test(courseId)
            ? await Course.findOne({ _id: courseId, published: { $ne: false } })
            : null;
        if (foundCourse && foundCourse.priceNpr > 0 && Math.round(foundCourse.priceNpr * 100) < 1000) {
            return res.status(400).json({
                success: false,
                message: "Khalti sandbox checkout requires a course price of at least NPR 10.",
            });
        }
        const prepared = await preparePayment(req, res, {
            provider: "khalti",
            providerCurrency: "NPR",
            providerAmountMinor: foundCourse ? Math.round(foundCourse.priceNpr * 100) : 0,
        });
        if (!prepared) return undefined;
        const { course, payment } = prepared;
        const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
        const { response, result } = await postJson(
            config.initiateUrl,
            {
                return_url: `${origin}/student/checkout/result?provider=khalti&courseId=${course._id}`,
                website_url: origin,
                amount: payment.providerAmountMinor,
                purchase_order_id: payment.reference,
                purchase_order_name: course.title,
            },
            { Authorization: `key ${config.secret}` }
        );
        if (!response.ok || !result?.pidx || !result?.payment_url) {
            console.error("Khalti checkout initiation failed with status:", response.status);
            return res.status(502).json({
                success: false,
                message: "Could not start Khalti checkout. Check the sandbox merchant credentials and try again.",
            });
        }
        payment.gatewayTransactionId = result.pidx;
        payment.checkoutUrl = result.payment_url;
        await payment.save();

        return res.status(201).json({
            success: true,
            paymentUrl: result.payment_url,
            reference: payment.reference,
        });
    } catch (error) {
        console.error("Create Khalti checkout error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to start checkout. Please try again.",
        });
    }
}

async function initiateStripeCheckout(req, res) {
    const config = getStripeConfig();
    if (!config) {
        if (sandboxSimulatorEnabled()) {
            return startSandboxSimulation(req, res, "stripe");
        }
        return res.status(503).json({
            success: false,
            message: "Card checkout is not configured. Set a Stripe test secret key and STRIPE_NPR_PER_USD in server/.env.",
        });
    }

    try {
        const courseId = req.body?.courseId;
        const course = courseId && /^[a-f\d]{24}$/i.test(courseId)
            ? await Course.findOne({ _id: courseId, published: { $ne: false } })
            : null;
        const providerAmountMinor = course
            ? Math.round((course.priceNpr / config.nprPerUsd) * 100)
            : 0;
        if (course && course.priceNpr > 0 && providerAmountMinor < 50) {
            return res.status(400).json({
                success: false,
                message: "This course price converts below Stripe's minimum card charge.",
            });
        }
        const prepared = await preparePayment(req, res, {
            provider: "stripe",
            providerCurrency: "USD",
            providerAmountMinor,
        });
        if (!prepared) return undefined;
        const { course: paidCourse, payment } = prepared;
        const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
        const amountUsd = (payment.providerAmountMinor / 100).toFixed(2);
        const form = new URLSearchParams({
            mode: "payment",
            "line_items[0][price_data][currency]": "usd",
            "line_items[0][price_data][unit_amount]": String(payment.providerAmountMinor),
            "line_items[0][price_data][product_data][name]": paidCourse.title,
            "line_items[0][price_data][product_data][description]": `Course price NPR ${payment.amountNpr}; test card amount USD ${amountUsd}`,
            "line_items[0][quantity]": "1",
            billing_address_collection: "required",
            success_url: `${origin}/student/checkout/result?provider=stripe&courseId=${paidCourse._id}&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/student/checkout/result?provider=stripe&result=failed&courseId=${paidCourse._id}`,
            "metadata[reference]": payment.reference,
            "metadata[studentId]": String(req.user._id),
            "metadata[courseId]": String(paidCourse._id),
        });
        const abortController = new AbortController();
        const timeout = setTimeout(() => abortController.abort(), 15000);
        let response;
        let result;
        try {
            response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${config.secret}`,
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: form,
                signal: abortController.signal,
            });
            result = await response.json().catch(() => null);
        } finally {
            clearTimeout(timeout);
        }
        if (!response.ok || !result?.id || !result?.url) {
            console.error("Stripe checkout initiation failed with status:", response.status);
            return res.status(502).json({
                success: false,
                message: "Could not start card checkout. Check the Stripe test credentials and currency settings.",
            });
        }
        payment.gatewayTransactionId = result.id;
        payment.checkoutUrl = result.url;
        await payment.save();
        return res.status(201).json({
            success: true,
            paymentUrl: result.url,
            reference: payment.reference,
            currency: "USD",
            amount: amountUsd,
        });
    } catch (error) {
        console.error("Create Stripe checkout error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to start card checkout. Please try again.",
        });
    }
}

async function completeSandboxSimulation(req, res) {
    if (!sandboxSimulatorEnabled()) {
        return res.status(404).json({ success: false, message: "Local payment simulation is disabled." });
    }
    const { reference, provider } = req.body || {};
    if (
        typeof reference !== "string"
        || !["esewa", "khalti", "stripe"].includes(provider)
    ) {
        return res.status(400).json({ success: false, message: "Invalid local test payment." });
    }

    try {
        const payment = await Payment.findOne({
            reference,
            provider,
            student: req.user._id,
            simulated: true,
            status: "pending",
        });
        if (!payment) {
            return res.status(404).json({ success: false, message: "Local test checkout was not found." });
        }
        return res.json(await completePaidEnrollment(payment, `SIMULATED-${payment.reference}`));
    } catch (error) {
        console.error("Complete local payment simulation error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to complete the local test payment.",
        });
    }
}

async function verifyEsewaCheckout(req, res) {
    const config = getEsewaConfig();
    if (!config) {
        return res.status(503).json({
            success: false,
            message: "eSewa checkout is not configured. Set ESEWA_MODE, ESEWA_PRODUCT_CODE, and ESEWA_SECRET_KEY in server/.env.",
        });
    }

    let data;
    try {
        data = decodeEsewaData(req.body?.data);
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
    if (!verifySignedData(data, config.secret)) {
        return res.status(400).json({
            success: false,
            message: "The eSewa payment response signature is invalid.",
        });
    }
    if (
        data.status !== "COMPLETE"
        || data.product_code !== config.productCode
        || typeof data.transaction_uuid !== "string"
    ) {
        return res.status(402).json({
            success: false,
            message: "The eSewa payment was not completed.",
        });
    }

    try {
        const payment = await Payment.findOne({
            reference: data.transaction_uuid,
            provider: "esewa",
            student: req.user._id,
        });
        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "The checkout could not be found for your account.",
            });
        }
        if (Math.round(Number(data.total_amount) * 100) !== Math.round(payment.amountNpr * 100)) {
            return res.status(400).json({
                success: false,
                message: "The paid amount does not match the course price.",
            });
        }

        if (payment.status !== "paid") {
            const endpoints = getEsewaEndpoints(config.mode);
            const statusUrl = new URL(endpoints.status);
            statusUrl.search = new URLSearchParams({
                product_code: config.productCode,
                total_amount: formatNpr(payment.amountNpr),
                transaction_uuid: payment.reference,
            }).toString();
            const abortController = new AbortController();
            const timeout = setTimeout(() => abortController.abort(), 15000);
            let statusResponse;
            try {
                statusResponse = await fetch(statusUrl, { signal: abortController.signal });
            } finally {
                clearTimeout(timeout);
            }
            if (!statusResponse.ok) {
                console.error("eSewa status check returned status:", statusResponse.status);
                return res.status(502).json({
                    success: false,
                    message: "Could not confirm payment with eSewa. Please try again.",
                });
            }
            const status = await statusResponse.json();
            if (
                status.status !== "COMPLETE"
                || status.transaction_uuid !== payment.reference
                || status.product_code !== config.productCode
                || Math.round(Number(status.total_amount) * 100) !== Math.round(payment.amountNpr * 100)
            ) {
                return res.status(402).json({
                    success: false,
                    message: "eSewa has not confirmed this payment.",
                });
            }

            const result = await completePaidEnrollment(
                payment,
                String(status.ref_id || data.transaction_code || payment.reference)
            );
            return res.json(result);
        }

        return res.json(await completePaidEnrollment(payment));
    } catch (error) {
        console.error("Verify eSewa checkout error:", error);
        return res.status(502).json({
            success: false,
            message: "Unable to verify the payment right now. Please try again.",
        });
    }
}

async function verifyKhaltiCheckout(req, res) {
    const config = getKhaltiConfig();
    if (!config) {
        return res.status(503).json({
            success: false,
            message: "Khalti checkout is not configured. Set KHALTI_MODE and KHALTI_SECRET_KEY in server/.env.",
        });
    }
    const pidx = req.body?.pidx;
    if (typeof pidx !== "string" || !pidx) {
        return res.status(400).json({ success: false, message: "Missing Khalti payment reference." });
    }

    try {
        const payment = await Payment.findOne({
            gatewayTransactionId: pidx,
            provider: "khalti",
            student: req.user._id,
        });
        if (!payment) {
            return res.status(404).json({ success: false, message: "Khalti checkout was not found for your account." });
        }
        if (payment.status !== "paid") {
            const { response, result } = await postJson(
                config.lookupUrl,
                { pidx },
                { Authorization: `key ${config.secret}` }
            );
            if (!response.ok) {
                console.error("Khalti payment lookup failed with status:", response.status);
                return res.status(502).json({
                    success: false,
                    message: "Could not confirm payment with Khalti. Please try again.",
                });
            }
            if (
                result?.status !== "Completed"
                || result.pidx !== pidx
                || Number(result.total_amount) !== payment.providerAmountMinor
            ) {
                return res.status(402).json({
                    success: false,
                    message: "Khalti has not confirmed this payment.",
                });
            }
            const completion = await completePaidEnrollment(payment, pidx);
            return res.json(completion);
        }
        return res.json(await completePaidEnrollment(payment));
    } catch (error) {
        console.error("Verify Khalti checkout error:", error);
        return res.status(502).json({
            success: false,
            message: "Unable to verify the payment right now. Please try again.",
        });
    }
}

async function verifyStripeCheckout(req, res) {
    const config = getStripeConfig();
    if (!config) {
        return res.status(503).json({
            success: false,
            message: "Card checkout is not configured. Set a Stripe test secret key and STRIPE_NPR_PER_USD in server/.env.",
        });
    }
    const sessionId = req.body?.sessionId;
    if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
        return res.status(400).json({ success: false, message: "Missing Stripe checkout session." });
    }

    try {
        const payment = await Payment.findOne({
            gatewayTransactionId: sessionId,
            provider: "stripe",
            student: req.user._id,
        });
        if (!payment) {
            return res.status(404).json({ success: false, message: "Card checkout was not found for your account." });
        }
        if (payment.status !== "paid") {
            const sessionUrl = `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`;
            const { response, result } = await getJson(sessionUrl, {
                Authorization: `Bearer ${config.secret}`,
            });
            if (!response.ok) {
                console.error("Stripe payment lookup failed with status:", response.status);
                return res.status(502).json({
                    success: false,
                    message: "Could not confirm payment with the card processor. Please try again.",
                });
            }
            if (
                result?.id !== sessionId
                || result.payment_status !== "paid"
                || result.status !== "complete"
                || result.currency !== "usd"
                || result.amount_total !== payment.providerAmountMinor
                || result.metadata?.reference !== payment.reference
                || result.metadata?.studentId !== String(payment.student)
                || result.metadata?.courseId !== String(payment.course)
            ) {
                return res.status(402).json({
                    success: false,
                    message: "The card processor has not confirmed this payment.",
                });
            }
            return res.json(await completePaidEnrollment(payment, sessionId));
        }
        return res.json(await completePaidEnrollment(payment));
    } catch (error) {
        console.error("Verify Stripe checkout error:", error);
        return res.status(502).json({
            success: false,
            message: "Unable to verify the payment right now. Please try again.",
        });
    }
}

module.exports = {
    completeSandboxSimulation,
    getPaymentMethods,
    initiateEsewaCheckout,
    initiateKhaltiCheckout,
    initiateStripeCheckout,
    verifyEsewaCheckout,
    verifyKhaltiCheckout,
    verifyStripeCheckout,
};
