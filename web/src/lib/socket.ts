import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../../../shared/types/events.js';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * socket.io-client の生成箇所はここ1つに集約する。
 * autoConnect: false にして、ログイン後にトークンを持たせてから connect() する。
 */
export function createSocket(): AppSocket {
  return io(import.meta.env.VITE_SOCKET_URL, {
    autoConnect: false,
    // TODO: ログイン後に auth: { token } を渡す。docs/websocket.md を参照。
  });
}
