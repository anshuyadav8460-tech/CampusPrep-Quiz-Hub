
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = `${API_BASE_URL}/api/auth`;
const ATTEMPT_API = `${API_BASE_URL}/api/attempts`;
const BOOKMARK_API = `${API_BASE_URL}/api/bookmarks`;

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
}

export interface QuestionResultData {
  questionId: string;
  topic: string;
  difficulty: string;
  isCorrect: boolean;
  isAnswered: boolean;
}

export interface QuizAttemptData {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  unanswered: number;
  percentage: number;
  timeTaken: number;
  difficulty: string;
  date: string;
  questionResults: QuestionResultData[];
}

// Register
export const registerUser = async (
  name: string,
  email: string,
  password: string
) => {
  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Registration failed");
  }

  return data;
};

// Login
export const loginUser = async (email: string, password: string) => {
  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed");
  }

  localStorage.setItem("token", data.token);
  return data;
};

// Get Profile
export const getProfile = async () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(`${API_URL}/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch profile");
  }

  return data.user;
};

// Logout
export const logoutUser = () => {
  localStorage.removeItem("token");
};

// Save Quiz Attempt
export const saveQuizAttempt = async (attempt: QuizAttemptData) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(ATTEMPT_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(attempt),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to save quiz attempt");
  }

  return data;
};

// Get Quiz Attempts
export const getQuizAttempts = async () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(ATTEMPT_API, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch quiz attempts");
  }

  return data.attempts;
};

// Delete Quiz Attempts
export const deleteQuizAttempts = async () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(ATTEMPT_API, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to delete quiz attempts");
  }

  return data;
};

// Add Bookmark
export const addBookmark = async (questionId: string) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(BOOKMARK_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ questionId }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to add bookmark");
  }

  return data;
};

// Get Bookmarks
export const getBookmarks = async (): Promise<string[]> => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(BOOKMARK_API, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch bookmarks");
  }

  return data.bookmarks;
};

// Delete Bookmark
export const removeBookmark = async (questionId: string) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login first");
  }

  const response = await fetch(
    `${BOOKMARK_API}/${encodeURIComponent(questionId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to remove bookmark");
  }

  return data;
};
