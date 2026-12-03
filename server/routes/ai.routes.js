const express = require("express");
const { chat } = require("../controllers/ai.controller");
const { authenticate } = require("../middleware/authenticate");

const router = express.Router();

router.post("/chat", authenticate, chat);

module.exports = router;
