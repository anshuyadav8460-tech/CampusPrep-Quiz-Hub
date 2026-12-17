
const QuizAttempt = require("../models/quizAttempt");

// Save quiz attempt
const saveAttempt = async (req, res) => {
  try {
    const {
      attemptId,
      quizId,
      quizTitle,
      subject,
      score,
      totalQuestions,
      correctAnswers,
      wrongAnswers,
      unanswered,
      percentage,
      timeTaken,
      difficulty,
      questionResults,
      date
    } = req.body;

    if (
      !attemptId ||
      !quizId ||
      !quizTitle ||
      !subject ||
      totalQuestions === undefined ||
      score === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Required quiz details are missing."
      });
    }

    const existingAttempt = await QuizAttempt.findOne({
      userId: req.user.id,
      attemptId
    });

    if (existingAttempt) {
      return res.status(200).json({
        success: true,
        message: "Attempt already saved",
        attempt: existingAttempt
      });
    }

    const attempt = await QuizAttempt.create({
      userId: req.user.id,
      attemptId,
      quizId,
      quizTitle,
      subject,
      score,
      totalQuestions,
      correctAnswers,
      wrongAnswers,
      unanswered,
      percentage,
      timeTaken,
      difficulty: difficulty || "Mixed",

      // Save question-wise performance
      questionResults: Array.isArray(questionResults)
        ? questionResults
        : [],

      date: date || new Date()
    });

    res.status(201).json({
      success: true,
      message: "Quiz attempt saved successfully",
      attempt
    });
  } catch (error) {
    console.error("Save Attempt Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to save quiz attempt"
    });
  }
};

// Get logged-in user's attempts
const getAttempts = async (req, res) => {
  try {
    const attempts = await QuizAttempt.find({
      userId: req.user.id
    }).sort({ date: -1 });

    res.status(200).json({
      success: true,
      attempts
    });
  } catch (error) {
    console.error("Get Attempts Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch quiz attempts"
    });
  }
};

// Delete logged-in user's attempts
const deleteAttempts = async (req, res) => {
  try {
    await QuizAttempt.deleteMany({
      userId: req.user.id
    });

    res.status(200).json({
      success: true,
      message: "Quiz history cleared successfully"
    });
  } catch (error) {
    console.error("Delete Attempts Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to clear quiz history"
    });
  }
};

module.exports = {
  saveAttempt,
  getAttempts,
  deleteAttempts
};
