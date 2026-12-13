import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { Task } from '../models/task.model.js';

// GET /api/organizations/:orgId/search?q=text
export async function search(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 50) : '';
  if (q.length < 2) return res.json({ success: true, data: { projects: [], tasks: [] } });

  // the person typed plain text, so escape it before it becomes a regex
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const orgId = req.params.orgId;

  // which projects may this person see?
  const access = { organizationId: orgId };
  if (req.membership.role !== 'ADMIN') {
    const rows = await ProjectMember.find({ userId: req.user._id }).select('projectId');
    access._id = { $in: rows.map((r) => r.projectId) };
  }

  const [projects, allowedIds] = await Promise.all([
    Project.find({ ...access, name: rx }).select('name status').limit(5),
    Project.find(access).distinct('_id'),
  ]);

  // tasks are searched only inside the allowed projects
  const tasks = await Task.find({ organizationId: orgId, projectId: { $in: allowedIds }, title: rx })
    .select('title status projectId')
    .populate('projectId', 'name')
    .limit(8);

  res.json({
    success: true,
    data: {
      projects: projects.map((p) => ({ id: p._id, name: p.name, status: p.status })),
      tasks: tasks
        .filter((t) => t.projectId)
        .map((t) => ({
          id: t._id,
          title: t.title,
          status: t.status,
          projectId: t.projectId._id,
          projectName: t.projectId.name,
        })),
    },
  });
}