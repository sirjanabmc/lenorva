const assert = require("node:assert/strict");
const test = require("node:test");
const {
    decodeEsewaData,
    formatNpr,
    getEsewaEndpoints,
    signFields,
    verifySignedData,
} = require("../lib/esewa");

test("eSewa request signing uses the declared fields in order", () => {
    const fields = {
        total_amount: "1200",
        transaction_uuid: "checkout-123",
        product_code: "EPAYTEST",
    };
    const signature = signFields(
        fields,
        ["total_amount", "transaction_uuid", "product_code"],
        "test-secret"
    );

    assert.equal(
        signature,
        signFields(
            { ...fields, unrelated: "ignored" },
            ["total_amount", "transaction_uuid", "product_code"],
            "test-secret"
        )
    );
    assert.notEqual(
        signature,
        signFields(
            fields,
            ["product_code", "transaction_uuid", "total_amount"],
            "test-secret"
        )
    );
});

test("eSewa callback signature rejects tampered transaction details", () => {
    const data = {
        total_amount: "1200",
        transaction_uuid: "checkout-123",
        product_code: "EPAYTEST",
        signed_field_names: "total_amount,transaction_uuid,product_code",
    };
    data.signature = signFields(
        data,
        data.signed_field_names.split(","),
        "test-secret"
    );
    assert.equal(verifySignedData(data, "test-secret"), true);
    assert.equal(verifySignedData({ ...data, total_amount: "1" }, "test-secret"), false);
    assert.equal(verifySignedData(data, "wrong-secret"), false);
});

test("eSewa callback data and NPR amounts are parsed deterministically", () => {
    const data = { status: "COMPLETE", transaction_uuid: "checkout-123" };
    assert.deepEqual(
        decodeEsewaData(Buffer.from(JSON.stringify(data)).toString("base64")),
        data
    );
    assert.throws(() => decodeEsewaData("not-json"));
    assert.equal(formatNpr(1200), "1200");
    assert.equal(formatNpr(1200.5), "1200.5");
});

test("eSewa endpoint selection separates UAT and production", () => {
    assert.match(getEsewaEndpoints("uat").form, /^https:\/\/rc-epay\.esewa\.com\.np/);
    assert.match(getEsewaEndpoints("production").form, /^https:\/\/epay\.esewa\.com\.np/);
});
