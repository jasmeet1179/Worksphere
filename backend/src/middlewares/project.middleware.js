import mongoose from 'mongoose';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';

export async function projectGuard(req, res, next) {
  const { orgId, projectId } = req.params;

  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(404).json({ success: false, message: 'Project not found' });
  }

  // projectId AND organizationId: a project from another organization is never found
  const project = await Project.findOne({ _id: projectId, organizationId: orgId });
  if (!project) {
    return res.status(404).json({ success: false, message: 'Project not found' });
  }

  const role = req.membership.role;
  const isAdmin = role === 'ADMIN';

  if (!isAdmin) {
    const isProjectMember = await ProjectMember.exists({
      projectId: project._id,
      userId: req.user._id,
    });

    // 404 and not 403, so people cannot learn that a project exists
    if (!isProjectMember) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
  }

  req.project = project;
  // Anyone who gets this far and is not an admin is on the project's member list.
  // So an org MANAGER who was added to this project can manage it.
  req.canManage = isAdmin || role === 'MANAGER';
  next();
}

export function requireManage(req, res, next) {
  if (!req.canManage) {
    return res.status(403).json({ success: false, message: 'Only an admin or a manager of this project can do this' });
  }
  next();
}