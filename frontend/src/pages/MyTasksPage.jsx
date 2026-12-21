import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import TaskCard from '../features/tasks/TaskCard.jsx';
import EditTaskForm from '../features/tasks/EditTaskForm.jsx';
import ConfirmDialog from '../shared/ConfirmDialog.jsx';
import { COLUMNS } from '../features/tasks/taskUi.js';
import TaskCommentsModal from '../features/tasks/TaskCommentsModal.jsx';
import TaskDetailPanel from '../features/tasks/TaskDetailPanel.jsx';

export default function MyTasksPage() {
  const { user, activeOrg } = useAuth();
  const toast = useToast();
  const orgId = activeOrg?.organizationId;
  const myId = user?.id || user?._id;
  const isAdmin = activeOrg?.role === 'ADMIN';

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ALL');

  const [editing, setEditing] = useState(null);        // the task being edited
  const [editMembers, setEditMembers] = useState([]);  // people on that task's project
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [commentTask, setCommentTask] = useState(null);
  const [detail, setDetail] = useState(null);        // the task whose details window is open
  const [detailMembers, setDetailMembers] = useState([]);

  const load = useCallback(async () => {
    if (!orgId) {
      setLoading(false);
      return;
    }
    try {
      const r = await api(`/organizations/${orgId}/my-tasks`);
      // ignore tasks whose project no longer exists
      setTasks(r.data.filter((t) => t.projectId));
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { load(); }, [load]);

  // admin, or the manager of the task's project (the backend checks this too)
  const canManageTask = () => isAdmin || activeOrg?.role === 'MANAGER';

  // Throws on failure so the card can show the error under itself
  const changeStatus = async (taskId, status, blockedReason) => {
    const task = tasks.find((t) => t._id === taskId);
    await api(`/organizations/${orgId}/projects/${task.projectId._id}/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: { status, blockedReason },
    });
    const label = COLUMNS.find((c) => c.key === status)?.label;
    toast.success(`Task moved to ${label}`);
    await load();
  };

  // the edit form needs the people of that task's project for the "Assign to" list
  const startEdit = async (task) => {
    try {
      const m = await api(`/organizations/${orgId}/projects/${task.projectId._id}/members`);
      setEditMembers(m.data);
      setEditing(task);
    } catch (e) {
      toast.error(e.message);
    }
  };

  // only managers need the people list (for "Assign to"); a member just sees the task
  const openDetail = async (task) => {
    let list = [];
    if (canManageTask(task)) {
      try {
        const m = await api(`/organizations/${orgId}/projects/${task.projectId._id}/members`);
        list = m.data.filter((p) => p.role !== 'ADMIN');
      } catch (e) {
        toast.error(e.message);
        return;
      }
    }
    setDetailMembers(list);
    setDetail(task);
  };

  const deleteTask = async () => {
    setDeleting(true);
    try {
      await api(`/organizations/${orgId}/projects/${deletingTask.projectId._id}/tasks/${deletingTask._id}`, {
        method: 'DELETE',
      });
      toast.success(`Task "${deletingTask.title}" deleted`);
      setDeletingTask(null);
      await load();
    } catch (err) {
      toast.error(err.message);
      setDeletingTask(null);
    } finally {
      setDeleting(false);
    }
  };

  const count = (key) => tasks.filter((t) => t.status === key).length;
  const visible = tab === 'ALL' ? tasks : tasks.filter((t) => t.status === tab);

  const tabs = [
    { key: 'ALL', label: 'All', n: tasks.length },
    ...COLUMNS.map((c) => ({ key: c.key, label: c.label, n: count(c.key) })),
  ];

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">My tasks</h1>
        <p className="text-slate-500">Tasks assigned to you, across all projects</p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t.key
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
          >
            {t.label} ({t.n})
          </button>
        ))}
      </div>

      {loading && <p className="text-slate-500">Loading your tasks...</p>}
      {error && <p className="text-red-700">{error}</p>}

      {!loading && !error && visible.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-500">
          {tasks.length === 0 ? 'No tasks are assigned to you yet.' : 'No tasks in this status.'}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((t) => (
          <div key={t._id}>
            <Link
              to={`/projects/${t.projectId._id}`}
              className="mb-1.5 block truncate text-xs font-semibold text-indigo-800 hover:underline"
            >
              {t.projectId.name}
            </Link>
            <TaskCard
              task={t}
              canChange
              canManage={canManageTask(t)}
              onEdit={startEdit}
              onOpen={openDetail}
              onDelete={setDeletingTask}
              onStatusChange={changeStatus}
            />
          </div>
        ))}
      </div>

      {detail && (
        <TaskDetailPanel
          base={`/organizations/${orgId}/projects/${detail.projectId._id}/tasks`}
          task={detail}
          members={detailMembers}
          canManage={canManageTask(detail)}
          canChange
          myId={myId}
          onClose={() => setDetail(null)}
          onSaved={async () => {
            setDetail(null);
            await load();
          }}
        />
      )}

      {commentTask && (
        <TaskCommentsModal
          base={`/organizations/${orgId}/projects/${commentTask.projectId._id}/tasks/${commentTask._id}/comments`}
          task={commentTask}
          myId={myId}
          canManage={canManageTask(commentTask)}
          onClose={() => setCommentTask(null)}
        />
      )}

      {editing && (
        <EditTaskForm
          base={`/organizations/${orgId}/projects/${editing.projectId._id}/tasks`}
          task={editing}
          members={editMembers}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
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