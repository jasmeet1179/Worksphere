export function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationItem({ n, onOpen }) {
  return (
    <button
      onClick={() => onOpen(n)}
      className={`relative flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 ${
        n.read ? '' : 'bg-indigo-50'
      }`}
    >
      {!n.read && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-indigo-600" />}
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'animate-pulse bg-indigo-600'}`}
      />
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${n.read ? 'text-slate-600' : 'font-medium text-slate-900'}`}>
          {n.message}
        </span>
        <span className="text-xs text-slate-500">{timeAgo(n.createdAt)}</span>
      </span>
    </button>
  );
}