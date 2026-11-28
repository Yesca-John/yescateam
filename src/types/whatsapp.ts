export type MessageStatus = 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown';
export type MessageSource = 'contact' | 'admin' | 'business_app' | 'api' | 'history' | 'otp' | 'registration';

export interface InboxMessage {
  id: string;
  phone: string;
  direction: 'inbound' | 'outbound';
  type: string;
  text: string;
  timestamp: number;
  status: MessageStatus;
  source: MessageSource;
  templateName?: string | null;
  mediaId?: string | null;
  mimeType?: string | null;
  filename?: string | null;
  error?: string | null;
  actorName?: string | null;
  replyTo?: string | null;
}

export interface InboxConversation {
  phone: string;
  contactName: string | null;
  lastMessage: string;
  lastMessageAt: number;
  lastInboundAt: number;
  lastDirection: 'inbound' | 'outbound';
  unreadCount: number;
  status: 'open' | 'resolved';
  messageCount: number;
}

export interface WhatsAppConnection {
  provider: 'dualhook' | 'meta';
  sendingReady: boolean;
  phoneNumberConfigured: boolean;
  accountConfigured: boolean;
  verificationConfigured: boolean;
  webhookReady: boolean;
  missing: string[];
  webhookUrl: string;
  secureWebhookUrl: string | null;
}

export interface InboxOverview {
  conversations: number;
  unread: number;
  inbound: number;
  outbound: number;
  failed: number;
}
