import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard } from '../middlewares/org.middleware.js';
import { getAnalytics } from '../controllers/analytics.controller.js';

const router = Router({ mergeParams: true });

router.use(authenticate, orgGuard);
router.get('/', getAnalytics);

export default router;