
const { createHmac, timingSafeEqual } = require("node:crypto");

function formatNpr(amount) {
    return Number(amount).toFixed(2).replace(/\.?0+$/, "");
}

function signFields(fields, fieldNames, secret) {
    const message = fieldNames
        .map((name) => `${name}=${fields[name]}`)
        .join(",");

    return createHmac("sha256", secret)
        .update(message)
        .digest("base64");
}

function verifySignedData(data, secret) {
    if (
        typeof data.signed_field_names !== "string" ||
        typeof data.signature !== "string"
    ) {
        return false;
    }

    const fieldNames = data.signed_field_names.split(",");

    if (
        !fieldNames.length ||
        fieldNames.some((name) => !name || !(name in data))
    ) {
        return false;
    }

    const expected = signFields(data, fieldNames, secret);
    const expectedBuffer = Buffer.from(expected);
    const actualBuffer = Buffer.from(data.signature);

    return (
        expectedBuffer.length === actualBuffer.length &&
        timingSafeEqual(expectedBuffer, actualBuffer)
    );
}

function decodeEsewaData(encodedData) {
    if (typeof encodedData !== "string" || !encodedData.trim()) {
        throw new Error("Missing eSewa payment response.");
    }

    let data;

    try {
        data = JSON.parse(
            Buffer.from(
                encodedData.replace(/ /g, "+"),
                "base64"
            ).toString("utf8")
        );
    } catch {
        throw new Error("Invalid eSewa payment response.");
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Invalid eSewa payment response.");
    }

    return data;
}

function getEsewaEndpoints(mode) {
    if (mode === "production") {
        return {
            form: "https://epay.esewa.com.np/api/epay/main/v2/form",
            status: "https://esewa.com.np/api/epay/transaction/status/",
        };
    }

    return {
        form: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
        status: "https://rc.esewa.com.np/api/epay/transaction/status/",
    };
}

module.exports = {
    decodeEsewaData,
    formatNpr,
    getEsewaEndpoints,
    signFields,
    verifySignedData,
};
