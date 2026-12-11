const isProd = process.env.NODE_ENV === 'production';
const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL || (isProd ? '' : 'http://localhost:5000');
const API_URL = RAW_API_URL.replace(/\/+$/, '');

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // keep in sync with the backend limit
export const MAX_QUESTION_LENGTH = 2000; // keep in sync with the backend limit

export type DocumentStatus = 'PROCESSING' | 'READY' | 'FAILED';

export interface DocItem {
  id: string;
  fileName: string;
  version: number;
  status: DocumentStatus;
  isActive: boolean;
  pageCount: number;
  chunkCount: number;
  fileSizeBytes: number;
  errorMessage?: string | null;
  createdAt: string;
}

export interface CitationItem {
  sourceNumber: number;
  documentId: string;
  fileName: string;
  version?: number;
  page: number;
  score?: number;
  excerpt: string;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: CitationItem[] | null;
}

/** Error with the HTTP status and the server's request id, so failures can be traced in the backend logs. */
export class ApiError extends Error {
  status: number;
  requestId?: string;

  constructor(message: string, status = 0, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.requestId = requestId;
  }
}

export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    return err.requestId && err.status >= 500 ? `${err.message} (ref: ${err.requestId.slice(0, 8)})` : err.message;
  }
  return err instanceof Error ? err.message : fallback;
}

/** crypto.randomUUID only exists in secure contexts (https / localhost), so fall back when it is missing. */
export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

// ---------- low-level request ----------

interface RequestOptions extends RequestInit {
  /** Endpoints where a 401 is an expected answer (login, register, session check) must not trigger the "session expired" redirect. */
  publicEndpoint?: boolean;
  timeoutMs?: number;
}

interface Envelope<T> {
  success?: boolean;
  message?: string;
  requestId?: string;
  data?: T;
}

async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
  if (!API_URL && isProd) {
    throw new ApiError('The app is not configured: NEXT_PUBLIC_API_URL is missing.');
  }

  const { publicEndpoint, timeoutMs = 30000, ...fetchInit } = init;
  const headers = new Headers(fetchInit.headers);

  if (!(fetchInit.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  // Required by the backend's CSRF protection for cookie sessions on state-changing requests.
  headers.set('X-Requested-With', 'fetch');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    // credentials: 'include' makes the browser send / store the httpOnly session cookie. JavaScript never sees it.
    res = await fetch(`${API_URL}${path}`, {
      ...fetchInit,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.');
    }
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  const body = (await res.json().catch(() => ({}))) as Envelope<T>;

  if (!res.ok) {
    if (res.status === 401 && !publicEndpoint) {
      if (typeof window !== 'undefined' && !/^\/(login|signup)/.test(window.location.pathname)) {
        window.location.assign('/login?expired=1');
      }
      throw new ApiError('Your session has expired. Please log in again.', 401, body.requestId);
    }
    if (res.status === 429) {
      throw new ApiError('Too many requests. Please wait a moment and try again.', 429, body.requestId);
    }
    throw new ApiError(body.message || `Request failed (${res.status})`, res.status, body.requestId);
  }

  return body.data as T;
}

// ---------- auth ----------

export interface UserProfile {
  id: number;
  name: string;
  email: string;
}

// The server answers with the user and sets the httpOnly session cookie itself.
export async function loginUser(email: string, password: string): Promise<UserProfile> {
  const data = await request<{ user: UserProfile }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    publicEndpoint: true,
  });
  return data.user;
}

export async function signupUser(name: string, email: string, password: string): Promise<UserProfile> {
  const data = await request<{ user: UserProfile }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
    publicEndpoint: true,
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await request('/api/v1/auth/logout', { method: 'POST', publicEndpoint: true });
}

/** Returns the signed-in user, or null when there is no valid session cookie. */
export async function getCurrentUser(): Promise<UserProfile | null> {
  try {
    return await request<UserProfile>('/api/v1/auth/me', { publicEndpoint: true });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

// ---------- documents ----------

export async function listDocuments(): Promise<DocItem[]> {
  return (await request<DocItem[]>('/api/v1/documents')) ?? [];
}

export async function uploadPdf(file: File): Promise<void> {
  if (!isPdfFile(file)) throw new ApiError('Only PDF files (.pdf) are allowed.');
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError('This file is larger than the 25 MB limit.');

  const formData = new FormData();
  formData.append('file', file);

  // Indexing happens before the server responds, so large PDFs need a generous timeout.
  await request('/api/v1/documents/upload', { method: 'POST', body: formData, timeoutMs: 5 * 60 * 1000 });
}

export async function deleteDocument(id: string): Promise<void> {
  await request(`/api/v1/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------- chat ----------

interface ChatAnswer {
  messageId: string;
  answer: string;
  citations: CitationItem[];
}

export async function sendChat(question: string, documentId?: string): Promise<ChatTurn> {
  const data = await request<ChatAnswer>('/api/v1/chat', {
    method: 'POST',
    body: JSON.stringify({ question, ...(documentId ? { documentId } : {}) }),
    timeoutMs: 90000,
  });

  return {
    id: data?.messageId || uid(),
    role: 'assistant',
    content: data?.answer ?? '',
    citations: data?.citations ?? null,
  };
}

export async function getChatHistory(documentId?: string): Promise<ChatTurn[]> {
  const qs = documentId ? `?documentId=${encodeURIComponent(documentId)}` : '';
  const rows = (await request<ChatTurn[]>(`/api/v1/chat/history${qs}`)) ?? [];
  return rows.map((r) => ({ id: r.id, role: r.role, content: r.content, citations: r.citations ?? null }));
}
