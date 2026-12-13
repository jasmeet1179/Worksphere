import mongoose from 'mongoose';
import { OrgMember } from '../models/orgMember.model.js';

export async function orgGuard(req, res, next) {
  const { orgId } = req.params;
  if (!mongoose.isValidObjectId(orgId)) {
    return res.status(404).json({ success: false, message: 'Organization not found' });
  }
  const membership = await OrgMember.findOne({
    organizationId: orgId,
    userId: req.user._id,
    isActive: true,
  });
  
  if (!membership) {
    return res.status(404).json({ success: false, message: 'Organization not found' });
  }
  req.membership = membership;
  next();
}


export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.membership.role)) {
    return res.status(403).json({ success: false, message: 'You do not have permission to do this' });
  }
  next();
};