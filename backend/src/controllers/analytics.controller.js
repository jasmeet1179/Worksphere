import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { Task } from '../models/task.model.js';
import { User } from '../models/user.model.js';

const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'BLOCKED', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const DAY_MS = 24 * 60 * 60 * 1000;

export async function getAnalytics(req, res) {
  const { orgId } = req.params;
  const role = req.membership.role;

  // 1. Which projects may this person see? (same rule as the project list)
  const projectFilter = { organizationId: orgId };
  if (role !== 'ADMIN') {
    const rows = await ProjectMember.find({ organizationId: orgId, userId: req.user._id }).select('projectId');
    projectFilter._id = { $in: rows.map((r) => r.projectId) };
  }
  const projects = await Project.find(projectFilter)
    .select('name status priority progress endDate')
    .lean();
  const projectIds = projects.map((p) => p._id);

  // 2. All tasks of those projects
  const tasks = await Task.find({ organizationId: orgId, projectId: { $in: projectIds } })
    .select('status priority assigneeId dueDate createdAt completedAt')
    .lean();

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  // a task is overdue when it is not done and its due date is before today
  const isOverdue = (t) => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < startOfToday;

  // 3. Project numbers
  const countProjects = (status) => projects.filter((p) => p.status === status).length;
  const projectStats = {
    total: projects.length,
    active: countProjects('ACTIVE'),
    completed: countProjects('COMPLETED'),
    planning: countProjects('PLANNING'),
    onHold: countProjects('ON_HOLD'),
    archived: countProjects('ARCHIVED'),
  };

  // 4. Task numbers
  const completed = tasks.filter((t) => t.status === 'DONE').length;
  const taskStats = {
    total: tasks.length,
    completed,
    pending: tasks.length - completed,
    overdue: tasks.filter(isOverdue).length,
  };

  // 5. Distribution by status and by priority (zeros included, so charts always have every bar)
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
  for (const t of tasks) {
    byStatus[t.status] += 1;
    byPriority[t.priority] += 1;
  }

  // 6. Completion percentage and days left for each project
  const projectProgress = projects.map((p) => ({
    id: p._id,
    name: p.name,
    status: p.status,
    progress: p.progress,
    daysLeft: p.endDate ? Math.ceil((new Date(p.endDate) - now) / DAY_MS) : null,
  }));

  // 7. Statistics per member
  const perUser = new Map();
  for (const t of tasks) {
    if (!t.assigneeId) continue;
    const key = String(t.assigneeId);
    if (!perUser.has(key)) perUser.set(key, { assigned: 0, completed: 0, overdue: 0, totalMs: 0, timed: 0 });
    const s = perUser.get(key);
    s.assigned += 1;
    if (t.status === 'DONE') {
      s.completed += 1;
      if (t.completedAt) {
        s.totalMs += new Date(t.completedAt) - new Date(t.createdAt);
        s.timed += 1;
      }
    }
    if (isOverdue(t)) s.overdue += 1;
  }

  // a MEMBER only sees their own row
  if (role === 'MEMBER') {
    const mine = perUser.get(String(req.user._id));
    perUser.clear();
    if (mine) perUser.set(String(req.user._id), mine);
  }

  const users = await User.find({ _id: { $in: [...perUser.keys()] } }).select('name email').lean();
  const members = users
    .map((u) => {
      const s = perUser.get(String(u._id));
      return {
        userId: u._id,
        name: u.name,
        email: u.email,
        assigned: s.assigned,
        completed: s.completed,
        overdue: s.overdue,
        // average hours from creating a task to completing it (only tasks that have a completedAt)
        avgCompletionHours: s.timed ? Math.round((s.totalMs / s.timed / 3600000) * 10) / 10 : null,
      };
    })
    .sort((a, b) => b.assigned - a.assigned);

  res.json({
    success: true,
    data: { projects: projectStats, tasks: taskStats, byStatus, byPriority, projectProgress, members },
  });
}