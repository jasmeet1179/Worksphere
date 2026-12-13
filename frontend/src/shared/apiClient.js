let accessToken = null;
let refreshing = null;
let onSessionExpired = () => {};

export const setAccessToken = (t) => { accessToken = t; };
export const getAccessToken = () => accessToken;
// AuthContext registers what should happen when the session is truly gone
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

async function send(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.message || 'Request failed'), { status: res.status });
  return json;
}

export function refreshSession() {
  refreshing ??= send('/auth/refresh', { method: 'POST' })
    .then((r) => { accessToken = r.data.accessToken; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function api(path, options) {
  try {
    return await send(path, options);
  } catch (err) {
    if (err.status === 401 && !path.startsWith('/auth/')) {
      try {
        await refreshSession();
      } catch {
        // the refresh cookie is gone or expired: the person must log in again
        onSessionExpired();
        throw err;
      }
      return send(path, options);
    }
    throw err;
  }
}