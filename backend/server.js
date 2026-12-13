import 'dotenv/config';
import mongoose from 'mongoose';
import http from 'http';
import app from './src/app.js';
import { initSocket } from './src/socket/index.js';

const PORT = process.env.PORT || 5000;

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');

  // Express and Socket.IO share one HTTP server on one port
  const server = http.createServer(app);
  initSocket(server);
  server.listen(PORT, () => console.log(`API and sockets running on port ${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});