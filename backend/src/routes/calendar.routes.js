import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard } from '../middlewares/org.middleware.js';
import { getCalendar } from '../controllers/calendar.controller.js';

const router = Router({ mergeParams: true });

router.use(authenticate, orgGuard);
router.get('/', getCalendar);

export default router;