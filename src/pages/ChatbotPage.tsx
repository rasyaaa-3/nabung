import { useState, useRef, useEffect } from 'react';
import { Send, Trash2, Loader2, Check } from 'lucide-react';
import { useChatStore } from '../stores/useChatStore';
import { sendChatMessage } from '../services/gemini';

const QUICK_QUESTIONS = [
  'Analisis pengeluaran bulan ini',
  'Catat uang bulanan masuk 1,5jt hari ini',
  'Atur budget hobi 400rb bulan ini',
];

export default function ChatbotPage() {
  const { messages, isLoading, addMessage, setLoading, clearMessages } =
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
                  className={`max-w-[85%] rounded-lg px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-accent text-white'
                      : 'border border-border bg-surface text-text-primary'
                  }`}
                >
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {msg.actions.map((action, index) => (
                        <span
                          key={`${msg.id}-action-${index}`}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-secondary px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                        >
                          <Check size={10} className="text-accent" />
                          {action}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </p>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-3">
                  <Loader2
                    size={14}
                    className="animate-spin text-text-tertiary"
                  />
                  <span className="text-sm text-text-tertiary">
                    Memproses...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-border px-6 py-4">
        <div className="mx-auto flex max-w-2xl gap-3">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tulis pesan..."
            disabled={isLoading}
            className="flex-1 rounded-md border border-border px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isLoading}
            className="rounded-md bg-accent px-3.5 py-2.5 text-white transition-colors hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
