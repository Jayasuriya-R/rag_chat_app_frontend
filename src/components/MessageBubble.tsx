import { ChatTurn } from '@/lib/api';

export default function MessageBubble({ message }: { message: ChatTurn }) {
  const isUser = message.role === 'user';
  const citations = message.citations ?? [];

  return (
    <div
      className={`rounded-xl px-4 py-2.5 text-sm ${
        isUser ? 'ml-auto max-w-[80%] bg-blue-600 text-white' : 'mr-auto max-w-[85%] bg-slate-100 text-slate-900'
      }`}
    >
      <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>

      {citations.length > 0 && (
        <details className="mt-2 border-t border-slate-200 pt-1.5 text-xs text-slate-600">
          <summary className="cursor-pointer select-none font-medium">
            Sources ({citations.length})
          </summary>
          <ul className="mt-1.5 space-y-2">
            {citations.map((c) => (
              <li key={`${c.sourceNumber}-${c.documentId}-${c.page}`}>
                <p className="font-medium text-slate-700">
                  [{c.sourceNumber}] {c.fileName}
                  {c.version ? ` v${c.version}` : ''} · p.{c.page}
                  {typeof c.score === 'number' && ` · ${Math.round(c.score * 100)}% match`}
                </p>
                <p className="mt-0.5 line-clamp-3 break-words text-slate-500">{c.excerpt}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
