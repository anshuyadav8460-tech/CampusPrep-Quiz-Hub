
import { useMemo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';

import {
  getProfile,
  logoutUser,
  getQuizAttempts,
  deleteQuizAttempts
} from '../services/auth';

import { QuizAttempt } from '../types';
import { useAnalyticsStore } from '../store/analyticsStore';
import { computeUserStats } from '../utils/quizUtils';
import { questions as allQuestions } from '../data/questions';

import {
  BarChart3,
  Trophy,
  Target,
  Flame,
  Award,
  ThumbsUp,
  ThumbsDown,
  Clock,
  LogOut,
  Bookmark,
  BookmarkX,
  Brain,
  CalendarDays,
  AlertTriangle,
  TrendingUp
} from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar
} from 'recharts';

const CHART_COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#a78bfa',
  '#c4b5fd',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4'
];

interface Profile {
  name: string;
  email: string;
}

interface QuestionResult {
  questionId: string;
  topic?: string;
  difficulty?: string;
  isCorrect: boolean;
  isAnswered: boolean;
}

interface DashboardAttempt extends QuizAttempt {
  questionResults?: QuestionResult[];
}

interface TopicPerformance {
  topic: string;
  total: number;
  correct: number;
  accuracy: number;
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function DashboardPage() {
  const navigate = useNavigate();

  const {
    clearAttempts,
    bookmarks,
    initializeBookmarks,
    toggleBookmark
  } = useAnalyticsStore();

  const [attempts, setAttempts] = useState<DashboardAttempt[]>([]);
  const [user, setUser] = useState<Profile | null>(null);

  const [profileLoading, setProfileLoading] = useState(true);
  const [attemptsLoading, setAttemptsLoading] = useState(true);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const stats = useMemo(
    () => computeUserStats(attempts),
    [attempts]
  );

  // Load profile, MongoDB attempts and bookmarks
  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const profile = await getProfile();
        setUser(profile);

        const data = await getQuizAttempts();

        const formattedAttempts: DashboardAttempt[] = data.map(
          (attempt: any) => ({
            id: String(attempt._id || attempt.attemptId),
            attemptId: attempt.attemptId,
            quizId: attempt.quizId,
            quizTitle: attempt.quizTitle,
            subject: attempt.subject,
            score: attempt.score,
            totalQuestions: attempt.totalQuestions,
            correctAnswers: attempt.correctAnswers ?? attempt.score ?? 0,
            wrongAnswers: attempt.wrongAnswers ?? 0,
            unanswered: attempt.unanswered ?? 0,
            percentage: attempt.percentage ?? 0,
            timeTaken: attempt.timeTaken ?? 0,
            date: attempt.date || attempt.createdAt || new Date().toISOString(),
            difficulty: attempt.difficulty || 'Mixed',

            // Preserve question-level data for topic analytics
            questionResults: Array.isArray(attempt.questionResults)
              ? attempt.questionResults
              : []
          })
        );

        setAttempts(formattedAttempts);

        await initializeBookmarks();
      } catch (error) {
        console.error('Dashboard Error:', error);

        if (!localStorage.getItem('token')) {
          logoutUser();
          navigate('/login');
        }
      } finally {
        setProfileLoading(false);
        setAttemptsLoading(false);
      }
    };

    loadDashboard();
  }, [navigate, initializeBookmarks]);

  // Logout
  const handleLogout = () => {
    logoutUser();
    navigate('/login');
  };

  // Remove bookmark
  const handleRemoveBookmark = async (questionId: string) => {
    try {
      setRemovingId(questionId);
      await toggleBookmark(questionId);
    } catch (error) {
      console.error('Remove Bookmark Error:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Unable to remove bookmark'
      );
    } finally {
      setRemovingId(null);
    }
  };

  // Match saved IDs with actual questions
  const savedQuestions = useMemo(() => {
    return bookmarks.map((id) => ({
      id,
      question: allQuestions.find((q) => q.id === id)
    }));
  }, [bookmarks]);

  // Weekly performance: last 7 calendar days
  const weeklyPerformance = useMemo(() => {
    const days: {
      dateKey: string;
      day: string;
      averageScore: number;
      quizCount: number;
    }[] = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - i);

      const dateKey = getDateKey(date);

      const dayAttempts = attempts.filter((attempt) => {
        const attemptDate = new Date(attempt.date);

        return (
          !Number.isNaN(attemptDate.getTime()) &&
          getDateKey(attemptDate) === dateKey
        );
      });

      const averageScore =
        dayAttempts.length > 0
          ? Math.round(
              dayAttempts.reduce(
                (sum, attempt) => sum + (Number(attempt.percentage) || 0),
                0
              ) / dayAttempts.length
            )
          : 0;

      days.push({
        dateKey,
        day: date.toLocaleDateString('en-IN', { weekday: 'short' }),
        averageScore,
        quizCount: dayAttempts.length
      });
    }

    return days;
  }, [attempts]);

  const weeklyQuizCount = weeklyPerformance.reduce(
    (sum, day) => sum + day.quizCount,
    0
  );

  const weeklyAverage = weeklyQuizCount > 0
    ? Math.round(
        weeklyPerformance.reduce(
          (sum, day) => sum + day.averageScore * day.quizCount,
          0
        ) / weeklyQuizCount
      )
    : 0;

  // Weak topic detection from question-level MongoDB data
  const weakTopics = useMemo(() => {
    const topicMap: Record<
      string,
      { total: number; correct: number }
    > = {};

    attempts.forEach((attempt) => {
      (attempt.questionResults || []).forEach((result) => {
        if (!result.isAnswered) return;

        const topic = result.topic?.trim() || 'General';

        if (!topicMap[topic]) {
          topicMap[topic] = {
            total: 0,
            correct: 0
          };
        }

        topicMap[topic].total += 1;

        if (result.isCorrect) {
          topicMap[topic].correct += 1;
        }
      });
    });

    const topicPerformance: TopicPerformance[] = Object.entries(
      topicMap
    ).map(([topic, values]) => ({
      topic,
      total: values.total,
      correct: values.correct,
      accuracy: Math.round(
        (values.correct / values.total) * 100
      )
    }));

    // Minimum 3 answered questions to avoid misleading results
    return topicPerformance
      .filter((item) => item.total >= 3 && item.accuracy < 60)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 5);
  }, [attempts]);

  const totalQuestionsWithTopicData = useMemo(
    () =>
      attempts.reduce(
        (sum, attempt) =>
          sum + (attempt.questionResults?.length || 0),
        0
      ),
    [attempts]
  );

  // Profile header
  const profileHeader = (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Welcome, {user?.name || 'Student'}!
        </h1>

        <p className="text-slate-500 dark:text-slate-400 mt-1">
          {user?.email || 'Loading profile...'}
        </p>
      </div>

      <button
        onClick={handleLogout}
        className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
      >
        <LogOut className="w-4 h-4" />
        Logout
      </button>
    </div>
  );

  if (profileLoading || attemptsLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <p className="text-slate-600 dark:text-slate-300">
          Loading dashboard...
        </p>
      </div>
    );
  }

  // Subject accuracy data
  const subjectAccuracyData = stats.subjectStats.map((s) => ({
    name:
      s.subject.length > 10
        ? s.subject.substring(0, 10) + '...'
        : s.subject,
    accuracy: s.accuracy,
    attempts: s.totalAttempts
  }));

  // Difficulty data
  const difficultyData = [
    {
      name: 'Easy',
      value: attempts.filter((a) => a.difficulty === 'Easy').length
    },
    {
      name: 'Medium',
      value: attempts.filter((a) => a.difficulty === 'Medium').length
    },
    {
      name: 'Hard',
      value: attempts.filter((a) => a.difficulty === 'Hard').length
    },
    {
      name: 'Mixed',
      value: attempts.filter((a) => a.difficulty === 'Mixed').length
    }
  ].filter((d) => d.value > 0);

  // Recent scores
  const recentScores = stats.recentAttempts
    .slice(0, 10)
    .reverse()
    .map((a, i) => ({
      name: `#${i + 1}`,
      score: a.percentage
    }));

  // Radar chart data
  const radarData = stats.subjectStats.map((s) => ({
    subject:
      s.subject.length > 8
        ? s.subject.substring(0, 8)
        : s.subject,
    accuracy: s.accuracy
  }));

  // Overall answer statistics
  const totalCorrect = attempts.reduce(
    (sum, a) => sum + (a.correctAnswers ?? a.score ?? 0),
    0
  );

  const totalWrong = attempts.reduce(
    (sum, a) => sum + (a.wrongAnswers ?? 0),
    0
  );

  const totalUnanswered = attempts.reduce(
    (sum, a) => sum + (a.unanswered ?? 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {profileHeader}

        {/* Dashboard heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-8"
        >
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
              <BarChart3 className="w-7 h-7 text-primary-500" />
              Dashboard
            </h2>

            <p className="text-slate-500 dark:text-slate-400 mt-1">
              Track your learning progress and performance
            </p>
          </div>
        </motion.div>

        {/* Saved Bookmarks */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-blue-500" />
                Saved Bookmarks
              </h3>

              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Your saved questions for revision
              </p>
            </div>

            <span className="px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-sm font-semibold">
              {bookmarks.length} Saved
            </span>
          </div>

          {savedQuestions.length === 0 ? (
            <div className="text-center py-8">
              <Bookmark className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />

              <p className="text-slate-600 dark:text-slate-300 font-medium">
                No bookmarked questions yet
              </p>

              <p className="text-sm text-slate-400 mt-1">
                Open a quiz and click the bookmark icon to save a question.
              </p>

              <Link
                to="/subjects"
                className="inline-block mt-4 px-5 py-2 rounded-xl bg-gradient-to-r from-primary-500 to-violet-600 text-white text-sm font-semibold"
              >
                Explore Quizzes
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {savedQuestions.map(({ id, question }, index) => (
                <div
                  key={id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded-full">
                          Question {index + 1}
                        </span>

                        {question?.topic && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {question.topic}
                          </span>
                        )}

                        {question?.difficulty && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {question.difficulty}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                        {question?.question || 'Question details are not available in the current question bank.'}
                      </p>

                      {question?.options && (
                        <div className="mt-3 space-y-2">
                          {question.options.map((option, optionIndex) => (
                            <div
                              key={optionIndex}
                              className="text-sm text-slate-600 dark:text-slate-300"
                            >
                              <span className="font-semibold mr-2">
                                {String.fromCharCode(65 + optionIndex)}.
                              </span>
                              {option}
                            </div>
                          ))}
                        </div>
                      )}

                      {!question && (
                        <p className="text-xs text-slate-400 mt-2">
                          Saved question ID: {id}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleRemoveBookmark(id)}
                      disabled={removingId === id}
                      title="Remove bookmark"
                      className="flex-shrink-0 p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                    >
                      <BookmarkX className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        {/* Quiz statistics */}
        {attempts.length === 0 ? (
          <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-8 text-center">
            <BarChart3 className="w-10 h-10 text-slate-300 mx-auto mb-3" />

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              No quiz data yet
            </h3>

            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Complete your first quiz to see your performance analytics here.
            </p>

            <Link
              to="/subjects"
              className="inline-block mt-5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary-500 to-violet-600 text-white font-semibold"
            >
              Take a Quiz
            </Link>
          </div>
        ) : (
          <>
            {/* Reset history */}
            <div className="flex justify-end mb-5">
              <button
                onClick={async () => {
                  const confirmReset = window.confirm(
                    'Are you sure you want to delete all quiz history?'
                  );

                  if (!confirmReset) return;

                  try {
                    setBookmarkLoading(true);

                    await deleteQuizAttempts();
                    setAttempts([]);
                    clearAttempts();

                    alert('Quiz history cleared successfully!');
                  } catch (error) {
                    console.error('Reset History Error:', error);
                    alert('Unable to clear quiz history.');
                  } finally {
                    setBookmarkLoading(false);
                  }
                }}
                disabled={bookmarkLoading}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
              >
                {bookmarkLoading ? 'Resetting...' : 'Reset History'}
              </button>
            </div>

            {/* Stats cards */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
            >
              {[
                {
                  icon: Trophy,
                  label: 'Total Quizzes',
                  value: stats.totalQuizzes,
                  color: 'text-amber-500',
                  bg: 'from-amber-500/10 to-orange-500/10'
                },
                {
                  icon: Target,
                  label: 'Accuracy',
                  value: `${stats.overallAccuracy}%`,
                  color: 'text-green-500',
                  bg: 'from-green-500/10 to-emerald-500/10'
                },
                {
                  icon: Award,
                  label: 'Best Score',
                  value: `${stats.bestScore}%`,
                  color: 'text-primary-500',
                  bg: 'from-primary-500/10 to-violet-500/10'
                },
                {
                  icon: Flame,
                  label: 'Current Streak',
                  value: `${stats.currentStreak} day${stats.currentStreak !== 1 ? 's' : ''}`,
                  color: 'text-orange-500',
                  bg: 'from-orange-500/10 to-red-500/10'
                }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`bg-gradient-to-br ${stat.bg} bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5`}
                >
                  <stat.icon className={`w-6 h-6 ${stat.color} mb-2`} />

                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {stat.value}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {stat.label}
                  </div>
                </div>
              ))}
            </motion.div>

            {/* Correct, Wrong and Unanswered statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5">
                <div className="text-sm text-slate-500 dark:text-slate-400">
                  Correct Answers
                </div>
                <div className="text-3xl font-bold text-green-500 mt-2">
                  {totalCorrect}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5">
                <div className="text-sm text-slate-500 dark:text-slate-400">
                  Wrong Answers
                </div>
                <div className="text-3xl font-bold text-red-500 mt-2">
                  {totalWrong}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5">
                <div className="text-sm text-slate-500 dark:text-slate-400">
                  Unanswered Questions
                </div>
                <div className="text-3xl font-bold text-amber-500 mt-2">
                  {totalUnanswered}
                </div>
              </div>
            </div>

            {/* Strengths and Weaknesses */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8"
            >
              <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl border border-green-200 dark:border-green-800/50 p-5 flex items-center gap-4">
                <ThumbsUp className="w-8 h-8 text-green-500" />

                <div>
                  <div className="text-xs text-green-600 dark:text-green-400 font-medium">
                    Strongest Subject
                  </div>

                  <div className="text-lg font-bold text-green-700 dark:text-green-300">
                    {stats.strongestSubject}
                  </div>
                </div>
              </div>

              <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-200 dark:border-red-800/50 p-5 flex items-center gap-4">
                <ThumbsDown className="w-8 h-8 text-red-500" />

                <div>
                  <div className="text-xs text-red-600 dark:text-red-400 font-medium">
                    Needs Improvement
                  </div>

                  <div className="text-lg font-bold text-red-700 dark:text-red-300">
                    {stats.weakestSubject}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* NEW: Weekly Performance Graph */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-primary-500" />
                    Weekly Performance
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Your quiz scores over the last 7 days
                  </p>
                </div>

                <div className="flex gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Quizzes this week
                    </p>
                    <p className="text-xl font-bold text-slate-900 dark:text-white">
                      {weeklyQuizCount}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Average score
                    </p>
                    <p className="text-xl font-bold text-primary-500">
                      {weeklyAverage}%
                    </p>
                  </div>
                </div>
              </div>

              {weeklyQuizCount === 0 ? (
                <div className="text-center py-10">
                  <TrendingUp className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                  <p className="font-medium text-slate-600 dark:text-slate-300">
                    No quizzes completed in the last 7 days
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    Complete a quiz to see your weekly performance.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={weeklyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 12 }}
                      stroke="#94a3b8"
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11 }}
                      stroke="#94a3b8"
                      unit="%"
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        name === 'averageScore'
                          ? `${value}%`
                          : value,
                        name === 'averageScore'
                          ? 'Average Score'
                          : 'Quizzes'
                      ]}
                    />

                    <Line
                      type="monotone"
                      dataKey="averageScore"
                      name="Average Score"
                      stroke="#6366f1"
                      strokeWidth={3}
                      dot={{ fill: '#6366f1', r: 5 }}
                      activeDot={{ r: 7 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </motion.section>

            {/* NEW: Weak Topic Detection */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Brain className="w-5 h-5 text-red-500" />
                    Weak Topic Detection
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Topics where you need more practice
                  </p>
                </div>

                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400">
                  Accuracy below 60%
                </span>
              </div>

              {totalQuestionsWithTopicData === 0 ? (
                <div className="text-center py-8">
                  <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />

                  <p className="font-medium text-slate-700 dark:text-slate-300">
                    Topic analysis is not available yet
                  </p>

                  <p className="text-sm text-slate-400 mt-1">
                    Complete a new quiz with question-level results to detect your weak topics.
                  </p>
                </div>
              ) : weakTopics.length === 0 ? (
                <div className="text-center py-8">
                  <Trophy className="w-10 h-10 text-green-500 mx-auto mb-3" />

                  <p className="font-semibold text-green-600 dark:text-green-400">
                    Great work! No weak topics detected.
                  </p>

                  <p className="text-sm text-slate-400 mt-1">
                    Topics with at least 3 answered questions have accuracy of 60% or above.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {weakTopics.map((item, index) => (
                    <div key={item.topic}>
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-white truncate">
                            {index + 1}. {item.topic}
                          </p>

                          <p className="text-xs text-slate-400 mt-1">
                            {item.correct} correct out of {item.total} answered
                          </p>
                        </div>

                        <span className="text-sm font-bold text-red-500 flex-shrink-0">
                          {item.accuracy}%
                        </span>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-red-500 transition-all duration-500"
                          style={{
                            width: `${item.accuracy}%`
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {weakTopics.length > 0 && (
                <div className="mt-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 inline mr-2" />
                    Recommended Action
                  </p>

                  <p className="text-sm text-amber-700 dark:text-amber-200 mt-1">
                    Start practising <strong>{weakTopics[0].topic}</strong> first. It currently has your lowest accuracy.
                  </p>
                </div>
              )}
            </motion.section>

            {/* Existing Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">

              {/* Subject accuracy */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                  Subject-wise Accuracy
                </h3>

                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={subjectAccuracyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" domain={[0, 100]} />
                    <Tooltip />

                    <Bar
                      dataKey="accuracy"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </motion.div>

              {/* Score trend */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                  Score Trend
                </h3>

                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={recentScores}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" domain={[0, 100]} />
                    <Tooltip />

                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#6366f1"
                      strokeWidth={3}
                      dot={{ fill: '#6366f1', r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </motion.div>

              {/* Difficulty distribution */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                  Difficulty Distribution
                </h3>

                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={difficultyData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {difficultyData.map((_, index) => (
                        <Cell
                          key={index}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>

                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>

                <div className="flex flex-wrap justify-center gap-3 mt-2">
                  {difficultyData.map((d, i) => (
                    <div key={d.name} className="flex items-center gap-1.5">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{
                          backgroundColor: CHART_COLORS[i]
                        }}
                      />

                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {d.name} ({d.value})
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Radar chart */}
              {radarData.length >= 3 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5"
                >
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                    Subject Radar
                  </h3>

                  <ResponsiveContainer width="100%" height={250}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#e2e8f0" />

                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{ fontSize: 10 }}
                        stroke="#94a3b8"
                      />

                      <Radar
                        dataKey="accuracy"
                        stroke="#6366f1"
                        fill="#6366f1"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </motion.div>
              )}
            </div>

            {/* Recent Attempts */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                Recent Attempts
              </h3>

              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="text-left text-xs font-medium text-slate-500 dark:text-slate-400 pb-3 pr-4">
                        Quiz
                      </th>

                      <th className="text-left text-xs font-medium text-slate-500 dark:text-slate-400 pb-3 pr-4">
                        Subject
                      </th>

                      <th className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 pb-3 pr-4">
                        Score
                      </th>

                      <th className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 pb-3 pr-4">
                        Time
                      </th>

                      <th className="text-right text-xs font-medium text-slate-500 dark:text-slate-400 pb-3">
                        Date
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {stats.recentAttempts.map((attempt) => (
                      <tr
                        key={attempt.id}
                        className="border-b border-slate-100 dark:border-slate-700/50 last:border-0"
                      >
                        <td className="py-3 pr-4">
                          <span className="text-sm font-medium text-slate-900 dark:text-white">
                            {attempt.quizTitle}
                          </span>
                        </td>

                        <td className="py-3 pr-4">
                          <span className="text-sm text-slate-500 dark:text-slate-400">
                            {attempt.subject}
                          </span>
                        </td>

                        <td className="py-3 pr-4 text-center">
                          <span
                            className={`text-sm font-semibold ${
                              attempt.percentage >= 60
                                ? 'text-green-600 dark:text-green-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {attempt.percentage}%
                          </span>
                        </td>

                        <td className="py-3 pr-4 text-center">
                          <span className="text-sm text-slate-500 dark:text-slate-400">
                            {Math.floor(attempt.timeTaken / 60)}m{' '}
                            {attempt.timeTaken % 60}s
                          </span>
                        </td>

                        <td className="py-3 text-right">
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(attempt.date).toLocaleDateString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </>
        )}

      </div>
    </div>
  );
}
