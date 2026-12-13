import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard } from '../middlewares/org.middleware.js';
import { search } from '../controllers/search.controller.js';

const router = Router({ mergeParams: true });
router.use(authenticate, orgGuard);
router.get('/', search);

export default router;