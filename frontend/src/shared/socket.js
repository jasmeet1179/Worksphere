import { io } from 'socket.io-client';
import { getAccessToken, refreshSession } from './apiClient.js';

// in production set VITE_SOCKET_URL to your backend address
const URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

// One socket for the whole app. It stays off until someone is logged in.
export const socket = io(URL, {
  autoConnect: false,
  withCredentials: true,
  // a function, so every (re)connect sends the CURRENT token
  auth: (cb) => cb({ token: getAccessToken() }),
});

let retried = false;

socket.on('connect', () => {
  retried = false;
  console.log('socket connected');
});

// The access token lasts 15 minutes. If it expired while the page was idle,
// get a new one with the refresh cookie and try once more.
socket.on('connect_error', async (err) => {
  if (err.message === 'Invalid or expired token' && !retried) {
    retried = true;
    try {
      await refreshSession();
      socket.connect();
    } catch {
      /* the session is really gone, the normal 401 flow logs the person out */
    }
  }
});

export const connectSocket = () => {
  if (!socket.active && getAccessToken()) socket.connect();
};
export const disconnectSocket = () => socket.disconnect();