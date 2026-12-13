import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../shared/apiClient.js';
import { useAuth } from '../../features/auth/AuthContext.jsx';
import { COLUMNS } from '../../features/tasks/taskUi.js';

export default function GlobalSearch() {
  const { activeOrg } = useAuth();
  const orgId = activeOrg?.organizationId;
  const navigate = useNavigate();
  const box = useRef(null);

  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState({ projects: [], tasks: [] });

  // wait 300 ms after the last key, then ask the server
  useEffect(() => {
    const text = q.trim();
    if (!orgId || text.length < 2) {
      setResult({ projects: [], tasks: [] });
      setLoading(false);
      return;
    }
    let cancelled = false; // ignore an old answer if the person kept typing
    setLoading(true);
    const timer = setTimeout(() => {
      api(`/organizations/${orgId}/search?q=${encodeURIComponent(text)}`)
        .then((r) => !cancelled && setResult(r.data))
        .catch(() => !cancelled && setResult({ projects: [], tasks: [] }))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, orgId]);

  // close when the person clicks anywhere outside the box
  useEffect(() => {
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  function go(projectId) {
    setOpen(false);
    setQ('');
    navigate(`/projects/${projectId}`);
  }

  const first = result.projects[0]?.id || result.tasks[0]?.projectId;
  const none = result.projects.length === 0 && result.tasks.length === 0;
  const showPanel = open && q.trim().length >= 2;

  return (
    <div ref={box} className="relative w-full max-w-md">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter' && first) go(first);
        }}
        placeholder="Search projects and tasks"
        aria-label="Search projects and tasks"
        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-indigo-600"
      />

      {showPanel && (
        <div className="absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          {loading && <p className="px-3 py-2 text-sm text-slate-500">Searching...</p>}
          {!loading && none && <p className="px-3 py-2 text-sm text-slate-500">No results for "{q.trim()}"</p>}

          {result.projects.length > 0 && (
            <>
              <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Projects</p>
              {result.projects.map((p) => (
                <button key={p.id} onClick={() => go(p.id)} className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
                  {p.name}
                </button>
              ))}
            </>
          )}

          {result.tasks.length > 0 && (
            <>
              <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tasks</p>
              {result.tasks.map((t) => {
                const col = COLUMNS.find((c) => c.key === t.status);
                return (
                  <button key={t.id} onClick={() => go(t.projectId)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${col?.dot}`} />
                    <span className="truncate">{t.title}</span>
                    <span className="ml-auto shrink-0 text-xs text-slate-500">{t.projectName}</span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}