import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { socket } from '../../shared/socket.js';
import { useToast } from '../../shared/ToastContext.jsx';
import { useNotifications } from '../notifications/NotificationsContext.jsx';

const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayLabel = (iso) =>
  new Date(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

export default function ProjectChat({ orgId, projectId, myId }) { 
  const toast = useToast();
  const { reload } = useNotifications();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);
  const atBottom = useRef(true); // is the person reading the newest messages?
  const prevHeight = useRef(0); // used to keep the scroll position when older messages are added on top

  const base = `/organizations/${orgId}/projects/${projectId}/messages`;

  // add messages without duplicates (a sent message arrives twice: the reply and the live event)
  const addMessages = (incoming) =>
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      return fresh.length ? [...prev, ...fresh] : prev;
    });

  // history + live updates
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setMessages([]);
    atBottom.current = true;

    api(base)
      .then((r) => {
        if (cancelled) return;
        setMessages(r.data.messages);
        setHasMore(r.data.hasMore);
        setError('');
        reload();
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));

    // the server lets us into the live room only if we belong to this project
    const join = () => socket.emit('project:join', projectId);
    join();
    socket.on('connect', join); // rooms are lost on reconnect, so join again

    const onMessage = (m) => {
      if (String(m.projectId) === String(projectId)) addMessages([m]);
    };
    socket.on('chat:message', onMessage);

    return () => {
      cancelled = true;
      socket.off('connect', join);
      socket.off('chat:message', onMessage);
      socket.emit('project:leave', projectId);
    };
  }, [base, projectId]);

  // scrolling: stay at the bottom for new messages, keep position when older ones load
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (prevHeight.current) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
      prevHeight.current = 0;
    } else if (atBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  async function loadOlder() {
    if (!messages.length) return;
    setLoadingOlder(true);
    try {
      const r = await api(`${base}?before=${encodeURIComponent(messages[0].createdAt)}`);
      prevHeight.current = listRef.current.scrollHeight;
      setMessages((prev) => [...r.data.messages, ...prev]);
      setHasMore(r.data.hasMore);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send(e) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    atBottom.current = true; // always jump down after sending
    try {
      const r = await api(base, { method: 'POST', body: { text: body } });
      addMessages([r.data]);
      setText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[32rem] flex-col rounded-xl border border-slate-200 bg-white">
      <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto p-4">
        {loading && <p className="text-sm text-slate-500">Loading messages...</p>}
        {error && <p className="text-sm text-red-700">{error}</p>}

        {hasMore && (
          <div className="mb-3 text-center">
            <button
              onClick={loadOlder}
              disabled={loadingOlder}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingOlder ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}

        {!loading && !error && messages.length === 0 && (
          <p className="mt-10 text-center text-sm text-slate-500">
            No messages yet. Say hello to your project team.
          </p>
        )}

        <div className="grid gap-2">
          {messages.map((m, i) => {
            const mine = String(m.sender.id) === String(myId);
            const newDay = i === 0 || dayLabel(messages[i - 1].createdAt) !== dayLabel(m.createdAt);
            return (
              <div key={m.id} className="grid gap-2">
                {newDay && (
                  <div className="my-1 text-center text-xs font-medium text-slate-500">{dayLabel(m.createdAt)}</div>
                )}
                <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  >
                    {!mine && <div className="mb-0.5 text-xs font-semibold text-indigo-800">{m.sender.name}</div>}
                    <div className="whitespace-pre-wrap break-words">{m.text}</div>
<div className={`mt-1 text-right text-[11px] ${mine ? 'text-white' : 'text-slate-...'}`}>                      {time(m.createdAt)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-slate-200 p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) send(e); // Enter sends, Shift+Enter makes a new line
          }}
          rows={1}
          maxLength={2000}
          placeholder="Write a message"
          aria-label="Write a message"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
        />
        <button
          disabled={sending || !text.trim()}
          className="h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          Send
        </button>
      </form>
    </div>
  );
}