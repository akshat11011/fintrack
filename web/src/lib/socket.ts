import { io, type Socket } from 'socket.io-client';
import { API_URL } from './format';

/** One shared socket. Its id is sent with every API call so the server doesn't echo our own changes back. */
let socket: Socket | null = null;

export function connectSocket(token: string): Socket {
  socket?.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ['websocket'] });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export const getSocketId = () => socket?.id;
