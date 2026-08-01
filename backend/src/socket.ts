import { Server as SocketIOServer } from 'socket.io';
import http from 'http';

let io: SocketIOServer | null = null;

export function initSocketIO(server: http.Server): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket client connected: ${socket.id}`);

    socket.on('join', (userId: string) => {
      socket.join(`user:${userId}`);
      console.log(`👤 Socket ${socket.id} joined room user:${userId}`);
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Socket client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function emitEmailStatusUpdate(userId: string, emailData: any) {
  if (io) {
    io.to(`user:${userId}`).emit('email:update', emailData);
    // Also emit broadcast for general dashboard live monitor
    io.emit('email:update', emailData);
  }
}
