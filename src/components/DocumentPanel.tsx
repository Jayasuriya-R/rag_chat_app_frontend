'use client';

import { useRef, useState, FormEvent, ChangeEvent } from 'react';
import {
  DocItem,
  MAX_UPLOAD_BYTES,
  deleteDocument,
  errorMessage,
  isPdfFile,
  uploadPdf,
} from '@/lib/api';

interface Props {
  docs: DocItem[];
  selectedDocId: string;
  onSelect: (id: string) => void;
  onChanged: () => Promise<void>;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATUS_STYLES: Record<DocItem['status'], string> = {
  READY: 'bg-green-50 text-green-700',
  PROCESSING: 'bg-amber-50 text-amber-700',
  FAILED: 'bg-red-50 text-red-700',
};

export default function DocumentPanel({ docs, selectedDocId, onSelect, onChanged }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const readyDocs = docs.filter((d) => d.status === 'READY' && d.isActive);

  function resetInput() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError('');
    const picked = e.target.files?.[0] ?? null;
    if (!picked) return setFile(null);

    if (!isPdfFile(picked)) {
      resetInput();
      return setError('Please select a .pdf file.');
    }
    if (picked.size > MAX_UPLOAD_BYTES) {
      resetInput();
      return setError('This file is larger than the 25 MB limit.');
    }
    setFile(picked);
  }

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || uploading) return;
    setError('');
    setUploading(true);
    try {
      await uploadPdf(file);
      resetInput();
      await onChanged();
    } catch (err) {
      setError(errorMessage(err, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(doc: DocItem) {
    if (!window.confirm(`Permanently delete "${doc.fileName}" (v${doc.version})? This cannot be undone.`)) return;
    setError('');
    setDeletingId(doc.id);
    try {
      await deleteDocument(doc.id);
      if (selectedDocId === doc.id) onSelect('');
      await onChanged();
    } catch (err) {
      setError(errorMessage(err, 'Delete failed'));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="docs-heading">
      <h2 id="docs-heading" className="mb-3 text-sm font-semibold text-slate-900">
        Your documents
      </h2>

      <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          disabled={uploading}
          aria-label="Choose a PDF to upload"
          className="block text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
        />
        <button
          type="submit"
          disabled={!file || uploading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {uploading ? 'Indexing...' : 'Upload PDF'}
        </button>
      </form>
      <p className="mt-2 text-xs text-slate-500">
        PDF only, up to 25 MB. Uploading a file with the same name replaces the previous version.
      </p>
      {uploading && (
        <p role="status" className="mt-2 text-xs text-amber-700">
          Reading and indexing your document. Large files can take a minute, please keep this tab open.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {docs.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900" title={d.fileName}>
                  {d.fileName} <span className="font-normal text-slate-500">v{d.version}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {formatSize(d.fileSizeBytes)}
                  {d.status === 'READY' && ` · ${d.pageCount} pages · ${d.chunkCount} chunks`}
                  {d.status === 'FAILED' && d.errorMessage && ` · ${d.errorMessage}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[d.status]}`}>
                  {d.status.toLowerCase()}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(d)}
                  disabled={deletingId === d.id}
                  aria-label={`Delete ${d.fileName} version ${d.version}`}
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  {deletingId === d.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center gap-2.5 text-sm">
        <label htmlFor="doc-select" className="font-medium text-slate-700">
          Chat scope:
        </label>
        <select
          id="doc-select"
          value={selectedDocId}
          onChange={(e) => onSelect(e.target.value)}
          className="min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        >
          <option value="">All documents</option>
          {readyDocs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.fileName} (v{d.version})
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
