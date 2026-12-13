import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx';

const when = (iso) =>
  new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function TaskCommentsModal({ base, task, myId, canManage, onClose }) {
  const toast = useToast();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api(base)
      .then((r) => !cancelled && setComments(r.data))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [base]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [comments]);

  async function post(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const r = await api(base, { method: 'POST', body: { text: text.trim() } });
      setComments((prev) => [...prev, r.data]);
      setText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    try {
      await api(`${base}/${id}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-4">
          <div>
            <h2 className="font-semibold">Comments</h2>
            <p className="text-sm text-slate-500">{task.title}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md px-2 py-1 text-xl leading-none text-slate-500 hover:bg-slate-100">
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading && <p className="text-sm text-slate-500">Loading...</p>}
          {error && <p className="text-sm text-red-700">{error}</p>}
          {!loading && !error && comments.length === 0 && (
            <p className="text-center text-sm text-slate-500">No comments yet.</p>
          )}
          <ul className="grid gap-3">
            {comments.map((c) => {
              const canDelete = canManage || String(c.author.id) === String(myId);
              return (
                <li key={c.id} className="rounded-lg bg-slate-100 px-3 py-2 text-sm">
                  <div className="mb-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{c.author.name}</span>
                    <span>{when(c.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words">{c.text}</p>
                  {canDelete && (
                    <button onClick={() => remove(c.id)} className="mt-1 text-xs font-semibold text-red-700 hover:underline">
                      Delete
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div ref={endRef} />
        </div>

        <form onSubmit={post} className="flex items-end gap-2 border-t border-slate-200 p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder="Write a comment"
            aria-label="Write a comment"
            className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          />
          <button
            disabled={sending || !text.trim()}
            className="h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Post
          </button>
        </form>
      </div>
    </div>
  );
}