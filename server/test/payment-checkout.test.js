const assert = require("node:assert/strict");
const test = require("node:test");
const Course = require("../models/course.model");
const Enrollment = require("../models/enrollment.model");
const Payment = require("../models/payment.model");
const {
    getPaymentMethods,
    initiateEsewaCheckout,
    initiateKhaltiCheckout,
} = require("../controllers/payment.controller");

function responseRecorder() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

async function withEnv(values, callback) {
    const previous = new Map(
        Object.keys(values).map((key) => [key, process.env[key]])
    );
    for (const [key, value] of Object.entries(values)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }

    try {
        await callback();
    } finally {
        for (const [key, value] of previous) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
}

test("payment methods do not advertise local simulations when the simulator is disabled", async () => {
    await withEnv({
        ESEWA_MODE: "uat",
        ESEWA_PRODUCT_CODE: "EPAYTEST",
        ESEWA_SECRET_KEY: "",
        KHALTI_MODE: "uat",
        KHALTI_SECRET_KEY: "",
        STRIPE_MODE: "test",
        STRIPE_SECRET_KEY: "",
        STRIPE_NPR_PER_USD: "",
        PAYMENT_SANDBOX_SIMULATOR: "false",
        NODE_ENV: "development",
    }, async () => {
        const response = responseRecorder();
        getPaymentMethods({}, response);

        assert.deepEqual(response.body.methods, {
            esewa: false,
            khalti: false,
            stripe: false,
        });
        assert.deepEqual(response.body.simulated, {
            esewa: false,
            khalti: false,
            stripe: false,
        });
    });
});

test("unconfigured eSewa and Khalti checkout do not start a fake payment", async () => {
    await withEnv({
        ESEWA_MODE: "uat",
        ESEWA_PRODUCT_CODE: "EPAYTEST",
        ESEWA_SECRET_KEY: "",
        KHALTI_MODE: "uat",
        KHALTI_SECRET_KEY: "",
        PAYMENT_SANDBOX_SIMULATOR: "false",
        NODE_ENV: "development",
    }, async () => {
        const esewaResponse = responseRecorder();
        await initiateEsewaCheckout({ body: {} }, esewaResponse);
        assert.equal(esewaResponse.statusCode, 503);
        assert.equal(esewaResponse.body.simulation, undefined);

        const khaltiResponse = responseRecorder();
        await initiateKhaltiCheckout({ body: {} }, khaltiResponse);
        assert.equal(khaltiResponse.statusCode, 503);
        assert.equal(khaltiResponse.body.simulation, undefined);
    });
});

test("configured checkout methods report their provider environments", async () => {
    await withEnv({
        ESEWA_MODE: "uat",
        ESEWA_PRODUCT_CODE: "EPAYTEST",
        ESEWA_SECRET_KEY: "test-esewa-secret",
        KHALTI_MODE: "production",
        KHALTI_SECRET_KEY: "test-khalti-secret",
        STRIPE_MODE: "test",
        STRIPE_SECRET_KEY: "sk_test_example",
        STRIPE_NPR_PER_USD: "135",
        PAYMENT_SANDBOX_SIMULATOR: "false",
    }, async () => {
        const response = responseRecorder();
        getPaymentMethods({}, response);

        assert.deepEqual(response.body.methods, {
            esewa: true,
            khalti: true,
            stripe: true,
        });
        assert.deepEqual(response.body.environments, {
            esewa: "uat",
            khalti: "production",
            stripe: "test",
        });
    });
});

test("course checkout records revenue against the instructor who owns the course", async () => {
    const originals = {
        courseFindOne: Course.findOne,
        enrollmentExists: Enrollment.exists,
        paymentCreate: Payment.create,
    };
    const courseId = "507f1f77bcf86cd799439011";
    const instructorId = "507f1f77bcf86cd799439012";
    let paymentInput;
    Course.findOne = async () => ({
        _id: courseId,
        title: "Instructor course",
        priceNpr: 500,
        instructor: instructorId,
    });
    Enrollment.exists = async () => null;
    Payment.create = async (input) => {
        paymentInput = input;
        return { reference: input.reference };
    };

    try {
        await withEnv({
            KHALTI_MODE: "uat",
            KHALTI_SECRET_KEY: "",
            PAYMENT_SANDBOX_SIMULATOR: "true",
            NODE_ENV: "test",
        }, async () => {
            const response = responseRecorder();
            await initiateKhaltiCheckout({
                body: { courseId },
                user: { _id: "507f1f77bcf86cd799439013" },
            }, response);
            assert.equal(response.statusCode, 201);
            assert.equal(response.body.simulation, true);
            assert.equal(paymentInput.instructor, instructorId);
            assert.equal(paymentInput.course, courseId);
            assert.equal(paymentInput.amountNpr, 500);
        });
    } finally {
        Course.findOne = originals.courseFindOne;
        Enrollment.exists = originals.enrollmentExists;
        Payment.create = originals.paymentCreate;
    }
});
