import { runAgent } from '../assistant/agent.js';

export async function sendMessage(req, res) {
  const { message, history } = req.body ?? {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ success: false, message: 'Write a message first' });
  }
  if (message.length > 1000) {
    return res.status(400).json({ success: false, message: 'Message can be at most 1000 characters' });
  }

  try {
    const data = await runAgent({
      message: message.trim(),
      history,
      orgId: req.params.orgId,
      userId: req.user._id,
      role: req.membership.role,
    });
    res.json({ success: true, data }); // { reply, proposal }
  } catch (err) {
    console.error('Assistant error:', err.message); // details stay in the server log
    const busy = err.message.startsWith('The AI is busy');
    res.status(503).json({
      success: false,
      message: busy ? err.message : 'The assistant is not available right now. Please try again.',
    });
  }
}