
import { create } from 'zustand';
import { QuizAttempt } from '../types';
import { loadFromStorage, saveToStorage } from '../utils/storageUtils';
import {
  addBookmark,
  getBookmarks,
  removeBookmark
} from '../services/auth';

interface AnalyticsStore {
  attempts: QuizAttempt[];
  bookmarks: string[];

  addAttempt: (attempt: QuizAttempt) => void;
  clearAttempts: () => void;

  initializeBookmarks: () => Promise<void>;
  toggleBookmark: (questionId: string) => Promise<void>;
  isBookmarked: (questionId: string) => boolean;
}

export const useAnalyticsStore = create<AnalyticsStore>((set, get) => ({
  attempts: loadFromStorage<QuizAttempt[]>('attempts', []),
  bookmarks: [],

  addAttempt: (attempt) => {
    set((state) => {
      const updated = [...state.attempts, attempt];
      saveToStorage('attempts', updated);
      return { attempts: updated };
    });
  },

  clearAttempts: () => {
    saveToStorage('attempts', []);
    set({ attempts: [] });
  },
  initializeBookmarks: async () => {
    try {
      const bookmarks = await getBookmarks();
      set({ bookmarks });
    } catch (error) {
      console.error('Unable to load bookmarks:', error);
    }
  },

  // Add or remove bookmark in MongoDB
  toggleBookmark: async (questionId) => {
    try {
      const exists = get().bookmarks.includes(questionId);

      if (exists) {
        await removeBookmark(questionId);

        set((state) => ({
          bookmarks: state.bookmarks.filter(
            (id) => id !== questionId
          )
        }));
      } else {
        await addBookmark(questionId);

        set((state) => ({
          bookmarks: [...new Set([...state.bookmarks, questionId])]
        }));
      }
    } catch (error) {
      console.error('Bookmark update failed:', error);
      throw error;
    }
  },

  isBookmarked: (questionId) => {
    return get().bookmarks.includes(questionId);
  },
}));
