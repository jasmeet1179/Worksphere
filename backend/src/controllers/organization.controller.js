import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/user.model.js';
import { OrgMember } from '../models/orgMember.model.js';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { Task } from '../models/task.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { Notification } from '../models/notification.model.js';
import { removeUserFromRoom, disconnectUser } from '../socket/io.js';



export async function createMember(req, res) {
  const { name, email, role, password, projectIds } = req.body ?? {};
  const { orgId } = req.params;

  if (!name || name.trim().length < 2) {
    return res.status(400).json({ success: false, message: 'Name must be at least 2 characters' });
  }
  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, message: 'A valid email is required' });
  }
  if (!['MANAGER', 'MEMBER'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be MANAGER or MEMBER' });
  }
  if (password && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
    return res.status(400).json({ success: false, message: 'Password needs 8+ characters with a letter and a number' });
  }

  let projects = [];
  if (projectIds !== undefined) {
    if (!Array.isArray(projectIds) || projectIds.length > 50 || !projectIds.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({
        success: false,
        message: 'projectIds must be a list of project ids'
      })
    }
    const wanted = [...new Set(projectIds.map(String))];
    const projectFilter = { _id: { $in: wanted }, organizationId: orgId };

    // a manager may only use projects they belong to themselves
    if (req.membership.role !== 'ADMIN') {
      const mine = await ProjectMember.find({ organizationId: orgId, userId: req.user._id }).select('projectId');
      projectFilter._id = { $in: wanted.filter((id) => mine.some((m) => String(m.projectId) === id)) };
    }

    projects = await Project.find(projectFilter).select('_id');
    if (projects.length !== wanted.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more projects were not found in this organization'
      })
    }
  }

  const cleanEmail = email.trim().toLowerCase();
  if (await User.findOne({ email: cleanEmail })) {
    return res.status(409).json({
      success: false,
      message: 'This email already has an account. Send an invitation instead.',
    });
  }

  // no password typed: generate one (letters and numbers, so it passes the same rules)
  const plainPassword = password || `${crypto.randomBytes(6).toString('hex')}Aa1`;
  const passwordHash = await bcrypt.hash(plainPassword, 12);

  const user = await User.create({ name: name.trim(), email: cleanEmail, passwordHash });
  try {
    await OrgMember.create({ organizationId: orgId, userId: user._id, role });

    if (projects.length) {
      await ProjectMember.insertMany(
        projects.map((p) => ({ organizationId: orgId, projectId: p._id, userId: user._id }))
      )
    }
  } catch (err) {
    await ProjectMember.deleteMany({ userId: user._id });
    await OrgMember.deleteOne({ organizationId: orgId, userId: user._id });
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  res.status(201).json({
    success: true,
    data: {
      user: { id: user._id, name: user.name, email: user.email },
      role,
      projectCount: projects.length,
      temporaryPassword: plainPassword, // shown only now, give it to the person
    },
  });
}

export async function listMembers(req, res) {
  const rows = await OrgMember.find({ organizationId: req.params.orgId }).populate('userId', 'name email');
  res.json({
    success: true,
    data: rows
      .filter((r) => r.userId)
      .map((r) => ({
        memberId: r._id,
        userId: r.userId._id,
        name: r.userId.name,
        email: r.userId.email,
        role: r.role,
        isActive: r.isActive,
      })),
  });
}

// DELETE /api/organizations/:orgId/members/:userId   (admin only)
export async function deleteMember(req, res) {
  const { orgId, userId } = req.params;
  const bad = (message, status = 400) => res.status(status).json({ success: false, message });

  if (!mongoose.isValidObjectId(userId)) return bad('Member not found', 404);
  if (String(userId) === String(req.user._id)) return bad('You cannot remove yourself');

  // the person must belong to THIS organization
  const membership = await OrgMember.findOne({ organizationId: orgId, userId });
  if (!membership) return bad('Member not found', 404);
  if (membership.role === 'ADMIN') return bad('An admin cannot be removed here');

  // remember their projects first, so we can close their live chat rooms afterwards
  const projectRows = await ProjectMember.find({ organizationId: orgId, userId }).select('projectId');

  await Task.updateMany({ organizationId: orgId, assigneeId: userId }, { assigneeId: null });
  await ProjectMember.deleteMany({ organizationId: orgId, userId });
  // a project must never be left with a manager who no longer exists
  await Project.updateMany({ organizationId: orgId, managerId: userId }, { managerId: req.user._id });
  await Notification.deleteMany({ organizationId: orgId, userId });
  await OrgMember.deleteOne({ _id: membership._id });

  for (const row of projectRows) removeUserFromRoom(userId, `project:${row.projectId}`);

  // no other organization left? then the account itself goes
  const stillMember = await OrgMember.exists({ userId });
  let accountDeleted = false;
  if (!stillMember) {
    await RefreshToken.deleteMany({ userId });
    await User.deleteOne({ _id: userId });
    disconnectUser(userId);
    accountDeleted = true;
  }

  res.json({
    success: true,
    message: accountDeleted ? 'Member and account deleted' : 'Member removed from this organization',
    data: { accountDeleted },
  });
}