import { Router } from 'express';
import {
  listTasks,
  createTask,
  updateTaskStatus,
  updateTask,
  deleteTask,
} from '../controllers/task.controller.js';
import { listComments, addComment, deleteComment } from '../controllers/comment.controller.js';

// mergeParams so this router can see :orgId and :projectId from the parent URL
const router = Router({ mergeParams: true });

router.get('/', listTasks);
router.post('/', createTask);
router.patch('/:taskId', updateTask);
router.patch('/:taskId/status', updateTaskStatus);
router.delete('/:taskId', deleteTask);

router.get('/:taskId/comments', listComments);
router.post('/:taskId/comments', addComment);
router.delete('/:taskId/comments/:commentId', deleteComment);

export default router;