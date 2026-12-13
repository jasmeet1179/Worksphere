import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { socket } from '../../shared/socket.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../../shared/ToastContext.jsx';

const NotificationsContext = createContext(null);
export const useNotifications = () => useContext(NotificationsContext);

export function NotificationsProvider({ children }) {
  const { activeOrg } = useAuth();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast; // always the latest, without re-subscribing the socket

  const orgId = activeOrg?.organizationId;
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!orgId) return Promise.resolve();
    return api(`/organizations/${orgId}/notifications?limit=50`)
      .then((r) => {
        setItems(r.data.items);
        setUnreadCount(r.data.unreadCount);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  // live updates from the server
  useEffect(() => {
    const onNew = (n) => {
      setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
      setUnreadCount((c) => c + 1);
      toastRef.current.success(n.message);
    };
    socket.on('notification:new', onNew);
    socket.on('connect', load); // after a reconnect, fetch anything we missed
    return () => {
      socket.off('notification:new', onNew);
      socket.off('connect', load);
    };
  }, [load]);

  async function markRead(id) {
    const target = items.find((i) => i.id === id);
    if (!target || target.read) return;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read: true } : i)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await api(`/organizations/${orgId}/notifications/${id}/read`, { method: 'PATCH' });
    } catch {
      load(); // the server disagreed, so show the real state
    }
  }

  async function markAllRead() {
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
    setUnreadCount(0);
    try {
      await api(`/organizations/${orgId}/notifications/read-all`, { method: 'POST' });
    } catch {
      load();
    }
  }

  return (
        <NotificationsContext.Provider value={{ items, unreadCount, loading, markRead, markAllRead, reload: load }}>
      {children}
    </NotificationsContext.Provider>
  );
}