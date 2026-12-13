import { io } from 'socket.io-client';

const [token, projectId] = process.argv.slice(2);
const socket = io('http://localhost:5000', { auth: { token } });

socket.on('connect', () => {
  socket.emit('project:join', projectId, (r) => console.log('joined project chat:', r));
});
socket.on('connect_error', (err) => console.log('refused:', err.message));
socket.on('chat:message', (m) => console.log('NEW MESSAGE:', m.sender.name, '-', m.text));
socket.on('notification:new', (n) => console.log('NOTIFICATION:', n.message));