import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { PasswordReset } from '../models/passwordReset.model.js';
import { sendMail } from '../utils/mailer.js';

const RESET_MINUTES = 15;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// POST /api/auth/forgot-password   body: { email }
export async function forgotPassword(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ message: 'Enter your email' });

  // The answer is always the same, so nobody can use this form to find out who has an account.
  const answer = { message: 'If this email has an account, a reset link was sent. It works for 15 minutes.' };

  const user = await User.findOne({ email, isActive: true });
  if (!user) return res.json(answer);

  // only the newest link works
  await PasswordReset.deleteMany({ userId: user._id });

  const token = crypto.randomBytes(32).toString('hex');
  await PasswordReset.create({
    userId: user._id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000),
  });

  const link = `${process.env.CLIENT_URL}/reset-password?token=${token}`;
  try {
    await sendMail({
      to: user.email,
      subject: 'Reset your WorkSphere password',
      text: `Hi ${user.name},\n\nUse this link to set a new password. It works for ${RESET_MINUTES} minutes and only once:\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password stays the same.`,
      html: `<p>Hi ${user.name},</p><p>Use this link to set a new password. It works for ${RESET_MINUTES} minutes and only once:</p><p><a href="${link}">Reset my password</a></p><p>If you did not ask for this, ignore this email. Your password stays the same.</p>`,
    });
  } catch (err) {
    console.error('Reset email failed:', err.message);
  }

  res.json(answer);
}

// POST /api/auth/reset-password   body: { token, newPassword }
export async function resetPassword(req, res) {
  const { token, newPassword } = req.body;
  if (!token || typeof token !== 'string') return res.status(400).json({ message: 'This reset link is not valid' });

  if (
    typeof newPassword !== 'string' ||
    newPassword.length < 8 ||
    !/[A-Za-z]/.test(newPassword) ||
    !/\d/.test(newPassword)
  ) {
    return res.status(400).json({ message: 'Password needs 8+ characters with a letter and a number' });
  }

  const reset = await PasswordReset.findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } });
  if (!reset) return res.status(400).json({ message: 'This link has expired or was already used. Ask for a new one.' });

  const user = await User.findById(reset.userId);
  if (!user || !user.isActive) return res.status(400).json({ message: 'This link has expired or was already used. Ask for a new one.' });

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  // the link works once, and every device is logged out
  await PasswordReset.deleteMany({ userId: user._id });
  await RefreshToken.deleteMany({ userId: user._id });

  res.json({ message: 'Password changed. You can log in now.' });
}