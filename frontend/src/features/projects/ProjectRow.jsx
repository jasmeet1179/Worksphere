import { statusLabel, statusStyle, priorityStyle, daysLeftText } from './projectUi.js';
import { Link } from 'react-router-dom';

export default function ProjectRow({ project }) {
  return (
    <li className="flex flex-wrap items-center gap-3 text-sm">
        <Link to={`/projects/${project._id}`} className="w-44 truncate font-medium text-indigo-800 hover:underline">
  {project.name}
</Link>
      <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${statusStyle[project.status]}`}>
        {statusLabel[project.status]}
      </span>
      <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${priorityStyle[project.priority]}`}>
        {project.priority}
      </span>
      <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-indigo-600" style={{ width: `${project.progress}%` }} />
      </div>
      <span className="w-10 text-slate-500">{project.progress}%</span>
      <span className="w-36 text-right text-slate-500">{daysLeftText(project.endDate)}</span>
    </li>
  );
}