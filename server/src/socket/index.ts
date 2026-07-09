import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../../../shared/types/events.js';
import { env } from '../config/env.js';

export function initSocket(httpServer: HttpServer) {
  // Socket.io の CORS は Express の cors() とは別物です。ここで設定しないと繋がりません。
  const io = new Server<ClientToServerEvents, ServerToClientEvents, never, SocketData>(httpServer, {
    cors: { origin: env.CORS_ORIGIN },
  });

  // TODO: io.use() で接続時に JWT を検証する。
  // 認証を入れるまで、誰でも任意のルームに join できる状態です。
  // docs/architecture.md の 5 節を参照。

  io.on('connection', (socket) => {
    console.log(`[socket] connected: ${socket.id}`);

    socket.on('disconnect', (reason) => {
      console.log(`[socket] disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
}
