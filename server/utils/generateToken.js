import jwt from "jsonwebtoken";

export function generateToken(res, user, message) {
    const token = JWT.sign({ id: user._id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
    });
    res.status(200).json({ token, user, message });
}

export function createToken(userId) {
    if (!userId) {
        throw new Error("User ID is required to create a token");
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign({ userId }, secret, { expiresIn: "7d" });
}
