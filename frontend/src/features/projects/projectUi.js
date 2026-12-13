export const statusLabel = {
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
};

export const statusStyle = {
  PLANNING: 'bg-green-100 text-green-800',
  ACTIVE: 'bg-blue-100 text-blue-800',
  ON_HOLD: 'bg-amber-100 text-amber-800',
  COMPLETED: 'bg-slate-200 text-slate-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
};

export const priorityStyle = {
  URGENT: 'bg-red-100 text-red-800',
  HIGH: 'bg-orange-100 text-orange-800',
  MEDIUM: 'bg-blue-100 text-blue-800',
  LOW: 'bg-green-100 text-green-800',
};

export function daysLeftText(endDate) {
  if (!endDate) return 'No end date';
  const days = Math.ceil((new Date(endDate) - Date.now()) / 86400000);
  if (days > 1) return `${days} days left`;
  if (days === 1 || days === 0) return 'Due today or tomorrow';
  return `Overdue by ${Math.abs(days)} days`;
}