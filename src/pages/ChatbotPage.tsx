import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Send, Trash2, Loader2, Check } from 'lucide-react';
import { useChatStore } from '../stores/useChatStore';
import { sendChatMessage } from '../services/gemini';

const QUICK_QUESTIONS = [
  'Analisis pengeluaran bulan ini',
  'Catat uang bulanan masuk 1,5jt hari ini',
  'Atur budget hobi 400rb bulan ini',
];

export default function ChatbotPage() {
  const { messages, isLoading, apiKey, addMessage, setLoading, clearMessages } =
    useChatStore();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || isLoading) return;

    const historySnapshot = messages;
    addMessage('user', msg);
    setInput('');
    setLoading(true);

    try {
      const reply = await sendChatMessage(msg, historySnapshot);
      addMessage('assistant', reply.text, reply.actions);
    } catch {
      addMessage('assistant', 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!apiKey) {
    return (
      <div className="page-container">
        <h1 className="page-title">Chatbot</h1>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-text-secondary mb-1">
            Masukkan Gemini API key untuk mulai chat
          </p>
          <p className="text-sm text-text-tertiary mb-5">
            API key disimpan lokal di browser kamu
          </p>
          <Link
            to="/pengaturan"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            Buka Pengaturan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Chatbot</h1>
          <p className="text-xs text-text-tertiary">
            Konsultasi keuangan dengan AI
          </p>
        </div>
        {messages.length > 0 && (
          <button
            onClick={clearMessages}
            className="flex items-center gap-1.5 text-xs text-text-tertiary hover:text-danger transition-colors"
          >
            <Trash2 size={14} />
            Hapus chat
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center">
            <p className="text-text-secondary mb-6">
              Tanya apa saja soal keuangan kamu
            </p>
            <div className="flex flex-col gap-2 w-full max-w-sm">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="rounded-md border border-border px-4 py-2.5 text-left text-sm text-text-secondary hover:bg-surface-secondary hover:text-text-primary transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-md px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-accent text-white'
                      : 'bg-surface border border-border text-text-primary'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.actions && msg.actions.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-border pt-2.5 text-xs text-text-secondary">
                      {msg.actions.map((action, idx) => (
                        <li key={idx} className="flex items-center gap-1.5">
                          <Check size={13} className="shrink-0 text-accent" />
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-3 text-sm text-text-tertiary">
                  <Loader2 size={14} className="animate-spin" />
                  Mengetik...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-border px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tulis pesan..."
            disabled={isLoading}
            className="flex-1 rounded-md border border-border bg-surface px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isLoading}
            className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
