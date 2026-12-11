const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface DocItem {
  id: string;
  fileName: string;
  version: number;
  status: string;
  pageCount: number;
  chunkCount: number;
}

export interface CitationItem {
  sourceNumber: number;
  documentId: string;
  fileName: string;
  page: number;
  excerpt: string;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: CitationItem[] | null;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export function setToken(token: string) {
  localStorage.setItem('token', token);
}

export function clearToken() {
  localStorage.removeItem('token');
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);

  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function loginUser(email: string, password: string) {
  const data = await request<{
    token?: string;
    accessToken?: string;
    data?: { token?: string; accessToken?: string };
  }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  const token =
    data.token ?? data.accessToken ?? data.data?.token ?? data.data?.accessToken;
  if (!token) throw new Error('No token returned by server');
  setToken(token);
}

export async function signupUser(name: string, email: string, password: string) {
  const data = await request<{
    token?: string;
    accessToken?: string;
    data?: { token?: string; accessToken?: string };
  }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  const token =
    data.token ?? data.accessToken ?? data.data?.token ?? data.data?.accessToken;
  if (token) setToken(token);
}

export async function listDocuments(): Promise<DocItem[]> {
  const data = await request<{ documents?: DocItem[]; data?: DocItem[] }>('/api/v1/documents');
  return data.documents ?? data.data ?? [];
}

export async function uploadPdf(file: File): Promise<void> {
  if (!isPdfFile(file)) {
    throw new Error('Only PDF files (.pdf) are allowed.');
  }
  const formData = new FormData();
  formData.append('file', file);

  await request('/api/v1/documents/upload', {
    method: 'POST',
    body: formData,
  });
}

export async function sendChat(question: string, documentId?: string): Promise<ChatTurn> {
  const data = await request<{
    answer?: string;
    citations?: CitationItem[];
    data?: { answer?: string; citations?: CitationItem[] };
  }>('/api/v1/chat', {
    method: 'POST',
    body: JSON.stringify({
      question,
      ...(documentId ? { documentId } : {}),
    }),
  });

  const answer = data.answer ?? data.data?.answer ?? '';
  const citations = data.citations ?? data.data?.citations ?? null;

  return {
    id: crypto.randomUUID(),
    role: 'assistant',
    content: answer,
    citations,
  };
}
