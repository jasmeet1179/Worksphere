import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/user.model.js';
import { Project } from '../models/project.model.js';
import { ProjectMember } from '../models/projectMember.model.js';
import { OrgMember } from '../models/orgMember.model.js';
import { setIo } from './io.js';

// same rule as projectGuard: admins see every project, others need a ProjectMember row
async function canAccessProject(userId, projectId) {
  if (!mongoose.isValidObjectId(projectId)) return false;
  const project = await Project.findById(projectId).select('organizationId');
  if (!project) return false;

  const orgMember = await OrgMember.findOne({ organizationId: project.organizationId, userId, isActive: true });
  if (!orgMember) return false;
  if (orgMember.role === 'ADMIN') return true;

  return Boolean(await ProjectMember.exists({ projectId, userId }));
}

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Runs once for every new connection, before it is allowed in
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || !token) return next(new Error('Login required'));

      let payload;
      try {
        payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      } catch {
        return next(new Error('Invalid or expired token'));
      }

      const user = await User.findById(payload.sub);
      if (!user || !user.isActive) return next(new Error('Account unavailable'));

      socket.data.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user._id}`); // private room for notifications

    // open a project chat. The room is joined only if this person may see the project.
    socket.on('project:join', async (projectId, reply) => {
      try {
        const allowed = await canAccessProject(user._id, projectId);
        if (allowed) socket.join(`project:${projectId}`);
        if (typeof reply === 'function') reply({ ok: allowed });
      } catch {
        if (typeof reply === 'function') reply({ ok: false });
      }
    });

    socket.on('project:leave', (projectId) => {
      socket.leave(`project:${projectId}`);
    });

    socket.on('ping', (reply) => {
      if (typeof reply === 'function') reply({ ok: true, name: user.name, at: Date.now() });
    });
  });

  setIo(io);
  return io;
}