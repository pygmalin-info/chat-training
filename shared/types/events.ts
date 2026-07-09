import type { Message } from './message.js';

/**
 * WebSocket のイベント定義。
 * サーバー・クライアントの双方がこの型だけを見て実装できる状態を保つこと。
 *
 * ここに並んでいるのは足場としての最小限です。
 * 実際にどのイベントが必要かは docs/websocket.md を読んで自分で決めてください。
 */

export interface ServerToClientEvents {
  'message:new': (message: Message) => void;
}

export interface ClientToServerEvents {
  'conversation:join': (conversationId: string) => void;
}

/** socket.data に載せる、接続ごとの認証済みユーザー情報 */
export interface SocketData {
  userId: string;
  role: 'user' | 'admin';
}
