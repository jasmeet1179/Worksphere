import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { Organization } from '../models/organization.model.js';

const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

// PATCH /api/auth/me  - change my own name
export async function updateProfile(req, res) {
  const { name } = req.body ?? {};

  if (typeof name !== 'string') return bad(res, 'Name is required');
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 80) return bad(res, 'Name must be 2 to 80 characters');

  // only the name can change here. Email and role are never taken from the request.
  const user = await User.findByIdAndUpdate(req.user._id, { name: clean }, { new: true });

  res.json({
    success: true,
    data: { user: { id: user._id, name: user.name, email: user.email } },
  });
}

// POST /api/auth/change-password
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body ?? {};

  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return bad(res, 'Current and new password are required');
  }
  // same rule as signup
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    return bad(res, 'Password needs 8+ characters with a letter and a number');
  }
  if (newPassword.length > 72) return bad(res, 'Password must be 72 characters or fewer'); // bcrypt only reads 72
  if (newPassword === currentPassword) return bad(res, 'New password must be different from the current one');

  // passwordHash is select:false in the model, so ask for it on purpose
  const user = await User.findById(req.user._id).select('+passwordHash');
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);

  // 400 and not 401: the frontend treats 401 as "session expired" and would log the person out
  if (!ok) return bad(res, 'Current password is incorrect');

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  // Sign out every OTHER device, but keep this one logged in.
  // This device is the login "family" of the cookie it sent.
  const raw = req.cookies?.refreshToken;
  const current = raw ? await RefreshToken.findOne({ tokenHash: hashToken(raw) }) : null;
  const filter = { userId: user._id, revokedAt: null };
  if (current) filter.familyId = { $ne: current.familyId };
  await RefreshToken.updateMany(filter, { revokedAt: new Date() });

  res.json({ success: true, message: 'Password changed. Other devices were logged out.' });
}

// POST /api/auth/logout-all  - log out of every device, including this one
export async function logoutAll(req, res) {
  await RefreshToken.updateMany({ userId: req.user._id, revokedAt: null }, { revokedAt: new Date() });
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Logged out of all devices' });
}

// PATCH /api/organizations/:orgId  - admin renames the organization
export async function updateOrganization(req, res) {
  const { name } = req.body ?? {};

  if (typeof name !== 'string') return bad(res, 'Name is required');
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 80) return bad(res, 'Organization name must be 2 to 80 characters');

  // orgGuard already proved the person belongs to this org, and requireRole proved ADMIN
  const org = await Organization.findByIdAndUpdate(req.params.orgId, { name: clean }, { new: true });
  if (!org) return bad(res, 'Organization not found', 404);

  res.json({ success: true, data: { organization: { id: org._id, name: org.name } } });
}