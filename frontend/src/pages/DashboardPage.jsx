import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useNotifications } from '../features/notifications/NotificationsContext.jsx';
import { timeAgo } from '../features/notifications/NotificationItem.jsx';
import { COLUMNS, dueText } from '../features/tasks/taskUi.js';
import { todayKey, addDays } from '../features/calendar/calendarUtils.js';

const card = 'rounded-xl border border-slate-200 bg-white p-5';

// the chart needs real colors (the board uses Tailwind classes)
const STATUS_COLOR = {
  TODO: '#94a3b8',
  IN_PROGRESS: '#3b82f6',
  REVIEW: '#a855f7',
  BLOCKED: '#ef4444',
  DONE: '#22c55e',
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 ${className}`} />;
}

function StatCard({ label, value, hint, tone = 'text-slate-900' }) {
  return (
    <div className={card}>
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${tone}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
}

function CardTitle({ title, to, linkText = 'View all' }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="font-semibold">{title}</h2>
      {to && (
        <Link to={to} className="text-sm font-medium text-indigo-800 hover:underline">
          {linkText}
        </Link>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, activeOrg } = useAuth();
  const { items: notifications } = useNotifications();
  const orgId = activeOrg?.organizationId;

  const [tasks, setTasks] = useState(null); // null while loading
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    Promise.allSettled([api(`/organizations/${orgId}/my-tasks`), api(`/organizations/${orgId}/analytics`)]).then(
      ([mine, analytics]) => {
        if (cancelled) return;
        setTasks(mine.status === 'fulfilled' ? mine.value.data.filter((t) => t.projectId) : []);
        setStats(analytics.status === 'fulfilled' ? analytics.value.data : null);
        if (mine.status === 'rejected' && analytics.status === 'rejected') setError(mine.reason.message);
      }
    );
    return () => { cancelled = true; };
  }, [orgId]);

  const today = todayKey();
  const loading = tasks === null;
  const dayOf = (t) => String(t.dueDate).slice(0, 10);

  const open = (tasks || []).filter((t) => t.status !== 'DONE');
  const overdue = open.filter((t) => t.dueDate && dayOf(t) < today);
  const dueThisWeek = open.filter((t) => t.dueDate && dayOf(t) >= today && dayOf(t) <= addDays(today, 7));
  const dueSoon = open
    .filter((t) => t.dueDate)
    .sort((a, b) => dayOf(a).localeCompare(dayOf(b)))
    .slice(0, 6);

  const statusData = stats
    ? COLUMNS.map((c) => ({ key: c.key, name: c.label, value: stats.byStatus[c.key] || 0 }))
    : [];
  const statusTotal = statusData.reduce((sum, s) => sum + s.value, 0);
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">
          {greeting()}, {firstName}
        </h1>
        <p className="text-slate-500">
          {activeOrg?.organizationName} &middot; {activeOrg?.role}
        </p>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard label="My open tasks" value={open.length} hint="Assigned to you, not done yet" />
            <StatCard
              label="Due in 7 days"
              value={dueThisWeek.length}
              hint="Including today"
              tone={dueThisWeek.length ? 'text-amber-600' : 'text-slate-900'}
            />
            <StatCard
              label="Overdue"
              value={overdue.length}
              hint={overdue.length ? 'Needs your attention' : 'You are on track'}
              tone={overdue.length ? 'text-red-700' : 'text-slate-900'}
            />
            <StatCard
              label="Active projects"
              value={stats ? stats.projects.active : '-'}
              hint={stats ? `${stats.projects.total} in total` : 'Not available'}
            />
          </>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="grid content-start gap-5 lg:col-span-2">
          <div className={card}>
            <CardTitle title="Due soon" to="/my-tasks" />
            {loading && <Skeleton className="h-32" />}
            {!loading && dueSoon.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">Nothing with a deadline. Enjoy the calm.</p>
            )}
            <ul className="divide-y divide-slate-100">
              {dueSoon.map((t) => {
                const late = dayOf(t) < today;
                const col = COLUMNS.find((c) => c.key === t.status);
                return (
                  <li key={t._id}>
                    <Link to={`/projects/${t.projectId._id}`} className="flex items-center gap-3 py-3 hover:bg-slate-50">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${col?.dot}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{t.title}</span>
                        <span className="block truncate text-xs text-slate-500">{t.projectId.name}</span>
                      </span>
                      <span className={`shrink-0 text-xs ${late ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
                        {dueText(t.dueDate, t.status)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={card}>
            <CardTitle title="Project progress" to="/projects" />
            {loading && <Skeleton className="h-32" />}
            {!loading && (!stats || stats.projectProgress.length === 0) && (
              <p className="py-6 text-center text-sm text-slate-500">No projects yet.</p>
            )}
            <ul className="grid gap-4">
              {(stats?.projectProgress || []).slice(0, 5).map((p) => (
                <li key={p.id}>
                  <Link to={`/projects/${p.id}`} className="block">
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="truncate font-medium">{p.name}</span>
                      <span className="text-slate-500">{p.progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-indigo-600" style={{ width: `${p.progress}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid content-start gap-5">
          <div className={card}>
            <CardTitle title="Tasks by status" to="/analytics" linkText="Analytics" />
            {loading && <Skeleton className="h-48" />}
            {!loading && statusTotal === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">No tasks yet.</p>
            )}
            {statusTotal > 0 && (
              <>
                <div className="h-44" role="img" aria-label="Donut chart of tasks by status">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={75} paddingAngle={2} stroke="none">
                        {statusData.map((s) => (
                          <Cell key={s.key} fill={STATUS_COLOR[s.key]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="mt-2 grid gap-1.5 text-sm">
                  {statusData.map((s) => (
                    <li key={s.key} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLOR[s.key] }} />
                      <span className="flex-1 text-slate-600">{s.name}</span>
                      <span className="font-medium">{s.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>

      {/* full width, under everything else */}
      <div className={`${card} mt-5`}>
        <CardTitle title="Recent notifications" to="/notifications" />
        {notifications.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Nothing new.</p>}
        <ul className="grid gap-1 md:grid-cols-2">
          {notifications.slice(0, 6).map((n) => (
            <li key={n.id}>
              <Link to={n.link || '/notifications'} className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-slate-50">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-indigo-600'}`} />
                <span className="min-w-0">
                  <span className="block text-sm">{n.message}</span>
                  <span className="text-xs text-slate-500">{timeAgo(n.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}