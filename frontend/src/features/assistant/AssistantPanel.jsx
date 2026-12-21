import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../../shared/ToastContext.jsx';
import { inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';
import PasswordInput from '../../shared/PasswordInput.jsx';

const EXAMPLES = [
  'Which projects do I have?',
  'Create a task "Fix login bug" in Website and assign it to Maya, due Friday',
  'Add a new member to my project',
  'Add Maya to the Website project',
  'Edit the login task in Website and add the description "Build with React"',
];

// Voice uses the browser's own speech tools (best in Chrome and Edge). No key or server needed.
const SpeechRecognitionApi = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

function speakText(text) {
  if (!canSpeak || !text) return;
  window.speechSynthesis.cancel();
  const clean = text.replace(/[*#`_>]/g, '').replace(/\s+/g, ' ').trim();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = navigator.language || 'en-US';
  window.speechSynthesis.speak(utterance);
}

// The card shown for a task the assistant suggests. Nothing is saved until Confirm.
function TaskCard({ proposal, state, busy, onConfirm, onCancel }) {
  return (
    <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
      <div className="font-semibold text-slate-900">{proposal.title}</div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-slate-600">
        <dt>Project</dt><dd>{proposal.projectName}</dd>
        <dt>Assignee</dt><dd>{proposal.assigneeName || 'Nobody'}</dd>
        <dt>Due</dt><dd>{proposal.dueDate || 'No date'}</dd>
        <dt>Priority</dt><dd>{proposal.priority}</dd>
        {proposal.description && <><dt>Details</dt><dd className="whitespace-pre-wrap">{proposal.description}</dd></>}
      </dl>
      {state === 'created' && <p className="mt-2 text-xs font-semibold text-emerald-600">Task created</p>}
      {state === 'cancelled' && <p className="mt-2 text-xs text-slate-500">Cancelled</p>}
      {!state && (
        <div className="mt-3 flex gap-2">
          <button onClick={onConfirm} disabled={busy} className={`${btnPrimary} !h-9 !px-4`}>
            {busy ? 'Creating…' : 'Confirm'}
          </button>
          <button onClick={onCancel} disabled={busy} className={`${btnGhost} !h-9`}>Cancel</button>
        </div>
      )}
    </div>
  );
}

// The card for a new account. The password is typed HERE, never in the chat,
// so it is never sent to the AI provider.
function MemberCard({ proposal, state, result, busy, onConfirm, onCancel }) {
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
    } catch {
      /* the person can still select the text */
    }
  }

  return (
    <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
      <div className="font-semibold text-slate-900">New {proposal.role.toLowerCase()}: {proposal.name}</div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-slate-600">
        <dt>Email</dt><dd className="break-all">{proposal.email}</dd>
        <dt>Role</dt><dd>{proposal.role}</dd>
        <dt>Projects</dt><dd>{proposal.projects.length ? proposal.projects.map((p) => p.name).join(', ') : 'None yet'}</dd>
      </dl>

      {!state && (
        <>
          <label className="mt-3 grid gap-1 text-xs font-medium text-slate-700">
            Password (optional)
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave empty to generate one"
              autoComplete="new-password"
            />
          </label>
          <div className="mt-3 flex gap-2">
            <button onClick={() => onConfirm(password)} disabled={busy} className={`${btnPrimary} !h-9 !px-4`}>
              {busy ? 'Creating…' : 'Confirm'}
            </button>
            <button onClick={onCancel} disabled={busy} className={`${btnGhost} !h-9`}>Cancel</button>
          </div>
        </>
      )}

      {state === 'created' && (
        <div className="mt-2 text-xs">
          <p className="font-semibold text-emerald-600">Account created</p>
          {result && (
            <div className="mt-1">
              <p className="text-slate-600">Temporary password, shown only once. Give it to {proposal.name}:</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="rounded bg-white px-2 py-1 font-mono text-slate-900">{result}</code>
                <button onClick={copy} className={`${btnGhost} !h-7 !px-2 !text-xs`}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
            </div>
          )}
        </div>
      )}
      {state === 'cancelled' && <p className="mt-2 text-xs text-slate-500">Cancelled</p>}
    </div>
  );
}

// The card for changes to an existing task
function UpdateCard({ proposal, state, busy, onConfirm, onCancel }) {
  const c = proposal.changes;
  const rows = [];
  if (c.title !== undefined) rows.push(['Title', c.title]);
  if (c.description !== undefined) rows.push(['Details', c.description || '(empty)']);
  if (c.status !== undefined) rows.push(['Status', c.status]);
  if (c.blockedReason !== undefined) rows.push(['Blocked because', c.blockedReason]);
  if (c.priority !== undefined) rows.push(['Priority', c.priority]);
  if (c.assigneeId !== undefined) rows.push(['Assignee', c.assigneeName || 'Nobody']);
  if (c.dueDate !== undefined) rows.push(['Due', c.dueDate || 'No date']);

  return (
    <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
      <div className="font-semibold text-slate-900">Change task: {proposal.taskTitle}</div>
      <p className="text-xs text-slate-500">in {proposal.projectName}</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-slate-600">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
      {state === 'created' && <p className="mt-2 text-xs font-semibold text-emerald-600">Task updated</p>}
      {state === 'cancelled' && <p className="mt-2 text-xs text-slate-500">Cancelled</p>}
      {!state && (
        <div className="mt-3 flex gap-2">
          <button onClick={onConfirm} disabled={busy} className={`${btnPrimary} !h-9 !px-4`}>
            {busy ? 'Saving…' : 'Confirm'}
          </button>
          <button onClick={onCancel} disabled={busy} className={`${btnGhost} !h-9`}>Cancel</button>
        </div>
      )}
    </div>
  );
}

// The card for adding an existing person to a project
function AddCard({ proposal, state, busy, onConfirm, onCancel }) {
  return (
    <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
      <div className="font-semibold text-slate-900">Add {proposal.personName} to {proposal.projectName}</div>
      <p className="text-xs text-slate-600">Role in the organization: {proposal.role}</p>
      {state === 'created' && <p className="mt-2 text-xs font-semibold text-emerald-600">Added to the project</p>}
      {state === 'cancelled' && <p className="mt-2 text-xs text-slate-500">Cancelled</p>}
      {!state && (
        <div className="mt-3 flex gap-2">
          <button onClick={onConfirm} disabled={busy} className={`${btnPrimary} !h-9 !px-4`}>
            {busy ? 'Adding…' : 'Confirm'}
          </button>
          <button onClick={onCancel} disabled={busy} className={`${btnGhost} !h-9`}>Cancel</button>
        </div>
      )}
    </div>
  );
}

function ProposalCard(props) {
  const { kind } = props.proposal;
  if (kind === 'add_to_project') return <AddCard {...props} />;
  if (kind === 'create_member') return <MemberCard {...props} />;
  if (kind === 'update_task') return <UpdateCard {...props} />;
  return <TaskCard {...props} />;
}

export default function AssistantPanel({ onChanged }) {
  const { activeOrg } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]); // lives in memory only, so a page refresh starts a fresh chat
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmingIndex, setConfirmingIndex] = useState(null);
  const [listening, setListening] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const sendRef = useRef(null);
  const speakOnRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  // remove any chat an older version of this panel saved in the browser
  useEffect(() => {
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('worksphere-assistant:'))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {
      /* storage can be unavailable */
    }
  }, []);

  // closing the panel (or leaving the page) stops the microphone and the voice
  useEffect(() => {
    if (open) return undefined;
    recognitionRef.current?.abort();
    if (canSpeak) window.speechSynthesis.cancel();
    return undefined;
  }, [open]);
  useEffect(() => () => {
    recognitionRef.current?.abort();
    if (canSpeak) window.speechSynthesis.cancel();
  }, []);

  // members cannot create tasks, so they never see the assistant
  if (!activeOrg || activeOrg.role === 'MEMBER') return null;
  const orgId = activeOrg.organizationId;

  async function send(content) {
    const message = content.trim();
    if (!message || loading) return;

    // the AI only needs the plain text of the chat so far
    const history = messages.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content }));

    setMessages((m) => [...m, { role: 'user', content: message }]);
    setText('');
    setLoading(true);
    try {
      const r = await api(`/organizations/${orgId}/assistant`, { method: 'POST', body: { message, history } });
      setMessages((m) => [...m, { role: 'assistant', content: r.data.reply, proposal: r.data.proposal }]);
      if (speakOnRef.current) speakText(r.data.reply);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: err.message }]);
    } finally {
      setLoading(false);
    }
  }

  sendRef.current = send;

  function setSpeaking(on) {
    setSpeakOn(on);
    speakOnRef.current = on;
    if (!on && canSpeak) window.speechSynthesis.cancel();
  }

  // speak to the assistant: the words appear in the box, and are sent when you stop talking
  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new SpeechRecognitionApi();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    let heard = '';

    rec.onresult = (e) => {
      let t = '';
      for (const r of e.results) t += r[0].transcript;
      heard = t;
      setText(t);
    };
    let failed = false;
    rec.onerror = (e) => {
      if (e.error === 'aborted') return; // we stopped it ourselves
      failed = true;
      const reasons = {
        'not-allowed': 'The microphone is blocked. Click the lock icon in the address bar and allow the microphone.',
        'service-not-allowed': 'The microphone is blocked. Click the lock icon in the address bar and allow the microphone.',
        'no-speech': 'I did not hear anything. Click the mic and start talking right away.',
        'audio-capture': 'No microphone was found. Check that one is plugged in and selected.',
        network: 'Speech recognition could not reach its service. Use Chrome or Edge with internet. Brave and some other browsers do not support it.',
      };
      toast.error(reasons[e.error] || `Voice input failed (${e.error})`);
    };
    rec.onend = () => {
      setListening(false);
      if (heard.trim()) sendRef.current?.(heard);
      else if (!failed) toast.error('I did not catch that. Try again.');
    };

    recognitionRef.current = rec;
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(true); // if you talk to it, it talks back
    setListening(true);
    rec.start();
  }

  const setState = (index, state) =>
    setMessages((m) => m.map((msg, i) => (i === index ? { ...msg, state } : msg)));

  // Confirm uses the normal endpoints, so every permission check still runs
  async function confirm(index, password = '') {
    const p = messages[index].proposal;
    let path;
    let body;

    if (p.kind === 'update_task') {
      const { status, blockedReason, assigneeName, ...fields } = p.changes; // assigneeName is only for the card
      const base = `/organizations/${orgId}/projects/${p.projectId}/tasks/${p.taskId}`;
      setConfirmingIndex(index);
      try {
        if (Object.keys(fields).length) await api(base, { method: 'PATCH', body: fields });
        if (status) await api(`${base}/status`, { method: 'PATCH', body: { status, blockedReason } });
        setState(index, 'created');
        toast.success('Task updated');
        onChanged?.(); // reload the page behind the chat
      } catch (err) {
        toast.error(err.message);
      } finally {
        setConfirmingIndex(null);
      }
      return;
    }

    if (p.kind === 'create_member') {
      const typed = password.trim();
      if (typed && (typed.length < 8 || !/[A-Za-z]/.test(typed) || !/\d/.test(typed))) {
        return toast.error('Password needs 8+ characters with a letter and a number');
      }
      path = `/organizations/${orgId}/members`;
      body = { name: p.name, email: p.email, role: p.role };
      if (p.projects.length) body.projectIds = p.projects.map((x) => x.id);
      if (typed) body.password = typed;
    } else if (p.kind === 'add_to_project') {
      path = `/organizations/${orgId}/projects/${p.projectId}/members`;
      body = { userId: p.userId };
    } else {
      path = `/organizations/${orgId}/projects/${p.projectId}/tasks`;
      body = { title: p.title, priority: p.priority };
      if (p.description) body.description = p.description;
      if (p.assigneeId) body.assigneeId = p.assigneeId;
      if (p.dueDate) body.dueDate = p.dueDate;
    }

    setConfirmingIndex(index);
    try {
      const r = await api(path, { method: 'POST', body });
      // a generated password is shown once on the card and is never added to the chat history
      const shown = p.kind === 'create_member' && !body.password ? r.data.temporaryPassword : null;
      setMessages((m) => m.map((msg, i) => (i === index ? { ...msg, state: 'created', result: shown } : msg)));
      const done = { create_member: 'Account created', add_to_project: 'Added to the project' };
      toast.success(done[p.kind] || 'Task created');
      onChanged?.(); // reload the page behind the chat
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConfirmingIndex(null);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close assistant' : 'Open assistant'}
        className="fixed bottom-5 right-5 z-40 grid size-12 place-items-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z" />}
        </svg>
      </button>

      {open && (
        <section
          aria-label="Task assistant"
          className="fixed bottom-20 right-5 z-40 flex h-[32rem] max-h-[75vh] w-[calc(100vw-2.5rem)] flex-col rounded-xl border border-slate-200 bg-white shadow-2xl sm:w-96"
        >
          <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Task assistant</h2>
              <p className="text-xs text-slate-500">Create and change tasks and people. Type or speak.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 hover:bg-slate-50"
              >
                New chat
              </button>
            )}
            {canSpeak && (
              <button
                onClick={() => setSpeaking(!speakOn)}
                aria-pressed={speakOn}
                aria-label={speakOn ? 'Turn off spoken replies' : 'Turn on spoken replies'}
                title={speakOn ? 'Spoken replies are on' : 'Spoken replies are off'}
                className={`grid size-8 shrink-0 place-items-center rounded-lg border ${speakOn ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4z" />
                  {speakOn ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="M22 9l-6 6M16 9l6 6" />}
                </svg>
              </button>
            )}
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && (
              <div className="grid gap-2">
                <p className="text-xs text-slate-500">Try one of these:</p>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => send(ex)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={`max-w-[88%] rounded-xl px-3 py-2 text-sm ${
                    m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.proposal && (
                    <ProposalCard
                      proposal={m.proposal}
                      state={m.state}
                      result={m.result}
                      busy={confirmingIndex === i}
                      onConfirm={(pw) => confirm(i, pw)}
                      onCancel={() => setState(i, 'cancelled')}
                    />
                  )}
                </div>
              </div>
            ))}

            {loading && <p className="text-xs text-slate-500">Thinking…</p>}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex gap-2 border-t border-slate-200 p-3"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1000}
              placeholder={listening ? 'Listening…' : 'Write or speak a message…'}
              aria-label="Message"
              className={inputCls}
              disabled={loading}
            />
            {SpeechRecognitionApi && (
              <button
                type="button"
                onClick={toggleListening}
                disabled={loading}
                aria-pressed={listening}
                aria-label={listening ? 'Stop listening' : 'Speak your message'}
                title={listening ? 'Listening… click to stop' : 'Speak your message'}
                className={`grid size-10 shrink-0 place-items-center rounded-lg border ${listening ? 'animate-pulse border-red-500 bg-red-50 text-red-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            )}
            <button type="submit" disabled={loading || !text.trim()} className={btnPrimary}>Send</button>
          </form>
        </section>
      )}
    </>
  );
}