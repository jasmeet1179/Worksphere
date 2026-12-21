import mongoose from 'mongoose';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { OrgMember } from '../models/orgMember.model.js';
import { User } from '../models/user.model.js';
import { Task } from '../models/task.model.js';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'BLOCKED', 'DONE'];
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

// What the AI is told it may call. The AI only picks a tool and its inputs.
// Our code below runs the tool.
export const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'listProjects',
      description: 'List the projects the current user can work with. Returns id, name and status.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'listMembers',
      description: 'List the people on one project who can be given tasks. Returns id, name and role.',
      parameters: {
        type: 'object',
        properties: { projectId: { type: 'string', description: 'id from listProjects' } },
        required: ['projectId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'listTasks',
      description:
        'Find tasks the user can see. All inputs are optional filters. Use it to answer questions like what is overdue, what someone works on, or what is blocked. Returns at most 30 tasks.',
      parameters: {
        type: 'object',
        properties: {
          projectId: { type: 'string', description: 'id from listProjects. Leave out to search all projects.' },
          assigneeId: { type: 'string', description: 'id from listMembers' },
          status: { type: 'string', enum: STATUSES },
          overdueOnly: { type: 'boolean', description: 'only tasks past their due date and not done' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'projectSummary',
      description:
        'Numbers for one project: progress, tasks per status, overdue tasks and open tasks per person. Use it for summaries.',
      parameters: {
        type: 'object',
        properties: { projectId: { type: 'string', description: 'id from listProjects' } },
        required: ['projectId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'listOrgMembers',
      description:
        'List everyone in the organization who can be added to projects (names, ids and roles, never admins). Use it to find a person by name.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'proposeAddToProject',
      description:
        'Propose adding an existing person to a project. This does NOT add anyone. The user confirms first. Use ids from listProjects and listOrgMembers.',
      parameters: {
        type: 'object',
        properties: {
          projectId: { type: 'string' },
          userId: { type: 'string', description: 'id from listOrgMembers' },
        },
        required: ['projectId', 'userId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'proposeCreateMember',
      description:
        'Propose creating a new account for a person. This does NOT create anything. The user confirms in a card and sets the password there. Never ask for or pass a password.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          email: { type: 'string' },
          role: { type: 'string', enum: ['MANAGER', 'MEMBER'] },
          projectIds: { type: 'array', items: { type: 'string' }, description: 'optional, ids from listProjects' },
        },
        required: ['name', 'email', 'role'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'proposeUpdateTask',
      description:
        'Propose a change to an existing task. This does NOT change anything. The user confirms first. Find the taskId with listTasks. Send only the fields that change. Use dueDate "none" to remove the date and assigneeId "none" to remove the assignee.',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'id from listTasks' },
          title: { type: 'string' },
          description: { type: 'string' },
          priority: { type: 'string', enum: PRIORITIES },
          status: { type: 'string', enum: STATUSES },
          blockedReason: { type: 'string', description: 'required when status is BLOCKED' },
          assigneeId: { type: 'string', description: 'id from listMembers, or "none"' },
          dueDate: { type: 'string', description: 'YYYY-MM-DD, or "none"' },
        },
        required: ['taskId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'proposeTask',
      description:
        'Propose a new task. This does NOT save anything. The user must confirm first. Use ids from listProjects and listMembers.',
      parameters: {
        type: 'object',
        properties: {
          projectId: { type: 'string' },
          title: { type: 'string' },
          assigneeId: { type: 'string', description: 'optional, id from listMembers' },
          dueDate: { type: 'string', description: 'optional, format YYYY-MM-DD' },
          description: { type: 'string', description: 'optional details of the task' },
          priority: { type: 'string', enum: PRIORITIES },
        },
        required: ['projectId', 'title'],
      },
    },
  },
];

// One set of tools per request, locked to this organization and this person.
export function makeTools({ orgId, userId, role }) {
  const isAdmin = role === 'ADMIN';

  // same rule as projectGuard: admins see every project, others only their own
  async function findVisibleProject(projectId) {
    if (!mongoose.isValidObjectId(projectId)) return null;
    const project = await Project.findOne({ _id: projectId, organizationId: orgId });
    if (!project) return null;
    if (!isAdmin) {
      const member = await ProjectMember.exists({ projectId: project._id, userId });
      if (!member) return null;
    }
    return project;
  }

  async function listProjects() {
    const filter = { organizationId: orgId, status: { $ne: 'ARCHIVED' } };
    if (!isAdmin) {
      const mine = await ProjectMember.find({ organizationId: orgId, userId }).select('projectId');
      filter._id = { $in: mine.map((m) => m.projectId) };
    }
    const projects = await Project.find(filter).select('name status').limit(50);
    return projects.map((p) => ({ id: String(p._id), name: p.name, status: p.status }));
  }

  // people on the project who may receive tasks (active, and never admins)
  async function assignablePeople(projectId) {
    const rows = await ProjectMember.find({ projectId }).select('userId');
    const orgRows = await OrgMember.find({
      organizationId: orgId,
      userId: { $in: rows.map((r) => r.userId) },
      isActive: true,
      role: { $ne: 'ADMIN' },
    }).select('userId role');
    const users = await User.find({ _id: { $in: orgRows.map((o) => o.userId) } }).select('name');
    return users.map((u) => ({
      id: String(u._id),
      name: u.name,
      role: orgRows.find((o) => String(o.userId) === String(u._id)).role,
    }));
  }

  async function listMembers({ projectId }) {
    const project = await findVisibleProject(projectId);
    if (!project) return { error: 'Project not found' };
    return assignablePeople(project._id);
  }

  async function visibleProjectIds() {
    if (isAdmin) {
      const all = await Project.find({ organizationId: orgId }).select('_id');
      return all.map((p) => p._id);
    }
    const mine = await ProjectMember.find({ organizationId: orgId, userId }).select('projectId');
    return mine.map((m) => m.projectId);
  }

  async function listTasks({ projectId, assigneeId, status, overdueOnly } = {}) {
    const filter = { organizationId: orgId };

    if (projectId) {
      const project = await findVisibleProject(projectId);
      if (!project) return { error: 'Project not found' };
      filter.projectId = project._id;
    } else {
      filter.projectId = { $in: await visibleProjectIds() };
    }
    if (assigneeId) {
      if (!mongoose.isValidObjectId(assigneeId)) return { error: 'Invalid assigneeId' };
      filter.assigneeId = assigneeId;
    }
    if (status) {
      if (!STATUSES.includes(status)) return { error: 'Invalid status' };
      filter.status = status;
    }
    if (overdueOnly) {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $ne: 'DONE' };
    }

    const tasks = await Task.find(filter)
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(30)
      .populate('assigneeId', 'name')
      .populate('projectId', 'name');

    return tasks.map((t) => ({
      id: String(t._id),
      title: t.title,
      project: t.projectId?.name,
      status: t.status,
      priority: t.priority,
      assignee: t.assigneeId?.name || null,
      dueDate: day(t.dueDate),
      blockedReason: t.blockedReason || undefined,
    }));
  }

  async function projectSummary({ projectId }) {
    const project = await findVisibleProject(projectId);
    if (!project) return { error: 'Project not found' };

    const tasks = await Task.find({ projectId: project._id }).select('status assigneeId dueDate');
    const now = new Date();

    const byStatus = {};
    let overdue = 0;
    const openPerPerson = {};
    for (const t of tasks) {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
      if (t.status !== 'DONE') {
        if (t.dueDate && t.dueDate < now) overdue += 1;
        if (t.assigneeId) openPerPerson[t.assigneeId] = (openPerPerson[t.assigneeId] || 0) + 1;
      }
    }
    const people = await User.find({ _id: { $in: Object.keys(openPerPerson) } }).select('name');

    return {
      project: project.name,
      status: project.status,
      progressPercent: project.progress,
      endDate: day(project.endDate),
      totalTasks: tasks.length,
      tasksByStatus: byStatus,
      overdueTasks: overdue,
      openTasksPerPerson: people.map((u) => ({ name: u.name, openTasks: openPerPerson[String(u._id)] })),
    };
  }

  async function listOrgMembers() {
    const rows = await OrgMember.find({ organizationId: orgId, isActive: true, role: { $ne: 'ADMIN' } }).select('userId role');
    const users = await User.find({ _id: { $in: rows.map((r) => r.userId) } }).select('name');
    return users.slice(0, 100).map((u) => ({
      id: String(u._id),
      name: u.name,
      role: rows.find((r) => String(r.userId) === String(u._id)).role,
    }));
  }

  async function proposeAddToProject({ projectId, userId: personId }) {
    if (role !== 'ADMIN' && role !== 'MANAGER') return { error: 'Only admins and managers can add people to projects' };

    const project = await findVisibleProject(projectId);
    if (!project) return { error: 'Project not found' };
    if (!mongoose.isValidObjectId(personId)) return { error: 'Invalid userId. Use an id from listOrgMembers.' };

    const orgMember = await OrgMember.findOne({ organizationId: orgId, userId: personId, isActive: true });
    if (!orgMember) return { error: 'That person is not in this organization' };
    if (orgMember.role === 'ADMIN') return { error: 'Admins are already part of every project' };
    if (await ProjectMember.exists({ projectId: project._id, userId: personId })) {
      return { error: 'That person is already on this project' };
    }

    const person = await User.findById(personId).select('name');

    // nothing is added here. The frontend shows the card and the user confirms.
    return {
      proposal: {
        kind: 'add_to_project',
        projectId: String(project._id),
        projectName: project.name,
        userId: String(personId),
        personName: person.name,
        role: orgMember.role,
      },
    };
  }

  async function proposeCreateMember({ name, email, role: newRole, projectIds }) {
    if (role !== 'ADMIN' && role !== 'MANAGER') return { error: 'Only admins and managers can create accounts' };
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      return { error: 'Name must be 2 to 80 characters' };
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { error: 'That email does not look valid' };
    if (!['MANAGER', 'MEMBER'].includes(newRole)) return { error: 'Role must be MANAGER or MEMBER' };
    if (await User.exists({ email: cleanEmail })) {
      return { error: 'This email already has an account. Each email can belong to only one organization, so use a different email.' };
    }

    // a manager can only use projects they belong to (findVisibleProject applies the same rule as the app)
    const wanted = [...new Set(Array.isArray(projectIds) ? projectIds.map(String) : [])].slice(0, 20);
    const projects = [];
    for (const id of wanted) {
      const p = await findVisibleProject(id);
      if (!p) return { error: `Project ${id} not found` };
      projects.push({ id: String(p._id), name: p.name });
    }

    // nothing is created here. The password is typed in the card, never in the chat.
    return { proposal: { kind: 'create_member', name: name.trim(), email: cleanEmail, role: newRole, projects } };
  }

  async function proposeUpdateTask({ taskId, title, description, priority, status, blockedReason, assigneeId, dueDate }) {
    if (role !== 'ADMIN' && role !== 'MANAGER') return { error: 'Only admins and managers can change tasks' };
    if (!mongoose.isValidObjectId(taskId)) return { error: 'Invalid taskId. Use an id from listTasks.' };

    const task = await Task.findOne({ _id: taskId, organizationId: orgId });
    if (!task) return { error: 'Task not found' };
    const project = await findVisibleProject(task.projectId); // same project rules as everywhere
    if (!project) return { error: 'Task not found' };

    const changes = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 200) {
        return { error: 'Title must be 2 to 200 characters' };
      }
      changes.title = title.trim();
    }
    if (description !== undefined) {
      if (typeof description !== 'string' || description.length > 2000) {
        return { error: 'Description can be at most 2000 characters' };
      }
      changes.description = description.trim();
    }
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) return { error: 'Invalid priority' };
      changes.priority = priority;
    }
    if (status !== undefined) {
      if (!STATUSES.includes(status)) return { error: 'Invalid status' };
      if (status === 'BLOCKED' && (typeof blockedReason !== 'string' || !blockedReason.trim())) {
        return { error: 'A blocked task needs a reason. Ask the user for it.' };
      }
      changes.status = status;
      if (status === 'BLOCKED') changes.blockedReason = blockedReason.trim();
    }
    if (dueDate !== undefined) {
      if (dueDate === 'none') {
        changes.dueDate = null;
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(new Date(dueDate).getTime())) {
          return { error: 'dueDate must look like 2026-12-18, or "none"' };
        }
        changes.dueDate = dueDate;
      }
    }
    if (assigneeId !== undefined) {
      if (assigneeId === 'none') {
        changes.assigneeId = null;
        changes.assigneeName = null;
      } else {
        const person = (await assignablePeople(project._id)).find((p) => p.id === String(assigneeId));
        if (!person) return { error: 'That person is not on this project or cannot be given tasks' };
        changes.assigneeId = person.id;
        changes.assigneeName = person.name;
      }
    }
    if (Object.keys(changes).length === 0) return { error: 'Nothing to change. Ask the user what to change.' };

    // nothing is saved here. The frontend shows the changes and the user confirms.
    return {
      proposal: {
        kind: 'update_task',
        projectId: String(project._id),
        projectName: project.name,
        taskId: String(task._id),
        taskTitle: task.title,
        changes,
      },
    };
  }

  async function proposeTask({ projectId, title, description, assigneeId, dueDate, priority }) {
    if (role !== 'ADMIN' && role !== 'MANAGER') return { error: 'Only admins and managers can create tasks' };

    const project = await findVisibleProject(projectId);
    if (!project) return { error: 'Project not found' };

    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 200) {
      return { error: 'Title must be 2 to 200 characters' };
    }
    if (priority && !PRIORITIES.includes(priority)) return { error: 'Invalid priority' };
    if (description !== undefined && (typeof description !== 'string' || description.length > 2000)) {
      return { error: 'Description can be at most 2000 characters' };
    }
    if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(new Date(dueDate).getTime()))) {
      return { error: 'dueDate must look like 2026-12-18' };
    }

    let assigneeName = null;
    if (assigneeId) {
      const people = await assignablePeople(project._id);
      const person = people.find((p) => p.id === String(assigneeId));
      if (!person) return { error: 'That person is not on this project or cannot be given tasks' };
      assigneeName = person.name;
    }

    // nothing is saved here. The frontend shows this and the user confirms.
    return {
      proposal: {
        kind: 'task',
        projectId: String(project._id),
        projectName: project.name,
        title: title.trim(),
        description: description ? description.trim() : '',
        assigneeId: assigneeId || null,
        assigneeName,
        dueDate: dueDate || null,
        priority: priority || 'MEDIUM',
      },
    };
  }

  const handlers = { listProjects, listMembers, listTasks, projectSummary, listOrgMembers, proposeAddToProject, proposeCreateMember, proposeUpdateTask, proposeTask };

  return async function runTool(name, args) {
    const handler = handlers[name];
    if (!handler) return { error: `Unknown tool ${name}` };
    return handler(args ?? {});
  };
}