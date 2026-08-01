import http from 'http';
import app from './app';
import { connectDB } from './config/db';
import { startEmailWorker } from './queue/worker';
import { initSocketIO } from './socket';

const PORT = process.env.PORT || 5000;

async function bootstrap() {
  const server = http.createServer(app);

  // Initialize Socket.IO
  initSocketIO(server);

  // Connect Database
  await connectDB();

  // Start BullMQ Worker
  startEmailWorker();

  server.listen(PORT, () => {
    console.log(`🚀 ReachInbox Backend Server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal Server Startup Error:', err);
  process.exit(1);
});
