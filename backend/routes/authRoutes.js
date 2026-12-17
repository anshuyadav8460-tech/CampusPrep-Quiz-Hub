
const express = require("express");
const router = express.Router();

const {
  register,
  login,
  getProfile
} = require("../controllers/authControllers");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);

// Protected route
router.get("/me", authMiddleware, getProfile);

module.exports = router;
