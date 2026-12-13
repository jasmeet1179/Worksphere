import { useEffect, useMemo, useState } from 'react';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { TaskChip, DeadlineChip } from '../features/calendar/CalendarItem.jsx';
import TaskDetailsModal from '../features/calendar/TaskDetailsModal.jsx';
import {
  todayKey, monthGrid, monthOf, weekDays, rangeFor, stepDate, titleFor, dayNumber, dayLabel, dayOfTask,
} from '../features/calendar/calendarUtils.js';

const select =
  'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200';
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const VIEWS = [
  { key: 'month', label: 'Month' },
  { key: 'week', label: 'Week' },
  { key: 'day', label: 'Day' },
];

export default function CalendarPage() {
  const { activeOrg } = useAuth();
  const orgId = activeOrg?.organizationId;
  const today = todayKey();

  const [view, setView] = useState('month');
  const [anchor, setAnchor] = useState(today); // the day the view is built around
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  const [data, setData] = useState({ tasks: [], deadlines: [], projects: [], people: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openTask, setOpenTask] = useState(null);

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    let cancelled = false; // ignore an old answer if the user already moved on
    const { from, to } = rangeFor(view, anchor);
    const params = new URLSearchParams({ from, to });
    if (projectId) params.set('projectId', projectId);
    if (assigneeId) params.set('assigneeId', assigneeId);

    setLoading(true);
    api(`/organizations/${orgId}/calendar?${params}`)
      .then((r) => {
        if (!cancelled) {
          setData(r.data);
          setError('');
        }
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));

    return () => { cancelled = true; };
  }, [orgId, view, anchor, projectId, assigneeId]);

  // group tasks and deadlines by day
  const byDay = useMemo(() => {
    const map = {};
    const slot = (k) => (map[k] ||= { tasks: [], deadlines: [] });
    data.tasks.forEach((t) => slot(dayOfTask(t.dueDate)).tasks.push(t));
    data.deadlines.forEach((d) => slot(dayOfTask(d.endDate)).deadlines.push(d));
    return map;
  }, [data]);

  const goToDay = (key) => {
    setAnchor(key);
    setView('day');
  };

  const items = (key) => byDay[key] || { tasks: [], deadlines: [] };

  function DayCell({ day, max }) {
    const { tasks, deadlines } = items(day);
    const all = [
      ...deadlines.map((d) => ({ type: 'deadline', d })),
      ...tasks.map((t) => ({ type: 'task', t })),
    ];
    const shown = max ? all.slice(0, max) : all;
    const hidden = all.length - shown.length;
    const outside = view === 'month' && monthOf(day) !== monthOf(anchor);

    return (
      <div className={`min-h-28 border-b border-r border-slate-200 p-1.5 ${outside ? 'bg-slate-50' : 'bg-white'}`}>
        <button
          onClick={() => goToDay(day)}
          className={`mb-1 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${
            day === today ? 'bg-indigo-600 text-white' : outside ? 'text-slate-400' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          {view === 'week' ? dayLabel(day) : dayNumber(day)}
        </button>
        <div className="grid gap-1">
          {shown.map((x) =>
            x.type === 'deadline' ? (
              <DeadlineChip key={`d${x.d.id}`} deadline={x.d} />
            ) : (
              <TaskChip key={x.t.id} task={x.t} today={today} onOpen={setOpenTask} />
            )
          )}
          {hidden > 0 && (
            <button onClick={() => goToDay(day)} className="text-left text-xs font-semibold text-indigo-800 hover:underline">
              +{hidden} more
            </button>
          )}
        </div>
      </div>
    );
  }

  const dayItems = items(anchor);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Calendar</h1>
        <p className="text-slate-500">Task due dates and project deadlines</p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setAnchor(stepDate(view, anchor, -1))} aria-label="Previous" className="h-10 w-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50">
            &lsaquo;
          </button>
          <button onClick={() => setAnchor(today)} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50">
            Today
          </button>
          <button onClick={() => setAnchor(stepDate(view, anchor, 1))} aria-label="Next" className="h-10 w-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50">
            &rsaquo;
          </button>
        </div>

        <h2 className="min-w-48 text-lg font-semibold">{titleFor(view, anchor)}</h2>

        <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={`px-3 py-2 text-sm font-medium ${view === v.key ? 'bg-indigo-600 text-white' : 'hover:bg-slate-50'}`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <select className={select} value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Filter by project">
            <option value="">All projects</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select className={select} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} aria-label="Filter by person">
            <option value="">Everyone</option>
            {data.people.map((p) => (
              <option key={p.userId} value={p.userId}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
      {loading && <p className="mb-2 text-sm text-slate-500">Loading...</p>}

      {view === 'month' && (
        <div className="overflow-hidden rounded-xl border-l border-t border-slate-200">
          <div className="grid grid-cols-7">
            {WEEKDAYS.map((w) => (
              <div key={w} className="border-b border-r border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-500">
                {w}
              </div>
            ))}
            {monthGrid(anchor).map((day) => (
              <DayCell key={day} day={day} max={3} />
            ))}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="overflow-x-auto rounded-xl border-l border-t border-slate-200">
          <div className="grid min-w-[56rem] grid-cols-7">
            {weekDays(anchor).map((day) => (
              <DayCell key={day} day={day} />
            ))}
          </div>
        </div>
      )}

      {view === 'day' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {dayItems.tasks.length === 0 && dayItems.deadlines.length === 0 && (
            <p className="text-slate-500">Nothing is due on this day.</p>
          )}
          <div className="grid max-w-xl gap-2">
            {dayItems.deadlines.map((d) => (
              <DeadlineChip key={d.id} deadline={d} />
            ))}
            {dayItems.tasks.map((t) => (
              <TaskChip key={t.id} task={t} today={today} onOpen={setOpenTask} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-400" /> To do</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-500" /> In progress</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-purple-500" /> Review</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" /> Blocked</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-500" /> Done</span>
        <span className="rounded bg-purple-100 px-1.5 py-0.5 font-semibold text-purple-800">Project deadline</span>
        <span className="font-medium text-red-700">Red text = overdue</span>
      </div>

      {openTask && <TaskDetailsModal task={openTask} onClose={() => setOpenTask(null)} />}
    </div>
  );
}