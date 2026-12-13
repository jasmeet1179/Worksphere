let io = null;

export function setIo(instance) {
  io = instance;
}

// push an event to one person (all their open tabs and devices)
export function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

// push an event to everyone inside a room, such as a project chat
export function emitToRoom(room, event, payload) {
  if (io) io.to(room).emit(event, payload);
}

// take one person's devices out of a room, for example after they are removed from a project
export function removeUserFromRoom(userId, room) {
  if (io) io.in(`user:${userId}`).socketsLeave(room);
}

// ids of the people who currently have a room open, for example a project chat
export async function userIdsInRoom(room) {
  if (!io) return new Set();
  const sockets = await io.in(room).fetchSockets();
  return new Set(sockets.map((s) => String(s.data.user._id)));
}

// close every open connection of one person (used when their account is deleted)
export function disconnectUser(userId) {
  if (io) io.in(`user:${userId}`).disconnectSockets(true);
}