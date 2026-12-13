import mongoose from 'mongoose';
import { Task } from '../models/task.model.js';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { notify } from '../utils/notify.js';
import { OrgMember } from '../models/orgMember.model.js';

const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'BLOCKED', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUS_LABEL = { TODO: 'To do', IN_PROGRESS: 'In progress', REVIEW: 'Review', BLOCKED: 'Blocked', DONE: 'Done' };

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 2000;
const MAX_REASON = 500;

const bad = (res, message) => res.status(400).json({
  success: false,
  message
});

// Project progress

async function recalcProgress(projectId) {
  const [total, done] = await Promise.all([
    Task.countDocuments({ projectId }),
    Task.countDocuments({ projectId, status: 'DONE' }),
  ]);
  const progress = total ? Math.round((done / total) * 100) : 0;
  await Project.updateOne({ _id: projectId }, { progress });
}

export async function listTasks(req, res) {
  const filter = { projectId: req.project._id };
  if (typeof req.query.status === 'string' && STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const tasks = await Task.find(filter)
    .populate('assigneeId', 'name email')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: tasks });
}

export async function createTask(req, res) {
  if (!req.canManage) {
    return res.status(403).json({
      success: false,
      message: 'Only an admin or the project manager can create tasks'
    })
  }

  const { title, description, status, priority, assigneeId, dueDate, blockedReason } = req.body ?? {};

  if (typeof title !== 'string' || title.trim().length < 2) {
    return bad(res, 'Title must be at least 2 characters');
  }
  if (title.trim().length > MAX_TITLE) {
    return bad(res, `Title can be at most ${MAX_TITLE} characters`);
  }
  if (description !== undefined && (typeof description !== 'string' || description.length > MAX_DESCRIPTION)) {
    return bad(res, `Description can be at most ${MAX_DESCRIPTION} characters`);
  }
  if (status && !STATUSES.includes(status)) {
    return bad(res, 'Invalid status');
  }
  if (priority && !PRIORITIES.includes(priority)) {
    return bad(res, 'Invalid priority');
  }
  if (status === 'BLOCKED' && (typeof blockedReason !== 'string' || !blockedReason.trim())) {
    return bad(res, 'A blocked task needs a reason');
  }
  if (typeof blockedReason === 'string' && blockedReason.length > MAX_REASON) {
    return bad(res, `Reason can be at most ${MAX_REASON} characters`);
  }
  if (dueDate && Number.isNaN(new Date(dueDate).getTime())) {
    return bad(res, 'Invalid due date');
  }

  if (assigneeId) {
    if (!mongoose.isValidObjectId(assigneeId)) {
      return bad(res, 'Invalid assignee');
    }
    const onProject = await ProjectMember.exists({ projectId: req.project._id, userId: assigneeId });
    if (!onProject) {
      return bad(res, 'The assignee must be a member of this project');
    }
    const assigneeOrg = await OrgMember.findOne({ organizationId: req.project.organizationId, userId: assigneeId, isActive: true });
    if (assigneeOrg?.role === 'ADMIN') return bad(res, 'Tasks cannot be assigned to an admin');
  }

  const task = await Task.create({
    organizationId: req.project.organizationId,
    projectId: req.project._id,
    title: title.trim(),
    description: description?.trim(),
    status,
    priority,
    assigneeId: assigneeId || null,
    dueDate: dueDate || null,
    blockedReason: status === 'BLOCKED' ? blockedReason.trim() : '',
    completedAt: status === 'DONE' ? new Date() : null,
    createdBy: req.user._id,
  });

  await recalcProgress(req.project._id);

  // tell the assignee (nobody is notified about their own action)
  if (task.assigneeId) {
    await notify({
      organizationId: task.organizationId,
      userId: task.assigneeId,
      actorId: req.user._id,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you "${task.title}" in ${req.project.name}`,
      link: `/projects/${req.project._id}`,
    });
  }

  res.status(201).json({
    success: true,
    data: task
  });
}

export async function updateTaskStatus(req, res) {
  const { taskId } = req.params;
  const { status, blockedReason } = req.body ?? {};

  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({ success: false, message: 'Task not found' });
  }
  if (!STATUSES.includes(status)) return bad(res, 'Invalid status');
  if (status === 'BLOCKED' && (typeof blockedReason !== 'string' || !blockedReason.trim())) {
    return bad(res, 'A blocked task needs a reason');
  }
  if (typeof blockedReason === 'string' && blockedReason.length > MAX_REASON) {
    return bad(res, `Reason can be at most ${MAX_REASON} characters`);
  }

  const task = await Task.findOne({ _id: taskId, projectId: req.project._id });
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

  const isAssignee = task.assigneeId && String(task.assigneeId) === String(req.user._id);
  if (!req.canManage && !isAssignee) {
    return res.status(403).json({ success: false, message: 'Only the assignee, the project manager or an admin can change this task' });
  }
  const previousStatus = task.status;
  const wasDone = previousStatus === 'DONE';
  task.status = status;
  task.blockedReason = status === 'BLOCKED' ? blockedReason.trim() : '';
  if (status === 'DONE' && !wasDone) task.completedAt = new Date();
  if (status !== 'DONE') task.completedAt = null;
  await task.save();

  await recalcProgress(req.project._id);

  // the project manager and the assignee hear about it, except whoever made the change
  if (previousStatus !== status) {
    const recipients = new Set([req.project.managerId, task.assigneeId].filter(Boolean).map(String));
    for (const userId of recipients) {
      await notify({
        organizationId: task.organizationId,
        userId,
        actorId: req.user._id,
        type: 'TASK_STATUS_CHANGED',
        message: `${req.user.name} moved "${task.title}" to ${STATUS_LABEL[status]}`,
        link: `/projects/${req.project._id}`,
      });
    }
  }

  res.json({ success: true, data: task });
}

export async function listMyTasks(req, res) {
  const filter = { organizationId: req.params.orgId, assigneeId: req.user._id };
  if (typeof req.query.status === 'string' && STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }
  const tasks = await Task.find(filter)
    .populate('projectId', 'name managerId')
    .populate('assigneeId', 'name email')
    .sort({ dueDate: 1, createdAt: -1 });

  res.json({ success: true, data: tasks });
}

export async function updateTask(req, res) {
  if (!req.canManage) {
    return res.status(403).json({
      success: false,
      message: 'Only an admin or the project manager can edit tasks'
    })
  }
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({
      success: false,
      message: 'Task not found'
    })
  }
  const task = await Task.findOne({ _id: taskId, projectId: req.project._id });
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

  const previousAssignee = String(task.assigneeId || ''); // remembered to see if it changes

  const { title, description, priority, assigneeId, dueDate } = req.body ?? {};
  if (title !== undefined) {
    if (typeof title !== 'string' || title.trim().length < 2) return bad(res, 'Title must be at least 2 characters');
    if (title.trim().length > MAX_TITLE) return bad(res, `Title can be at most ${MAX_TITLE} characters`);
    task.title = title.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string' || description.length > MAX_DESCRIPTION) {
      return bad(res, `Description can be at most ${MAX_DESCRIPTION} characters`);
    }
    task.description = description.trim();
  }
  if (priority !== undefined) {
    if (!PRIORITIES.includes(priority)) return bad(res, 'Invalid priority');
    task.priority = priority;
  }
  if (dueDate !== undefined) {
    if (dueDate === null || dueDate === '') {
      task.dueDate = null;
    } else {
      const d = new Date(dueDate);
      if (Number.isNaN(d.getTime())) return bad(res, 'Invalid due date');
      task.dueDate = d;
    }
  }
  if (assigneeId !== undefined) {
    if (assigneeId === null || assigneeId === '') {
      task.assigneeId = null;
    } else {
      if (!mongoose.isValidObjectId(assigneeId)) return bad(res, 'Invalid assignee');
      const onProject = await ProjectMember.exists({ projectId: req.project._id, userId: assigneeId });
      if (!onProject) return bad(res, 'The assignee must be a member of this project');
      const assigneeOrg = await OrgMember.findOne({ organizationId: req.project.organizationId, userId: assigneeId, isActive: true });
      if (assigneeOrg?.role === 'ADMIN') return bad(res, 'Tasks cannot be assigned to an admin');
      task.assigneeId = assigneeId;
    }
  }
  await task.save();
  await task.populate('assigneeId', 'name email');

  // a different person was assigned, so tell them
  const newAssignee = task.assigneeId ? String(task.assigneeId._id) : '';
  if (newAssignee && newAssignee !== previousAssignee) {
    await notify({
      organizationId: task.organizationId,
      userId: newAssignee,
      actorId: req.user._id,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you "${task.title}" in ${req.project.name}`,
      link: `/projects/${req.project._id}`,
    });
  }

  res.json({
    success: true,
    data: task
  })
}

export async function deleteTask(req, res) {
  if (!req.canManage) {
    return res.status(403).json({
      success: false,
      message: 'Only an admin or the project manager can delete tasks'
    });
  }

  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(404).json({
      success: false,
      message: 'Task not found'
    });
  }

  // projectId in the query keeps the delete inside this project
  const result = await Task.deleteOne({ _id: taskId, projectId: req.project._id });
  if (result.deletedCount === 0) {
    return res.status(404).json({
      success: false,
      message: 'Task not found'
    });
  }

  await recalcProgress(req.project._id); // one task fewer, so the percentage changes
  res.json({
    success: true,
    message: 'Task deleted'
  });
}