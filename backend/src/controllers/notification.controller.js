import mongoose from 'mongoose';
import { Notification } from '../models/notification.model.js';
import { toDto } from '../utils/notify.js';

// every query is limited to the logged-in person, so nobody can touch another person's notifications
const mine = (req) => ({ userId: req.user._id, organizationId: req.params.orgId });

// GET /api/organizations/:orgId/notifications
export async function listNotifications(req, res) {
  const limit = Math.min(Number(req.query.limit) || 30, 50);
  const [items, unreadCount] = await Promise.all([
    Notification.find(mine(req)).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ ...mine(req), readAt: null }),
  ]);
  res.json({ success: true, data: { items: items.map(toDto), unreadCount } });
}

// PATCH /api/organizations/:orgId/notifications/:id/read
export async function markRead(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ success: false, message: 'Notification not found' });
  }
  const n = await Notification.findOneAndUpdate({ _id: id, ...mine(req), readAt: null }, { readAt: new Date() });
  // not found, or already read, are both fine for the caller
  res.json({ success: true, message: n ? 'Marked as read' : 'Already read' });
}

// POST /api/organizations/:orgId/notifications/read-all
export async function markAllRead(req, res) {
  await Notification.updateMany({ ...mine(req), readAt: null }, { readAt: new Date() });
  res.json({ success: true, message: 'All marked as read' });
}