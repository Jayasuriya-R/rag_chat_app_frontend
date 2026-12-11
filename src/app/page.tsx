'use client';

import { useEffect, useState, FormEvent, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChatTurn,
  DocItem,
  clearToken,
  getToken,
  isPdfFile,
  listDocuments,
  sendChat,
  uploadPdf,
} from '@/lib/api';

export default function HomePage() {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  async function loadDocs() {
    try {
      const items = await listDocuments();
      setDocs(items);
      if (items.length > 0 && !selectedDocId) {
        setSelectedDocId(items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    }
  }

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    loadDocs();
  }, [router]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError('');
    const picked = e.target.files?.[0] ?? null;
    if (!picked) {
      setFile(null);
      return;
    }
    if (!isPdfFile(picked)) {
      e.target.value = '';
      setFile(null);
      setError('Strict PDF only: please select a .pdf file.');
      return;
    }
    setFile(picked);
  }

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      await uploadPdf(file);
      setFile(null);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setError('');

    const userMsg: ChatTurn = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question.trim(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setAsking(true);

    try {
      const reply = await sendChat(userMsg.content, selectedDocId || undefined);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat failed');
    } finally {
      setAsking(false);
    }
  }

  function handleLogout() {
    clearToken();
    router.push('/login');
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">ViralLens PDF Chat</h1>
          <p className="text-xs text-slate-500">Strict PDF upload & grounded Q&A</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Logout
        </button>
      </header>

      {/* Strict PDF Upload */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Upload PDF Only</h2>
        <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="block text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
          />
          <button
            type="submit"
            disabled={!file || uploading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Upload PDF'}
          </button>
        </form>

        {/* Active Document Selector */}
        <div className="mt-4 flex items-center gap-2.5 text-sm">
          <label htmlFor="doc-select" className="font-medium text-slate-700">
            Chat Scope:
          </label>
          <select
            id="doc-select"
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Documents</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fileName} (v{d.version})
              </option>
            ))}
          </select>
        </div>
      </section>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Chat Box */}
      <section className="flex h-[440px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <p className="pt-12 text-center text-sm text-slate-400">
              Upload a PDF and ask a question to get started.
            </p>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'ml-auto max-w-[80%] bg-blue-600 text-white'
                  : 'mr-auto max-w-[85%] bg-slate-100 text-slate-900'
              }`}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 border-t border-slate-200 pt-1.5 text-xs text-slate-600">
                  Sources:{' '}
                  {m.citations
                    .map((c) => `[${c.sourceNumber}] ${c.fileName} p.${c.page}`)
                    .join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAsk} className="mt-3 flex gap-2 border-t border-slate-200 pt-3">
          <input
            type="text"
            placeholder="Ask about your PDF..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {asking ? 'Thinking...' : 'Send'}
          </button>
        </form>
      </section>
    </main>
  );
}
