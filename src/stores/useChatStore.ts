import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage } from '../types';
import { generateId } from '../utils/format';

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  apiKey: string;
  addMessage: (
    role: ChatMessage['role'],
    content: string,
    actions?: string[]
  ) => void;
  setLoading: (loading: boolean) => void;
  setApiKey: (key: string) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      isLoading: false,
      apiKey: '',

      addMessage: (role, content, actions) => {
        const msg: ChatMessage = {
          id: generateId(),
          role,
          content,
          ...(actions && actions.length > 0 ? { actions } : {}),
          timestamp: Date.now(),
        };
        set((state) => ({
          messages: [...state.messages, msg],
        }));
      },

      setLoading: (isLoading) => set({ isLoading }),
      setApiKey: (apiKey) => set({ apiKey }),
      clearMessages: () => set({ messages: [] }),
    }),
    {
      name: 'nabung-chat',
      partialize: (state) => ({
        messages: state.messages,
        apiKey: state.apiKey,
      }),
    }
  )
);
