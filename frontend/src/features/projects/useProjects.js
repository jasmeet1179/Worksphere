import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function useProjects() {
  const { activeOrg } = useAuth();
  const orgId = activeOrg?.organizationId;
  const [state, setState] = useState({ loading: true, items: [], error: '' });

  const load = useCallback(async () => {
    if (!orgId) {
      setState({ loading: false, items: [], error: '' });
      return;
    }
    try {
      const r = await api(`/organizations/${orgId}/projects`);
      setState({ loading: false, items: r.data, error: '' });
    } catch (e) {
      setState({ loading: false, items: [], error: e.message });
    }
  }, [orgId]);

  useEffect(() => { load(); }, [load]);

  return { ...state, orgId, reload: load };
}