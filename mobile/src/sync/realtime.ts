import { io, type Socket } from 'socket.io-client';
import { API_URL } from '../lib/config';

/**
 * WebSocket connection to the backend. When the user changes data on another device
 * (e.g. the web app), the server emits "data:changed" and this phone syncs right away.
 */
let socket: Socket | null = null;

export function connectRealtime(token: string, handlers: { onChange: () => void; onStatus: (live: boolean) => void }) {
  socket?.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ['websocket'], reconnectionDelayMax: 10_000 });
  socket.on('connect', () => handlers.onStatus(true));
  socket.on('disconnect', () => handlers.onStatus(false));
  socket.on('connect_error', () => handlers.onStatus(false));
  socket.on('data:changed', handlers.onChange);
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}

export const getSocketId = () => socket?.id;
