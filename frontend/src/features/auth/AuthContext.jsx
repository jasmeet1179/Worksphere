import { createContext, useContext, useEffect, useState } from 'react';
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from '../../shared/apiClient.js';
import { connectSocket, disconnectSocket } from '../../shared/socket.js';
import { useToast } from '../../shared/ToastContext.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);

  const apply = (data) => { setUser(data.user); setMemberships(data.memberships || []); };

  // when the session expires everywhere, clear the user. The Protected route then shows the login page.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setAccessToken(null);
      setUser(null);
      setMemberships([]);
      toast.error('Your session expired. Please log in again.');
    });
  }, [toast]);

  // On page load, use the refresh cookie to restore the session
  useEffect(() => {
    refreshSession()
      .then(() => api('/auth/me'))
      .then((r) => apply(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // connect the live socket while someone is logged in, disconnect on logout
  useEffect(() => {
    if (user) connectSocket();
    else disconnectSocket();
  }, [user]);

  const login = async (email, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { email, password } });
    setAccessToken(r.data.accessToken);
    apply(r.data);
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setAccessToken(null);
    setUser(null);
    setMemberships([]);
  };

  const activeOrg = memberships[0] || null;

  return (
    <AuthContext.Provider value={{ user, memberships, activeOrg, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}