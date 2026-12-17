
const express = require("express");
const router = express.Router();

const {
  saveAttempt,
  getAttempts,
  deleteAttempts
} = require("../controllers/attemptControllers");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, saveAttempt);
router.get("/", authMiddleware, getAttempts);
router.delete("/", authMiddleware, deleteAttempts);

module.exports = router;
