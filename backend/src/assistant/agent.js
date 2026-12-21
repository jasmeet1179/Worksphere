import { askAI } from '../services/ai.service.js';
import { toolDefinitions, makeTools } from './tools.js';

const MAX_STEPS = 6; // stops the loop if the model keeps asking for tools

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// the next 14 days with their weekday names, so the AI copies dates and never calculates them
function calendarText() {
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() + i * 86400000);
    days.push(`${DAYS[d.getUTCDay()]} ${d.toISOString().slice(0, 10)}${i === 0 ? ' (today)' : ''}`);
  }
  return days.join(', ');
}

// Keep only plain text turns from the chat so far. The browser is not trusted.
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
}

export async function runAgent({ message, history, orgId, userId, role }) {
  const runTool = makeTools({ orgId, userId, role });
  const today = new Date().toISOString().slice(0, 10);

  const messages = [
    {
      role: 'system',
      content:
        `You are the task assistant inside WorkSphere, a project management app. Today is ${today}.\n` +
        `Calendar: ${calendarText()}.\n` +
        `You help admins and managers create and change tasks, create accounts for new people, and answer questions about their work.\n` +
        `Rules:\n` +
        `- For a question about projects, only call listProjects. Never call proposeTask unless the user asked to create a task.\n` +
        `- Always fill every required input of a tool. Never call a tool with empty inputs.\n` +
        `- Use listProjects and listMembers to find real ids. Never invent ids.\n` +
        `- If the project or person is unclear or matches more than one, ask a short question instead of guessing.\n` +
        `- To create a task, call proposeTask. It does not save anything. Then tell the user to review the card and confirm.\n` +
        `- Never say a task was created. Only the user's Confirm button creates it.\n` +
        `- For a weekday like "Friday", copy the first matching date after today from the Calendar. Never calculate dates yourself.\n` +
        `- Admins cannot be given tasks and are not in listMembers. If the user asks to assign a task to an admin, say that admins cannot be assigned tasks and ask for someone else.\n` +
        `- To answer questions about work, use listTasks (what is overdue, what someone works on, what is blocked) and projectSummary (progress and numbers). Answer only from tool results. Never guess numbers.\n` +
        `- Answer questions and summaries in a few short lines or a short list.\n` +
        `- To create a person: collect name, email and role (MANAGER or MEMBER). Ask one short question for anything missing, and ask which projects to add them to (optional). Then call proposeCreateMember. The user confirms in a card.\n` +
        `- To add an existing person to a project: call listProjects and listOrgMembers to find the real ids, then call proposeAddToProject. If proposeCreateMember says the email already has an account, offer to add that existing person to a project instead.\n` +
        `- Never ask for, accept or repeat a password. The user types it in the card, or leaves it empty and one is generated. If the user writes a password in the chat, tell them not to share passwords in the chat.\n` +
        `- After a person is created, the user can ask you to assign tasks to them. Use proposeTask as usual.\n` +
        `- To change an existing task (description, due date, assignee, priority, title or status): call listTasks to find its id, then proposeUpdateTask with only the fields that change. Use dueDate "none" to remove a date and assigneeId "none" to remove the assignee.\n` +
        `- When the user gives details for a new task, put them in the description of proposeTask.\n` +
        `- You can answer questions and propose new tasks, task changes, new accounts and adding people to projects. You cannot delete anything. If asked for something else, say what you can do.\n` +
        `- Keep replies short and plain.`,
    },
    ...cleanHistory(history),
    { role: 'user', content: message },
  ];

  let proposal = null;

  for (let step = 0; step < MAX_STEPS; step++) {
    let reply;
    try {
      reply = await askAI(messages, { tools: toolDefinitions });
    } catch (err) {
      // the model made a broken tool call: tell it and let it try again
      if (err.toolFailed && step < MAX_STEPS - 1) {
        messages.push({
          role: 'user',
          content:
            'Your last tool call was invalid. Call listProjects first to get real ids. ' +
            'proposeTask needs projectId and title.',
        });
        continue;
      }
      throw err;
    }

    // some models add <think>...</think>, the user should not see that
    const text = (reply.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();

    if (!reply.tool_calls?.length) {
      return { reply: text, proposal };
    }

    messages.push({ role: 'assistant', content: text, tool_calls: reply.tool_calls });

    for (const call of reply.tool_calls) {
      let args = {};
      try {
        args = JSON.parse(call.function.arguments || '{}');
      } catch {
        /* the model sent broken JSON, the tool will report missing inputs */
      }
      const result = await runTool(call.function.name, args);
      if (result.proposal) proposal = result.proposal; // proposeTask or proposeCreateMember

      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  return { reply: 'I could not finish that. Please try a simpler request.', proposal };
}