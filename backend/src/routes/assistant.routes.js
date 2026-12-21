import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard, requireRole } from '../middlewares/org.middleware.js';
import { sendMessage } from '../controllers/assistant.controller.js';

// every message costs an AI call, so keep it low: 15 per minute from one IP
const assistantLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many messages. Wait a minute and try again.' },
});

const router = Router({ mergeParams: true });
router.use(authenticate, orgGuard, requireRole('ADMIN', 'MANAGER'));
router.post('/', assistantLimiter, sendMessage);

export default router;