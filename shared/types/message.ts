export type MessageSenderRole = 'user' | 'admin';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: MessageSenderRole;
  body: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}
