import { Message } from '../models/message.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { Notification } from '../models/notification.model.js';
import { notify } from '../utils/notify.js';
import { emitToRoom, userIdsInRoom } from '../socket/io.js';

const MAX_TEXT = 2000;

const toDto = (m) => ({
  id: m._id,
  projectId: m.projectId,
  text: m.text,
  createdAt: m.createdAt,
  sender: m.senderId ? { id: m.senderId._id, name: m.senderId.name } : { id: null, name: 'Deleted user' },
});

const chatLink = (projectId) => `/projects/${projectId}?tab=chat`;

// GET .../projects/:projectId/messages?before=<ISO date>
// returns the newest 30 (oldest first). "before" loads the page of older ones.
export async function listMessages(req, res) {
  const filter = { projectId: req.project._id };
  const isFirstPage = typeof req.query.before !== 'string';

  if (!isFirstPage) {
    const d = new Date(req.query.before);
    if (!Number.isNaN(d.getTime())) filter.createdAt = { $lt: d };
  }

  const rows = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(31) // one extra tells us if there are older messages
    .populate('senderId', 'name');

  // opening the chat means this person has seen the messages, so clear their chat notification
  if (isFirstPage) {
    await Notification.updateMany(
      { userId: req.user._id, type: 'NEW_CHAT_MESSAGE', link: chatLink(req.project._id), readAt: null },
      { readAt: new Date() }
    );
  }

  const hasMore = rows.length > 30;
  const page = rows.slice(0, 30).reverse();

  res.json({ success: true, data: { messages: page.map(toDto), hasMore } });
}

// tell the project members who are NOT looking at the chat right now
async function notifyAbsentMembers(project, sender) {
  try {
    const room = `project:${project._id}`;
    const link = chatLink(project._id);
    const [memberIds, watching] = await Promise.all([
      ProjectMember.find({ projectId: project._id }).distinct('userId'),
      userIdsInRoom(room),
    ]);

    for (const id of memberIds.map(String)) {
      if (id === String(sender._id) || watching.has(id)) continue;

      // one unread chat notification per project is enough
      const alreadyUnread = await Notification.exists({ userId: id, type: 'NEW_CHAT_MESSAGE', link, readAt: null });
      if (alreadyUnread) continue;

      await notify({
        organizationId: project.organizationId,
        userId: id,
        actorId: sender._id,
        type: 'NEW_CHAT_MESSAGE',
        message: `${sender.name} sent a message in ${project.name}`,
        link,
      });
    }
  } catch (err) {
    console.error('chat notification failed:', err.message); // never break sending a message
  }
}

// POST .../projects/:projectId/messages   { text }
export async function sendMessage(req, res) {
  const { text } = req.body ?? {};

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ success: false, message: 'Message cannot be empty' });
  }
  if (text.trim().length > MAX_TEXT) {
    return res.status(400).json({ success: false, message: `Message can be at most ${MAX_TEXT} characters` });
  }

  const message = await Message.create({
    organizationId: req.project.organizationId,
    projectId: req.project._id,
    senderId: req.user._id, // always the logged-in person, never taken from the request
    text: text.trim(),
  });
  await message.populate('senderId', 'name');

  const dto = toDto(message);
  emitToRoom(`project:${req.project._id}`, 'chat:message', dto); // everyone in the project chat, live
  res.status(201).json({ success: true, data: dto });

  notifyAbsentMembers(req.project, req.user); // runs after the reply, so sending stays fast
}