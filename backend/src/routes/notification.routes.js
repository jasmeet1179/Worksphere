import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard } from '../middlewares/org.middleware.js';
import { listNotifications, markRead, markAllRead } from '../controllers/notification.controller.js';

const router = Router({ mergeParams: true });
router.use(authenticate, orgGuard);
router.get('/', listNotifications);
router.post('/read-all', markAllRead);
router.patch('/:id/read', markRead);

export default router;