import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';

const card = 'rounded-xl border border-slate-200 bg-white p-5';

// Each person becomes one bar split into three parts
function toRows(members) {
  return members.map((m) => ({
    name: m.name,
    Completed: m.completed,
    Overdue: m.overdue,
    'Still open': Math.max(0, m.assigned - m.completed - m.overdue),
  }));
}

export default function TeamWorkloadChart({ members, title }) {
  const rows = toRows(members);
  const height = Math.max(180, rows.length * 56 + 60); // taller when there are more people

  return (
    <div className={card}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 13 }} />
            <Tooltip cursor={{ fill: '#f1f5f9' }} />
            <Legend />
            <Bar dataKey="Completed" stackId="tasks" fill="#22c55e" />
            <Bar dataKey="Still open" stackId="tasks" fill="#94a3b8" />
            <Bar dataKey="Overdue" stackId="tasks" fill="#ef4444" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}