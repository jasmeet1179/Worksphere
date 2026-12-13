import { Notification } from '../models/notification.model.js';
import { emitToUser } from '../socket/io.js';

export const toDto = (n) => ({
  id: n._id,
  type: n.type,
  message: n.message,
  link: n.link,
  read: Boolean(n.readAt),
  createdAt: n.createdAt,
});

// actorId = the person who did the action. Nobody is notified about their own action.
export async function notify({ organizationId, userId, actorId, type, message, link = '' }) {
  try {
    if (actorId && String(actorId) === String(userId)) return;
    const n = await Notification.create({ organizationId, userId, type, message, link });
    emitToUser(userId, 'notification:new', toDto(n));
  } catch (err) {
    // a failed notification must never break the real action (assigning the task, etc.)
    console.error('notify failed:', err.message);
  }
}