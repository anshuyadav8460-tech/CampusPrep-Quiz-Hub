
import { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';

import { quizConfigs } from '../data/quizConfigs';
import { questions } from '../data/questions';
import { SubjectCard } from '../components/SubjectCard';
import { getDifficultyColor } from '../utils/quizUtils';
import { getQuizAttempts } from '../services/auth';

import {
  Zap,
  Code2,
  Filter,
  BookOpen,
  Target,
  Brain,
  Trophy,
  CheckCircle,
  XCircle,
  BarChart3
} from 'lucide-react';

const difficultyFilters = ['All', 'Easy', 'Medium', 'Hard'];

interface QuestionResult {
  questionId: string;
  topic: string;
  difficulty: string;
  isCorrect: boolean;
  isAnswered: boolean;
}

interface DSAAttempt {
  subject: string;
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  unanswered: number;
  percentage: number;
  questionResults?: QuestionResult[];
}

export function DSAPage() {
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');

  const [attempts, setAttempts] = useState<DSAAttempt[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  // Load DSA quiz attempts from MongoDB
  useEffect(() => {
    let isMounted = true;

    const loadAnalytics = async () => {
      try {
        const data = await getQuizAttempts();

        if (isMounted && Array.isArray(data)) {
          const dsaAttempts = data.filter(
            (attempt: DSAAttempt) => attempt.subject === 'DSA'
          );

          setAttempts(dsaAttempts);
        }
      } catch (error) {
        console.error('Unable to load DSA analytics:', error);
      } finally {
        if (isMounted) {
          setAnalyticsLoading(false);
        }
      }
    };

    loadAnalytics();

    return () => {
      isMounted = false;
    };
  }, []);

  const dsaConfigs = quizConfigs.filter(
    (c) => c.subject === 'DSA'
  );

  const allDSAQuestions = useMemo(() => {
    return questions.filter((q) => q.subject === 'DSA');
  }, []);

  // Filter questions
  const dsaQuestions = useMemo(() => {
    return allDSAQuestions.filter((q) => {
      if (selectedTopic !== 'All' && q.topic !== selectedTopic) {
        return false;
      }

      if (
        selectedDifficulty !== 'All' &&
        q.difficulty !== selectedDifficulty
      ) {
        return false;
      }

      return true;
    });
  }, [allDSAQuestions, selectedTopic, selectedDifficulty]);

  // Static topic question counts
  const topicStats = useMemo(() => {
    const stats = new Map<
      string,
      { total: number; easy: number; medium: number; hard: number }
    >();

    allDSAQuestions.forEach((q) => {
      const existing = stats.get(q.topic) || {
        total: 0,
        easy: 0,
        medium: 0,
        hard: 0
      };

      existing.total++;

      if (q.difficulty === 'Easy') existing.easy++;
      if (q.difficulty === 'Medium') existing.medium++;
      if (q.difficulty === 'Hard') existing.hard++;

      stats.set(q.topic, existing);
    });

    return stats;
  }, [allDSAQuestions]);

  // Overall analytics
  const analytics = useMemo(() => {
    const totalQuestions = attempts.reduce(
      (sum, a) => sum + (a.totalQuestions || 0),
      0
    );

    const correct = attempts.reduce(
      (sum, a) => sum + (a.correctAnswers || 0),
      0
    );

    const wrong = attempts.reduce(
      (sum, a) => sum + (a.wrongAnswers || 0),
      0
    );

    const unanswered = attempts.reduce(
      (sum, a) => sum + (a.unanswered || 0),
      0
    );

    const accuracy = totalQuestions > 0
      ? Math.round((correct / totalQuestions) * 100)
      : 0;

    return {
      totalQuizzes: attempts.length,
      totalQuestions,
      correct,
      wrong,
      unanswered,
      accuracy
    };
  }, [attempts]);

  // Topic-wise performance from saved questionResults
  const topicPerformance = useMemo(() => {
    const stats = new Map<
      string,
      { total: number; correct: number; wrong: number }
    >();

    attempts.forEach((attempt) => {
      (attempt.questionResults || []).forEach((result) => {
        const topic = result.topic || 'General';

        const existing = stats.get(topic) || {
          total: 0,
          correct: 0,
          wrong: 0
        };

        existing.total++;

        if (result.isAnswered) {
          if (result.isCorrect) {
            existing.correct++;
          } else {
            existing.wrong++;
          }
        }

        stats.set(topic, existing);
      });
    });

    return Array.from(stats.entries())
      .map(([topic, data]) => ({
        topic,
        ...data,
        accuracy: data.total > 0
          ? Math.round((data.correct / data.total) * 100)
          : 0
      }))
      .sort((a, b) => b.total - a.total);
  }, [attempts]);

  // Difficulty-wise performance
  const difficultyPerformance = useMemo(() => {
    const stats = {
      Easy: { total: 0, correct: 0 },
      Medium: { total: 0, correct: 0 },
      Hard: { total: 0, correct: 0 }
    };

    attempts.forEach((attempt) => {
      (attempt.questionResults || []).forEach((result) => {
        const difficulty = result.difficulty as keyof typeof stats;

        if (stats[difficulty]) {
          stats[difficulty].total++;

          if (result.isCorrect) {
            stats[difficulty].correct++;
          }
        }
      });
    });

    return stats;
  }, [attempts]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              DSA Mastery Mode
            </h1>
          </div>

          <p className="text-slate-500 dark:text-slate-400 ml-[52px]">
            Deep dive into Data Structures & Algorithms with performance analytics.
          </p>
        </motion.div>

        {/* Performance Overview */}
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          Your DSA Performance
        </h3>

        {analyticsLoading ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 mb-8 text-center text-slate-500">
            Loading your DSA analytics...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">

              {[
                {
                  icon: Trophy,
                  label: 'Quizzes Attempted',
                  value: analytics.totalQuizzes,
                  color: 'text-violet-500'
                },
                {
                  icon: BookOpen,
                  label: 'Questions Attempted',
                  value: analytics.totalQuestions,
                  color: 'text-blue-500'
                },
                {
                  icon: Target,
                  label: 'Overall Accuracy',
                  value: `${analytics.accuracy}%`,
                  color: 'text-green-500'
                },
                {
                  icon: CheckCircle,
                  label: 'Correct Answers',
                  value: analytics.correct,
                  color: 'text-green-500'
                },
                {
                  icon: XCircle,
                  label: 'Wrong Answers',
                  value: analytics.wrong,
                  color: 'text-red-500'
                },
                {
                  icon: Brain,
                  label: 'Unanswered',
                  value: analytics.unanswered,
                  color: 'text-amber-500'
                }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-4"
                >
                  <stat.icon className={`w-5 h-5 ${stat.color} mb-2`} />

                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {stat.value}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </div>
                </div>
              ))}

            </div>

            {/* Topic-wise Analytics */}
            <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8">

              <div className="flex items-center gap-2 mb-5">
                <BarChart3 className="w-5 h-5 text-violet-500" />

                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Topic-wise Performance
                </h3>
              </div>

              {topicPerformance.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No topic-wise performance data available yet. Complete a new DSA quiz to see your topic analytics.
                </p>
              ) : (
                <div className="space-y-5">
                  {topicPerformance.map((item) => (
                    <div key={item.topic}>

                      <div className="flex justify-between items-center mb-2 gap-3">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          {item.topic}
                        </span>

                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {item.correct}/{item.total} correct · {item.accuracy}%
                        </span>
                      </div>

                      <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full transition-all"
                          style={{ width: `${item.accuracy}%` }}
                        />
                      </div>

                    </div>
                  ))}
                </div>
              )}

            </div>

            {/* Difficulty Performance */}
            <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8">

              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-5">
                Difficulty-wise Performance
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(['Easy', 'Medium', 'Hard'] as const).map((level) => {
                  const data = difficultyPerformance[level];

                  const accuracy = data.total > 0
                    ? Math.round((data.correct / data.total) * 100)
                    : 0;

                  return (
                    <div
                      key={level}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-4"
                    >
                      <span className={`text-xs px-2 py-1 rounded-full ${getDifficultyColor(level)}`}>
                        {level}
                      </span>

                      <div className="text-xl font-bold text-slate-900 dark:text-white mt-3">
                        {accuracy}%
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {data.correct} correct out of {data.total}
                      </p>
                    </div>
                  );
                })}
              </div>

            </div>
          </>
        )}

        {/* Static Question Stats */}
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          DSA Question Library
        </h3>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8"
        >
          {[
            {
              icon: Code2,
              label: 'Total Questions',
              value: allDSAQuestions.length,
              color: 'text-blue-500'
            },
            {
              icon: BookOpen,
              label: 'Topics',
              value: topicStats.size,
              color: 'text-violet-500'
            },
            {
              icon: Target,
              label: 'With Complexity',
              value: allDSAQuestions.filter((q) => q.timeComplexity).length,
              color: 'text-green-500'
            },
            {
              icon: Brain,
              label: 'With Hints',
              value: allDSAQuestions.filter((q) => q.hint).length,
              color: 'text-amber-500'
            }
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-4"
            >
              <stat.icon className={`w-5 h-5 ${stat.color} mb-2`} />

              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {stat.value}
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400">
                {stat.label}
              </div>
            </div>
          ))}
        </motion.div>

        {/* Topic Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 mb-8"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            Topic Breakdown
          </h3>

          <div className="flex flex-wrap gap-2">

            <button
              onClick={() => setSelectedTopic('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                selectedTopic === 'All'
                  ? 'bg-primary-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              All Topics
            </button>

            {Array.from(topicStats.entries()).map(([topic, stats]) => (
              <button
                key={topic}
                onClick={() => setSelectedTopic(topic)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  selectedTopic === topic
                    ? 'bg-primary-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {topic} ({stats.total})
              </button>
            ))}

          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            {difficultyFilters.map((d) => (
              <button
                key={d}
                onClick={() => setSelectedDifficulty(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  selectedDifficulty === d
                    ? 'bg-violet-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Available DSA Quizzes */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            DSA Quiz Categories
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {dsaConfigs.map((config) => (
              <SubjectCard key={config.id} config={config} />
            ))}
          </div>
        </motion.div>

        {/* Question Preview */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Questions Preview

            <span className="text-sm font-normal text-slate-500 dark:text-slate-400 ml-2">
              ({dsaQuestions.length} questions)
            </span>
          </h3>

          <div className="space-y-3">
            {dsaQuestions.slice(0, 10).map((q, index) => (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/50 p-4"
              >
                <div className="flex items-start gap-3">

                  <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xs font-bold">
                    {index + 1}
                  </span>

                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                      {q.question}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${getDifficultyColor(q.difficulty)}`}>
                        {q.difficulty}
                      </span>

                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {q.topic}
                      </span>

                      {q.timeComplexity && (
                        <span className="text-xs font-mono text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1.5 py-0.5 rounded">
                          ⏱ {q.timeComplexity}
                        </span>
                      )}
                    </div>
                  </div>

                </div>
              </motion.div>
            ))}

            {dsaQuestions.length > 10 && (
              <p className="text-center text-sm text-slate-400 py-2">
                ...and {dsaQuestions.length - 10} more questions
              </p>
            )}
          </div>
        </motion.div>

      </div>
    </div>
  );
}
