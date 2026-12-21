import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx';
import TaskCard from './TaskCard.jsx';
import NewTaskForm from './NewTaskForm.jsx';
import EditTaskForm from './EditTaskForm.jsx';
import TaskCommentsModal from './TaskCommentsModal.jsx';
import TaskDetailPanel from './TaskDetailPanel.jsx';
import ConfirmDialog from '../../shared/ConfirmDialog.jsx';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';
import { Skeleton } from '../../shared/Skeleton.jsx';
import { COLUMNS } from './taskUi.js';

export default function TasksBoard({ orgId, projectId, canManage, myId, onChanged }) {
  const toast = useToast();
  const projectBase = `/organizations/${orgId}/projects/${projectId}`;
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [commentTask, setCommentTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);

  // filters above the columns
  const [search, setSearch] = useState('');
  const [who, setWho] = useState('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // drag and drop
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [blockTask, setBlockTask] = useState(null); // a task dropped on "Blocked" that still needs a reason
  const [blockReason, setBlockReason] = useState('');
  const [blockError, setBlockError] = useState('');

  const load = useCallback(async () => {
    try {
      const t = await api(`${projectBase}/tasks`);
      setTasks(t.data);
      if (canManage) {
        const m = await api(`${projectBase}/members`);
        setMembers(m.data.filter((p) => p.role !== 'ADMIN'));
      }
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [projectBase, canManage]);

  useEffect(() => { load(); }, [load]);

  const labelOf = (status) => COLUMNS.find((c) => c.key === status)?.label;

  // used by the dropdown on a card. Throws on failure so the card can show the error under itself
  const changeStatus = async (taskId, status, blockedReason) => {
    await api(`${projectBase}/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: { status, blockedReason },
    });
    toast.success(`Task moved to ${labelOf(status)}`);
    await load();
    onChanged?.(); // refresh the project's progress at the top of the page
  };

  // used by drag and drop: the card moves at once, and goes back if the server says no
  const moveTask = async (task, status, blockedReason) => {
    const before = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        t._id === task._id ? { ...t, status, blockedReason: status === 'BLOCKED' ? blockedReason : '' } : t
      )
    );
    try {
      await api(`${projectBase}/tasks/${task._id}/status`, { method: 'PATCH', body: { status, blockedReason } });
      toast.success(`Task moved to ${labelOf(status)}`);
      await load();
      onChanged?.();
    } catch (e) {
      setTasks(before);
      toast.error(e.message);
    }
  };

  const deleteTask = async () => {
    setDeleting(true);
    try {
      await api(`${projectBase}/tasks/${deletingTask._id}`, { method: 'DELETE' });
      toast.success(`Task "${deletingTask.title}" deleted`);
      setDeletingTask(null);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
      setDeletingTask(null);
    } finally {
      setDeleting(false);
    }
  };

  const canChange = (task) =>
    canManage || (task.assigneeId && String(task.assigneeId._id) === String(myId));

  const handleDrop = (status) => {
    const task = tasks.find((t) => t._id === dragId);
    setDragId(null);
    setOverCol(null);
    if (!task || task.status === status) return;
    if (status === 'BLOCKED') {
      setBlockReason('');
      setBlockError('');
      setBlockTask(task);
      return;
    }
    moveTask(task, status);
  };

  const confirmBlock = (e) => {
    e.preventDefault();
    if (!blockReason.trim()) return setBlockError('Write why this task is blocked');
    const task = blockTask;
    setBlockTask(null);
    moveTask(task, 'BLOCKED', blockReason.trim());
  };

  const today = new Date(new Date().toDateString());
  const matches = (t) =>
    (!search.trim() || t.title.toLowerCase().includes(search.trim().toLowerCase())) &&
    (who === 'ALL' || (who === 'NONE' ? !t.assigneeId : String(t.assigneeId?._id) === who)) &&
    (!overdueOnly || (t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < today));
  // people who actually have a task here (works for members too, who cannot load the member list)
  const people = [...new Map(tasks.filter((t) => t.assigneeId).map((t) => [String(t.assigneeId._id), t.assigneeId.name])).entries()];
  const filtering = Boolean(search.trim()) || who !== 'ALL' || overdueOnly;

  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Tasks ({tasks.length})</h2>
          <p className="hidden text-xs text-slate-500 md:block">Drag a card to another column to change its status</p>
        </div>
        {canManage && !showForm && (
          <button onClick={() => setShowForm(true)} className={btnPrimary}>
            + New task
          </button>
        )}
      </div>

      {!loading && !error && tasks.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks in this project"
            aria-label="Search tasks"
            className="h-10 min-w-48 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          />
          <select
            value={who}
            onChange={(e) => setWho(e.target.value)}
            aria-label="Filter by person"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-600"
          >
            <option value="ALL">Everyone</option>
            <option value="NONE">Unassigned</option>
            {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
            <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} className="size-4 accent-indigo-600" />
            Overdue only
          </label>
          {filtering && (
            <button
              onClick={() => { setSearch(''); setWho('ALL'); setOverdueOnly(false); }}
              className="text-sm font-semibold text-indigo-800 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {showForm && (
        <NewTaskForm
          base={`${projectBase}/tasks`}
          members={members}
          onCancel={() => setShowForm(false)}
          onCreated={async () => {
            toast.success('Task created');
            setShowForm(false);
            await load();
            onChanged?.();
          }}
        />
      )}

      {loading && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((c) => <Skeleton key={c.key} className="h-48" />)}
        </div>
      )}
      {error && <p className="text-red-700">{error}</p>}

      {!loading && !error && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const list = tasks.filter((t) => t.status === col.key && matches(t));
            return (
              <div
                key={col.key}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault(); // allows dropping here
                  setOverCol(col.key);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setOverCol((c) => (c === col.key ? null : c));
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(col.key);
                }}
                className={`min-h-40 rounded-xl border border-slate-200 bg-slate-50 p-3 transition ${overCol === col.key ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500' : ''
                  }`}
              >
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                  {col.label}
                  <span className="ml-auto rounded-full bg-white px-2 text-xs font-semibold text-slate-500">{list.length}</span>
                </div>
                <div className="grid gap-3">
                  {list.map((t) => (
                    <TaskCard
                      key={t._id}
                      task={t}
                      canChange={canChange(t)}
                      canManage={canManage}
                      draggable={Boolean(canChange(t))}
                      dragging={dragId === t._id}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', t._id);
                        setDragId(t._id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                      onEdit={setEditingTask}
                      onDelete={setDeletingTask}
                      onComments={setCommentTask}
                      onOpen={setDetailTask}
                      onStatusChange={changeStatus}
                    />
                  ))}
                  {list.length === 0 && <p className="py-2 text-xs text-slate-400">No tasks</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {blockTask && (
        <Modal
          title="Mark as blocked"
          subtitle={blockTask.title}
          onClose={() => setBlockTask(null)}
          footer={
            <>
              <button type="button" onClick={() => setBlockTask(null)} className={btnGhost}>Cancel</button>
              <button type="submit" form="block-form" className={btnPrimary}>Mark blocked</button>
            </>
          }
        >
          <form id="block-form" onSubmit={confirmBlock} noValidate className="grid gap-4">
            <Field label="Why is it blocked?" required>
              <input
                autoFocus
                className={inputCls}
                value={blockReason}
                maxLength={500}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="For example: waiting for the design"
              />
            </Field>
            {blockError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{blockError}</p>}
          </form>
        </Modal>
      )}

      {detailTask && (
        <TaskDetailPanel
          base={`${projectBase}/tasks`}
          task={detailTask}
          members={members}
          canManage={canManage}
          canChange={Boolean(canChange(detailTask))}
          myId={myId}
          onClose={() => setDetailTask(null)}
          onSaved={async () => {
            setDetailTask(null);
            await load();
            onChanged?.();
          }}
        />
      )}

      {commentTask && (
        <TaskCommentsModal
          base={`${projectBase}/tasks/${commentTask._id}/comments`}
          task={commentTask}
          myId={myId}
          canManage={canManage}
          onClose={() => setCommentTask(null)}
        />
      )}

      {editingTask && (
        <EditTaskForm
          base={`${projectBase}/tasks`}
          task={editingTask}
          members={members}
          onCancel={() => setEditingTask(null)}
          onSaved={async () => {
            setEditingTask(null);
            toast.success('Task updated');
            await load();
          }}
        />
      )}

      {deletingTask && (
        <ConfirmDialog
          danger
          busy={deleting}
          title={`Delete "${deletingTask.title}"?`}
          message="This task will be deleted for good and the project's progress will be recalculated."
          confirmLabel="Delete task"
          onConfirm={deleteTask}
          onCancel={() => setDeletingTask(null)}
        />
      )}
    </div>
  );
}