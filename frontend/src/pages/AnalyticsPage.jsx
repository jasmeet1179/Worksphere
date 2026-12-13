import { useEffect, useState } from 'react';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { COLUMNS } from '../features/tasks/taskUi.js';
import { statusLabel, statusStyle } from '../features/projects/projectUi.js';
import TeamWorkloadChart from '../features/analytics/TeamWorkloadChart.jsx';

const card = 'rounded-xl border border-slate-200 bg-white p-5';

const priorityBars = [
  { key: 'LOW', label: 'Low', color: 'bg-green-500' },
  { key: 'MEDIUM', label: 'Medium', color: 'bg-blue-500' },
  { key: 'HIGH', label: 'High', color: 'bg-orange-500' },
  { key: 'URGENT', label: 'Urgent', color: 'bg-red-500' },
];

function StatCard({ label, value, danger = false }) {
  return (
    <div className={card}>
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${danger && value > 0 ? 'text-red-700' : ''}`}>{value}</div>
    </div>
  );
}

// A list of horizontal bars. Each bar is as wide as its value compared to the biggest value.
function BarList({ title, items }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    
    <div className={card}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      <div className="grid gap-3">
        {items.map((i) => (
          <div key={i.label} className="flex items-center gap-3 text-sm">
            <span className="w-24 shrink-0 text-slate-600">{i.label}</span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${i.color}`} style={{ width: `${(i.value / max) * 100}%` }} />
            </div>
            <span className="w-8 text-right font-medium">{i.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function daysLeftText(days) {
  if (days === null) return 'No end date';
  if (days > 1) return `${days} days left`;
  if (days >= 0) return 'Due today or tomorrow';
  return `Overdue by ${Math.abs(days)} days`;
}

function hoursText(h) {
  if (h === null) return '-';
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${h} h`;
  return `${(h / 24).toFixed(1)} days`;
}

export default function AnalyticsPage() {
  const { activeOrg } = useAuth();
  const orgId = activeOrg?.organizationId;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    api(`/organizations/${orgId}/analytics`)
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [orgId]);

  if (loading) return <p className="text-slate-500">Loading analytics...</p>;
  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return null;

  const empty = data.projects.total === 0;

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-slate-500">
          {activeOrg.role === 'ADMIN' ? 'Numbers for every project in your organization' : 'Numbers for the projects you belong to'}
        </p>
      </div>

      {empty && (
        <div className={`${card} text-slate-500`}>No data yet. Create a project and some tasks, and the numbers appear here.</div>
      )}

      {!empty && (
        <>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Projects</h2>
          <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
            <StatCard label="Total projects" value={data.projects.total} />
            <StatCard label="Active" value={data.projects.active} />
            <StatCard label="Completed" value={data.projects.completed} />
          </div>

          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Tasks</h2>
          <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total tasks" value={data.tasks.total} />
            <StatCard label="Completed" value={data.tasks.completed} />
            <StatCard label="Pending" value={data.tasks.pending} />
            <StatCard label="Overdue" value={data.tasks.overdue} danger />
          </div>

          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <BarList
              title="Tasks by status"
              items={COLUMNS.map((c) => ({ label: c.label, value: data.byStatus[c.key], color: c.dot }))}
            />
            <BarList
              title="Tasks by priority"
              items={priorityBars.map((p) => ({ label: p.label, value: data.byPriority[p.key], color: p.color }))}
            />
          </div>

          <div className={`${card} mb-5`}>
            <h2 className="mb-4 font-semibold">Project completion</h2>
            <ul className="grid gap-4">
              {data.projectProgress.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="w-44 truncate font-medium">{p.name}</span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${statusStyle[p.status]}`}>
                    {statusLabel[p.status]}
                  </span>
                  <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full bg-indigo-600" style={{ width: `${p.progress}%` }} />
                  </div>
                  <span className="w-10 text-slate-500">{p.progress}%</span>
                  <span className="w-36 text-right text-slate-500">{daysLeftText(p.daysLeft)}</span>
                </li>
              ))}
            </ul>
          </div>
                    {data.members.length > 0 && (
            <div className="mb-5">
              <TeamWorkloadChart
                members={data.members}
                title={activeOrg.role === 'MEMBER' ? 'My workload' : 'Team workload'}
              />
            </div>
          )}
          <div className={card}>
            <h2 className="mb-4 font-semibold">{activeOrg.role === 'MEMBER' ? 'My statistics' : 'Member statistics'}</h2>
            {data.members.length === 0 ? (
              <p className="text-slate-500">No tasks are assigned yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Member</th>
                      <th className="py-2 pr-4 font-medium">Assigned</th>
                      <th className="py-2 pr-4 font-medium">Completed</th>
                      <th className="py-2 pr-4 font-medium">Overdue</th>
                      <th className="py-2 font-medium">Avg completion time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.members.map((m) => (
                      <tr key={m.userId} className="border-b border-slate-100">
                        <td className="py-3 pr-4">
                          <div className="font-medium">{m.name}</div>
                          <div className="text-xs text-slate-500">{m.email}</div>
                        </td>
                        <td className="py-3 pr-4">{m.assigned}</td>
                        <td className="py-3 pr-4">{m.completed}</td>
                        <td className={`py-3 pr-4 ${m.overdue > 0 ? 'font-semibold text-red-700' : ''}`}>{m.overdue}</td>
                        <td className="py-3">{hoursText(m.avgCompletionHours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}