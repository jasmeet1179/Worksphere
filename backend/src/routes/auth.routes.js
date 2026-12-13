import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/auth.middleware.js';
import { signup, login, me, refresh, logout } from '../controllers/auth.controller.js';
import { updateProfile, changePassword, logoutAll } from '../controllers/account.controller.js';
import { forgotPassword, resetPassword } from '../controllers/passwordReset.controller.js';

// A3: at most 10 login/accept attempts per 15 minutes from one IP
const attemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' },
});

const router = Router();
router.post('/signup', signup);
router.post('/login', attemptLimiter, login);
router.get('/me', authenticate, me);
router.post('/refresh', refresh);
router.post('/logout-all', authenticate, logoutAll);
router.patch('/me', authenticate, updateProfile);
router.post('/change-password', authenticate, attemptLimiter, changePassword);
router.post('/forgot-password', attemptLimiter, forgotPassword);
router.post('/reset-password', attemptLimiter, resetPassword);

export default router;