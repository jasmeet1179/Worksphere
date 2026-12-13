import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../features/notifications/NotificationsContext.jsx';
import NotificationItem from '../features/notifications/NotificationItem.jsx';

export default function NotificationsPage() {
  const { items, unreadCount, loading, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();

  const shown = filter === 'unread' ? items.filter((n) => !n.read) : items;

  function openItem(n) {
    markRead(n.id);
    if (n.link) navigate(n.link);
  }

  const tab = (key, label) => (
    <button
      onClick={() => setFilter(key)}
      className={`px-3 py-2 text-sm font-medium ${filter === key ? 'bg-indigo-600 text-white' : 'hover:bg-slate-50'}`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-slate-500">{unreadCount} unread</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white">
            {tab('all', 'All')}
            {tab('unread', 'Unread')}
          </div>
          <button
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Mark all read
          </button>
        </div>
      </div>

      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-2">
        {loading && <p className="p-4 text-sm text-slate-500">Loading...</p>}
        {!loading && shown.length === 0 && (
          <p className="p-6 text-center text-sm text-slate-500">
            {filter === 'unread' ? 'You are all caught up.' : 'No notifications yet.'}
          </p>
        )}
        {shown.map((n) => (
          <NotificationItem key={n.id} n={n} onOpen={openItem} />
        ))}
      </div>
    </div>
  );
}