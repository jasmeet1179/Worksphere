import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes.js';
import orgRoutes from './routes/organization.routes.js';
import projectRoutes from './routes/project.routes.js';
import myTaskRoutes from './routes/myTask.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import calendarRoutes from './routes/calendar.routes.js';
import searchRoutes from './routes/search.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import helmet from 'helmet';
import assistantRoutes from './routes/assistant.routes.js';


const app = express();
app.set('trust proxy', 1);
app.use(helmet()); 
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use('/api/organizations', orgRoutes);
app.use('/api/organizations/:orgId/projects', projectRoutes);
app.use('/api/organizations/:orgId/my-tasks', myTaskRoutes);
app.use('/api/organizations/:orgId/analytics', analyticsRoutes);
app.use('/api/organizations/:orgId/calendar', calendarRoutes);
app.use('/api/organizations/:orgId/search', searchRoutes);
app.use('/api/organizations/:orgId/notifications', notificationRoutes);
app.use('/api/organizations/:orgId/assistant', assistantRoutes);


app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({ status: 'healthy', database: connected ? 'connected' : 'disconnected' });
});

// unknown URL: JSON instead of an HTML page
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// every unexpected error ends up here (Express 5 forwards async errors automatically)
app.use((err, req, res, next) => {
  // a broken JSON body from the client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }
  // a bad id such as /projects/abc that slipped past a check
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid id' });
  }

  console.error(err); // the full error stays in the terminal only
  res.status(500).json({ success: false, message: 'Something went wrong on the server' });
});

export default app;