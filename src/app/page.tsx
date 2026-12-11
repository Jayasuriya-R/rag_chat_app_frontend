'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChatTurn,
  DocItem,
  errorMessage,
  getChatHistory,
  listDocuments,
  logoutUser,
  sendChat,
  uid,
} from '@/lib/api';
import { useRequireAuth } from '@/hooks/useAuthGuard';
import DocumentPanel from '@/components/DocumentPanel';
import ChatPanel from '@/components/ChatPanel';

export default function HomePage() {
  const router = useRouter();
  const user = useRequireAuth();
  const authed = user !== null;

  const [docs, setDocs] = useState<DocItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  // Ignore history responses that arrive after the user already switched scope.
  const historyRequestId = useRef(0);

  // Old versions are hidden; failed and in-progress uploads stay visible so they can be removed.
  const visibleDocs = docs.filter((d) => d.isActive || d.status !== 'READY');

  const loadDocs = useCallback(async () => {
    try {
      setDocs(await listDocuments());
    } catch (err) {
      setError(errorMessage(err, 'Failed to load documents'));
    }
  }, []);

  useEffect(() => {
    if (authed) void loadDocs();
  }, [authed, loadDocs]);

  useEffect(() => {
    if (!authed) return;
    const requestId = ++historyRequestId.current;
    setLoadingHistory(true);
    getChatHistory(selectedDocId || undefined)
      .then((history) => {
        if (requestId === historyRequestId.current) setMessages(history);
      })
      .catch((err) => {
        if (requestId === historyRequestId.current) setError(errorMessage(err, 'Failed to load chat history'));
      })
      .finally(() => {
        if (requestId === historyRequestId.current) setLoadingHistory(false);
      });
  }, [authed, selectedDocId]);

  async function handleAsk(question: string) {
    setError('');
    setMessages((prev) => [...prev, { id: uid(), role: 'user', content: question }]);
    setAsking(true);
    try {
      const reply = await sendChat(question, selectedDocId || undefined);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setError(errorMessage(err, 'Chat failed'));
    } finally {
      setAsking(false);
    }
  }

  async function handleLogout() {
    try {
      await logoutUser();
    } catch {
      /* even if the call fails, leave; an expired cookie is rejected by the server anyway */
    }
    router.push('/login');
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-400">Loading...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">ViralLens PDF Chat</h1>
          <p className="text-xs text-slate-500">Signed in as {user.name}</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Logout
        </button>
      </header>

      <DocumentPanel
        docs={visibleDocs}
        selectedDocId={selectedDocId}
        onSelect={setSelectedDocId}
        onChanged={loadDocs}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss error" className="text-red-500 hover:text-red-700">
            ✕
          </button>
        </div>
      )}

      <ChatPanel
        messages={messages}
        loadingHistory={loadingHistory}
        asking={asking}
        hasDocuments={visibleDocs.some((d) => d.status === 'READY')}
        onAsk={handleAsk}
      />
    </main>
  );
}
