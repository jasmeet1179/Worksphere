import mongoose from 'mongoose';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { OrgMember } from '../models/orgMember.model.js';
import { Task } from '../models/task.model.js';
import { removeUserFromRoom } from '../socket/io.js';
import { Comment } from '../models/comment.model.js';

const STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function createProject(req, res) {
  const { name, description, startDate, endDate, status, priority } = req.body ?? {};
  const { orgId } = req.params;

  if (!name || name.trim().length < 2) {
    return res.status(400).json({ success: false, message: 'Project name must be at least 2 characters' });
  }
  if (status && !STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }
  if (priority && !PRIORITIES.includes(priority)) {
    return res.status(400).json({ success: false, message: 'Invalid priority' });
  }
  const start = startDate ? new Date(startDate) : undefined;
  const end = endDate ? new Date(endDate) : undefined;
  if ((start && isNaN(start)) || (end && isNaN(end))) {
    return res.status(400).json({ success: false, message: 'Invalid date' });
  }
  if (start && end && start > end) {
    return res.status(400).json({ success: false, message: 'Start date cannot be after end date' });
  }


  const project = await Project.create({
    organizationId: orgId,
    name: name.trim(),
    description: description?.trim(),
    startDate: start,
    endDate: end,
    status,
    priority,
    managerId: req.user._id,
  });


  try {
    // the creator and every admin of the organization are on the project from the start
    const admins = await OrgMember.find({ organizationId: orgId, role: 'ADMIN', isActive: true }).select('userId');
    const everyone = new Set([String(req.user._id), ...admins.map((a) => String(a.userId))]);
    await ProjectMember.insertMany(
      [...everyone].map((userId) => ({ organizationId: orgId, projectId: project._id, userId }))
    );
  } catch (err) {
    await ProjectMember.deleteMany({ projectId: project._id });
    await Project.deleteOne({ _id: project._id });
    throw err;
  }

  res.status(201).json({ success: true, data: project });
}

export async function listProjects(req, res) {
  const { orgId } = req.params;
  const filter = { organizationId: orgId };


  if (req.membership.role !== 'ADMIN') {
    const rows = await ProjectMember.find({ organizationId: orgId, userId: req.user._id }).select('projectId');
    filter._id = { $in: rows.map((r) => r.projectId) };
  }


  if (typeof req.query.status === 'string' && STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.q) filter.name = new RegExp(escapeRegex(String(req.query.q)), 'i');

  const projects = await Project.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data: projects });
}

export async function listProjectMembers(req, res) {
  const rows = await ProjectMember.find({ projectId: req.project._id })
    .populate('userId', 'name email')
    .sort({ createdAt: 1 });

  const roles = await OrgMember.find({
    organizationId: req.project.organizationId,
    userId: { $in: rows.map((r) => r.userId?._id).filter(Boolean) },
  }).select('userId role');
  const roleOf = new Map(roles.map((r) => [String(r.userId), r.role]));

  const data = rows
    .filter((r) => r.userId)
    .map((r) => ({
      userId: r.userId._id,
      name: r.userId.name,
      email: r.userId.email,
      role: roleOf.get(String(r.userId._id)) || 'MEMBER',
      isProjectManager: String(r.userId._id) === String(req.project.managerId),
    }));

  res.json({ success: true, data });
}

export async function addProjectMember(req, res) {
  const { userId } = req.body ?? {};

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ success: false, message: 'A valid userId is required' });
  }


  const orgMember = await OrgMember.findOne({
    organizationId: req.project.organizationId,
    userId,
    isActive: true,
  });
  if (!orgMember) {
    return res.status(400).json({ success: false, message: 'That person is not a member of this organization' });
  }
  if (orgMember.role === 'ADMIN') {
    return res.status(400).json({ success: false, message: 'Admins are already part of every project' });
  }
  try {
    await ProjectMember.create({
      organizationId: req.project.organizationId,
      projectId: req.project._id,
      userId,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Already a member of this project' });
    }
    throw err;
  }

  res.status(201).json({ success: true, message: 'Member added to project' });
}

export async function removeProjectMember(req, res) {
  const { userId } = req.params;


  if (!mongoose.isValidObjectId(userId)) {
    return res.status(404).json({ success: false, message: 'That person is not on this project' });
  }

  if (String(req.project.managerId) === String(userId)) {
    return res.status(400).json({ success: false, message: 'The project manager cannot be removed' });
  }

  const isAdmin = await OrgMember.exists({
    organizationId: req.project.organizationId,
    userId,
    role: 'ADMIN',
    isActive: true,
  });
  if (isAdmin) {
    return res.status(400).json({ success: false, message: 'An admin cannot be removed from a project' });
  }

  const result = await ProjectMember.deleteOne({ projectId: req.project._id, userId });
  if (result.deletedCount === 0) {
    return res.status(404).json({ success: false, message: 'That person is not on this project' });
  }

  await Task.updateMany({ projectId: req.project._id, assigneeId: userId }, { assigneeId: null });
  removeUserFromRoom(userId, `project:${req.project._id}`);

  res.json({ success: true, message: 'Member removed from project' });
}

export async function updateProject(req, res) {
  const { name, description, startDate, endDate, status, priority } = req.body ?? {};
  const project = req.project;
  const bad = (message) => res.status(400).json({
    success: false,
    message
  });

  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
      return bad('Project name must be 2 to 120 characters');
    }
    project.name = name.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string' || description.length > 2000) {
      return bad('Description can be at most 2000 characters');
    }
    project.description = description.trim();
  }
  if (status !== undefined) {
    if (!STATUSES.includes(status)) return bad('Invalid status');
    project.status = status; // setting ARCHIVED is how a manager archives a project
  }
  if (priority !== undefined) {
    if (!PRIORITIES.includes(priority)) return bad('Invalid priority');
    project.priority = priority;
  }
  const toDate = (v) => (v === null || v === '' ? null : new Date(v));
  if (startDate !== undefined) {
    const d = toDate(startDate);
    if (d && isNaN(d)) return bad('Invalid date');
    project.startDate = d;
  }
  if (endDate !== undefined) {
    const d = toDate(endDate);
    if (d && isNaN(d)) return bad('Invalid date');
    project.endDate = d;
  }
  if (project.startDate && project.endDate && project.startDate > project.endDate) {
    return bad('Start date cannot be after end date');
  }

  await project.save();
  res.json({
    success: true,
    data: project
  })
}

export async function deleteProject(req, res) {
  const projectId = req.project._id;

  await Task.deleteMany({ projectId });
  await ProjectMember.deleteMany({ projectId });
  await Project.deleteOne({ _id: projectId });
  await Comment.deleteMany({ projectId });
  res.json({
    success: true,
    message: 'Project deleted'
  })
}