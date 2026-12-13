export const COLUMNS = [
  { key: 'TODO', label: 'To do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In progress', dot: 'bg-blue-500' },
  { key: 'REVIEW', label: 'Review', dot: 'bg-purple-500' },
  { key: 'BLOCKED', label: 'Blocked', dot: 'bg-red-500' },
  { key: 'DONE', label: 'Done', dot: 'bg-green-500' },
];

export const priorityStyle = {
  URGENT: 'bg-red-100 text-red-800',
  HIGH: 'bg-orange-100 text-orange-800',
  MEDIUM: 'bg-blue-100 text-blue-800',
  LOW: 'bg-green-100 text-green-800',
};

export function dueText(dueDate, status) {
  if (!dueDate) return '';
  const d = new Date(dueDate);
  const label = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const overdue = status !== 'DONE' && d < new Date(new Date().toDateString());
  return overdue ? `Overdue · ${label}` : `Due ${label}`;
}