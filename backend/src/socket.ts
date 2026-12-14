import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from './config/env';
import { verifyToken } from './utils/jwt';

/**
 * Real-time layer.
 * Each logged-in client joins a private room "user:<id>". Whenever that user's data
 * changes (from web, mobile or a sync), the server emits "data:changed" to the room,
 * and every other open device pulls the latest data. Phone and web stay in step live.
 */
let io: Server | null = null;

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: env.corsOrigins, credentials: true },
  });

  // Authenticate the socket connection with the same JWT used for REST.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Missing token'));
    try {
      socket.data.userId = verifyToken(token).sub;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const room = `user:${socket.data.userId}`;
    socket.join(room);
    socket.on('disconnect', () => socket.leave(room));
  });

  return io;
}

export type ChangeKind = 'transactions' | 'budgets';

/**
 * Tell all of a user's devices that something changed.
 * `sourceSocketId` (sent by the client in the "x-socket-id" header) lets us skip
 * the device that made the change, since it already has the data.
 */
export function notifyUser(userId: string, kinds: ChangeKind[], sourceSocketId?: string) {
  if (!io) return;
  const target = io.to(`user:${userId}`);
  const emitter = sourceSocketId ? target.except(sourceSocketId) : target;
  emitter.emit('data:changed', { kinds, at: Date.now() });
}
