import { useState } from 'react';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useProjects } from '../features/projects/useProjects.js';
import ProjectRow from '../features/projects/ProjectRow.jsx';
import NewProjectForm from '../features/projects/NewProjectForm.jsx';
import { Skeleton, EmptyState } from '../shared/Skeleton.jsx';

export default function ProjectsPage() {
  const { activeOrg } = useAuth();
  const { loading, items, error, orgId, reload } = useProjects();
  const [showForm, setShowForm] = useState(false);
  const canCreate = activeOrg && ['ADMIN', 'MANAGER'].includes(activeOrg.role);

  const newButton = (
    <button
      onClick={() => setShowForm(true)}
      className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
    >
      New project
    </button>
  );

  return (
    <div>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-slate-500">
            {activeOrg?.role === 'ADMIN' ? 'All projects in your organization' : 'Projects you belong to'}
          </p>
        </div>
        {canCreate && items.length > 0 && newButton}
      </div>

      {showForm && (
        <NewProjectForm
          orgId={orgId}
          onCancel={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); reload(); }}
        />
      )}

      {loading && (
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      )}

      {error && <p className="text-red-700">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No projects yet"
          text={canCreate ? 'Create your first project, then add people and tasks to it.' : 'You have not been added to any project yet. Ask your admin.'}
          action={canCreate ? newButton : null}
        />
      )}

      {items.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ul className="grid gap-4">
            {items.map((p) => <ProjectRow key={p._id} project={p} />)}
          </ul>
        </div>
      )}
    </div>
  );
}