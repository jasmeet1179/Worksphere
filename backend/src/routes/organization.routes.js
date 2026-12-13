import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard, requireRole } from '../middlewares/org.middleware.js';
import { createMember, listMembers, deleteMember } from '../controllers/organization.controller.js';
import { updateOrganization } from '../controllers/account.controller.js';

const router = Router();
router.post('/:orgId/members', authenticate, orgGuard, requireRole('ADMIN', 'MANAGER'), createMember);
router.get('/:orgId/members', authenticate, orgGuard, requireRole('ADMIN', 'MANAGER'), listMembers);
router.patch('/:orgId', authenticate, orgGuard, requireRole('ADMIN'), updateOrganization);
router.delete('/:orgId/members/:userId', authenticate, orgGuard, requireRole('ADMIN'), deleteMember);

export default router;