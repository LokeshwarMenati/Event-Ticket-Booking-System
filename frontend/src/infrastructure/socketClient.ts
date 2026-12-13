import { io, Socket } from 'socket.io-client';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const SOCKET_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

let socket: Socket | null = null;
let lastToken: string | null = null;

export function getRealtimeSocket(): Socket | null {
  if (import.meta.env.MODE === 'test') {
    return null;
  }

  const token = localStorage.getItem('eventora_token');
  if (!token) {
    if (socket) {
      socket.disconnect();
      socket = null;
      lastToken = null;
    }
    return null;
  }

  if (socket && lastToken === token) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
  }

  lastToken = token;
  socket = io(SOCKET_ORIGIN, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });

  return socket;
}

export function disconnectRealtimeSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    lastToken = null;
  }
}
