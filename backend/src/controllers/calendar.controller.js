import mongoose from 'mongoose';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { Task } from '../models/task.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// accepts only dates written like 2026-12-15
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
const isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v);

export async function getCalendar(req, res) {
  const { orgId } = req.params;
  const { from, to, projectId, assigneeId } = req.query;
  const bad = (message) => res.status(400).json({ success: false, message });

  if (!isDay(from) || !isDay(to)) return bad('from and to must be dates like 2026-12-01');
  const start = new Date(from);
  const endExclusive = new Date(new Date(to).getTime() + DAY_MS); // includes the whole "to" day
  if (endExclusive <= start) return bad('to must not be before from');
  if (endExclusive - start > 100 * DAY_MS) return bad('The date range can be at most 100 days');
  if (projectId !== undefined && !isId(projectId)) return bad('Invalid projectId');
  if (assigneeId !== undefined && !isId(assigneeId)) return bad('Invalid assigneeId');

  // 1. Which projects may this person see? (same rule as the project list)
  const projectFilter = { organizationId: orgId };
  if (req.membership.role !== 'ADMIN') {
    const rows = await ProjectMember.find({ organizationId: orgId, userId: req.user._id }).select('projectId');
    projectFilter._id = { $in: rows.map((r) => r.projectId) };
  }
  const projects = await Project.find(projectFilter).select('name status endDate').lean();

  // 2. Apply the project filter, but only inside the projects they may see
  const visible = projectId ? projects.filter((p) => String(p._id) === projectId) : projects;
  const visibleIds = visible.map((p) => p._id);

  // 3. Tasks whose due date falls inside the range
  const taskFilter = {
    organizationId: orgId,
    projectId: { $in: visibleIds },
    dueDate: { $gte: start, $lt: endExclusive },
  };
  if (assigneeId) taskFilter.assigneeId = assigneeId;

  const tasks = await Task.find(taskFilter).populate('assigneeId', 'name').sort({ dueDate: 1 }).lean();
  const projectName = new Map(projects.map((p) => [String(p._id), p.name]));

  // 4. Project deadlines (hidden when filtering by a person, and for archived projects)
  const deadlines = assigneeId
    ? []
    : visible
        .filter((p) => p.endDate && p.status !== 'ARCHIVED' && p.endDate >= start && p.endDate < endExclusive)
        .map((p) => ({ id: p._id, name: p.name, status: p.status, endDate: p.endDate }));

  // 5. People for the filter list: everyone on the projects this person can see
  const memberRows = await ProjectMember.find({ projectId: { $in: projects.map((p) => p._id) } })
    .populate('userId', 'name')
    .lean();
  const people = new Map();
  for (const r of memberRows) {
    if (r.userId) people.set(String(r.userId._id), { userId: r.userId._id, name: r.userId.name });
  }

  res.json({
    success: true,
    data: {
      tasks: tasks.map((t) => ({
        id: t._id,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        blockedReason: t.blockedReason,
        projectId: t.projectId,
        projectName: projectName.get(String(t.projectId)) || '',
        assignee: t.assigneeId ? { userId: t.assigneeId._id, name: t.assigneeId.name } : null,
      })),
      deadlines,
      projects: projects.map((p) => ({ id: p._id, name: p.name })),
      people: [...people.values()],
    },
  });
}