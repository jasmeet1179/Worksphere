import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { orgGuard, requireRole } from '../middlewares/org.middleware.js';
import { projectGuard, requireManage } from '../middlewares/project.middleware.js';
import {
  createProject,
  listProjects,
  listProjectMembers,
  addProjectMember,
  removeProjectMember,
  updateProject,
  deleteProject,
} from '../controllers/project.controller.js';
import taskRoutes from './task.routes.js';
import messageRoutes from './message.routes.js';


const router = Router({ mergeParams: true });


router.use(authenticate, orgGuard);

router.post('/', requireRole('ADMIN', 'MANAGER'), createProject);
router.get('/', listProjects);
router.get('/:projectId/members', projectGuard, listProjectMembers);

router.post('/:projectId/members', projectGuard, requireManage, addProjectMember);
router.patch('/:projectId', projectGuard, requireManage, updateProject);

router.delete('/:projectId', projectGuard, requireRole('ADMIN'), deleteProject)
router.delete('/:projectId/members/:userId', projectGuard, requireManage, removeProjectMember);

router.use('/:projectId/tasks', projectGuard, taskRoutes);
router.use('/:projectId/messages', projectGuard, messageRoutes);

export default router;