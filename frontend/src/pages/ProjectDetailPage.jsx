import { useState, useEffect } from 'react';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { useProjects } from '../features/projects/useProjects.js';
import ProjectMembersPanel from '../features/projects/ProjectMembersPanel.jsx';
import EditProjectForm from '../features/projects/EditProjectForm.jsx';
import TasksBoard from '../features/tasks/TasksBoard.jsx';
import ProjectChat from '../features/chat/ProjectChat.jsx';
import ConfirmDialog from '../shared/ConfirmDialog.jsx';
import { statusLabel, statusStyle, priorityStyle, daysLeftText } from '../features/projects/projectUi.js';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const { user, activeOrg } = useAuth();
  const { loading, items, error, orgId, reload } = useProjects();
  const toast = useToast();
  const navigate = useNavigate();

  // hooks must stay above the early returns below
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
    const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get('tab') === 'chat' ? 'chat' : 'tasks');

  // a notification link like /projects/ID?tab=chat opens the Chat tab
  useEffect(() => {
    if (searchParams.get('tab') === 'chat') setTab('chat');
  }, [searchParams]);

  if (loading) return <p className="text-slate-500">Loading project...</p>;
  if (error) return <p className="text-red-700">{error}</p>;

  const project = items.find((p) => p._id === projectId);
  if (!project) {
    return (
      <div>
        <p className="mb-3 text-slate-500">Project not found.</p>
        <Link to="/projects" className="text-sm text-indigo-800 underline">Back to projects</Link>
      </div>
    );
  }

  const myId = user?.id || user?._id;
  const isAdmin = activeOrg.role === 'ADMIN';
  const canManage = isAdmin || activeOrg.role === 'MANAGER';

  const deleteProject = async () => {
    setDeleting(true);
    try {
      await api(`/organizations/${orgId}/projects/${project._id}`, { method: 'DELETE' });
      toast.success(`Project "${project.name}" deleted`);
      navigate('/projects');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const tabButton = (key, label) => (
    <button
      onClick={() => setTab(key)}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
        tab === key
          ? 'border-indigo-600 text-indigo-800'
          : 'border-transparent text-slate-500 hover:text-slate-900'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <Link to="/projects" className="text-sm text-indigo-800 underline">&larr; All projects</Link>

      <div className="mb-5 mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          {project.description && <p className="text-slate-500">{project.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${statusStyle[project.status]}`}>
              {statusLabel[project.status]}
            </span>
            <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${priorityStyle[project.priority]}`}>
              {project.priority}
            </span>
            <span className="text-slate-500">{daysLeftText(project.endDate)}</span>
            <span className="text-slate-500">Progress {project.progress}%</span>
          </div>
        </div>

        {canManage && (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Edit
            </button>
            {isAdmin && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mb-4 flex border-b border-slate-200">
        {tabButton('tasks', 'Tasks')}
        {tabButton('chat', 'Chat')}
      </div>

      {tab === 'tasks' && (
        <>
          <TasksBoard
            orgId={orgId}
            projectId={project._id}
            canManage={canManage}
            myId={myId}
            onChanged={reload}
          />

          <ProjectMembersPanel orgId={orgId} projectId={project._id} canManage={canManage} />
        </>
      )}

      {tab === 'chat' && <ProjectChat orgId={orgId} projectId={project._id} myId={myId} />}

      {editing && (
        <EditProjectForm
          project={project}
          orgId={orgId}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            toast.success('Project updated');
            reload();
          }}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          danger
          busy={deleting}
          title={`Delete "${project.name}"?`}
          message="This permanently deletes the project, all its tasks and its member list. It cannot be undone."
          confirmLabel="Delete project"
          onConfirm={deleteProject}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}