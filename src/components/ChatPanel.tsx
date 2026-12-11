'use client';

import { useEffect, useRef, useState, FormEvent, KeyboardEvent } from 'react';
import { ChatTurn, MAX_QUESTION_LENGTH } from '@/lib/api';
import MessageBubble from './MessageBubble';

interface Props {
  messages: ChatTurn[];
  loadingHistory: boolean;
  asking: boolean;
  hasDocuments: boolean;
  onAsk: (question: string) => Promise<void>;
}

export default function ChatPanel({ messages, loadingHistory, asking, hasDocuments, onAsk }: Props) {
  const [question, setQuestion] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, asking]);

  async function submit() {
    const q = question.trim();
    if (!q || asking) return;
    setQuestion('');
    await onAsk(q);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submit();
  }

  // Enter sends, Shift+Enter inserts a newline.
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  }

  return (
    <section
      className="flex h-[480px] flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-label="Chat"
    >
      <div className="flex-1 space-y-3 overflow-y-auto pr-1" role="log" aria-live="polite">
        {loadingHistory && <p className="pt-12 text-center text-sm text-slate-400">Loading conversation...</p>}

        {!loadingHistory && messages.length === 0 && (
          <p className="pt-12 text-center text-sm text-slate-400">
            {hasDocuments
              ? 'Ask a question about your documents to get started.'
              : 'Upload a PDF, then ask a question to get started.'}
          </p>
        )}

        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}

        {asking && (
          <div className="mr-auto max-w-[85%] rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-500">
            <span className="animate-pulse">Searching your documents...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex items-end gap-2 border-t border-slate-200 pt-3">
        <div className="flex-1">
          <label htmlFor="question" className="sr-only">
            Your question
          </label>
          <textarea
            id="question"
            rows={2}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder="Ask about your PDF... (Enter to send, Shift+Enter for a new line)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full resize-none rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {question.length > MAX_QUESTION_LENGTH * 0.8 && (
            <p className="mt-0.5 text-right text-[11px] text-slate-400">
              {question.length}/{MAX_QUESTION_LENGTH}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {asking ? 'Thinking...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
