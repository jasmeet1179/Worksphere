import mongoose from 'mongoose';
import { Comment } from '../models/comment.model.js';
import { Task } from '../models/task.model.js';
import { notify } from '../utils/notify.js';

const MAX_TEXT = 1000;
const notFound = (res, what = 'Task') => res.status(404).json({ success: false, message: `${what} not found` });

const toDto = (c) => ({
  id: c._id,
  text: c.text,
  createdAt: c.createdAt,
  author: c.authorId ? { id: c.authorId._id, name: c.authorId.name } : { id: null, name: 'Deleted user' },
});

// the task must belong to the project the guard already approved
async function findTask(req) {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) return null;
  return Task.findOne({ _id: taskId, projectId: req.project._id });
}

// GET .../tasks/:taskId/comments
export async function listComments(req, res) {
  const task = await findTask(req);
  if (!task) return notFound(res);

  const rows = await Comment.find({ taskId: task._id }).sort({ createdAt: 1 }).limit(200).populate('authorId', 'name');
  res.json({ success: true, data: rows.map(toDto) });
}

// POST .../tasks/:taskId/comments   { text }
export async function addComment(req, res) {
  const task = await findTask(req);
  if (!task) return notFound(res);

  const { text } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ success: false, message: 'Comment cannot be empty' });
  }
  if (text.trim().length > MAX_TEXT) {
    return res.status(400).json({ success: false, message: `Comment can be at most ${MAX_TEXT} characters` });
  }

  const comment = await Comment.create({
    organizationId: req.project.organizationId,
    projectId: req.project._id,
    taskId: task._id,
    authorId: req.user._id, // always the logged-in person
    text: text.trim(),
  });
  await comment.populate('authorId', 'name');

  res.status(201).json({ success: true, data: toDto(comment) });

  // tell the assignee and the creator of the task (never the person who wrote the comment)
  const recipients = new Set([task.assigneeId, task.createdBy].filter(Boolean).map(String));
  for (const userId of recipients) {
    await notify({
      organizationId: task.organizationId,
      userId,
      actorId: req.user._id,
      type: 'TASK_COMMENT',
      message: `${req.user.name} commented on "${task.title}"`,
      link: `/projects/${req.project._id}`,
    });
  }
}

// DELETE .../tasks/:taskId/comments/:commentId
export async function deleteComment(req, res) {
  const { taskId, commentId } = req.params;
  if (!mongoose.isValidObjectId(taskId) || !mongoose.isValidObjectId(commentId)) return notFound(res, 'Comment');

  const comment = await Comment.findOne({ _id: commentId, taskId, projectId: req.project._id });
  if (!comment) return notFound(res, 'Comment');

  const isAuthor = String(comment.authorId) === String(req.user._id);
  if (!isAuthor && !req.canManage) {
    return res.status(403).json({ success: false, message: 'You can only delete your own comments' });
  }

  await comment.deleteOne();
  res.json({ success: true, message: 'Comment deleted' });
}