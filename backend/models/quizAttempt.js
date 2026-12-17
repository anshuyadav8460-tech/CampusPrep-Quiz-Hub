
const mongoose = require("mongoose");

const questionResultSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true
    },
    topic: {
      type: String,
      default: "General"
    },
    difficulty: {
      type: String,
      default: "Medium"
    },
    isCorrect: {
      type: Boolean,
      default: false
    },
    isAnswered: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    attemptId: {
      type: String,
      required: true
    },
    quizId: {
      type: String,
      required: true
    },
    quizTitle: {
      type: String,
      required: true
    },
    subject: {
      type: String,
      required: true
    },
    score: {
      type: Number,
      required: true
    },
    totalQuestions: {
      type: Number,
      required: true
    },
    correctAnswers: {
      type: Number,
      required: true
    },
    wrongAnswers: {
      type: Number,
      required: true
    },
    unanswered: {
      type: Number,
      required: true
    },
    percentage: {
      type: Number,
      required: true
    },
    timeTaken: {
      type: Number,
      required: true
    },
    difficulty: {
      type: String,
      default: "Mixed"
    },
    questionResults: {
      type: [questionResultSchema],
      default: []
    },
    date: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

quizAttemptSchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model("QuizAttempt", quizAttemptSchema);
