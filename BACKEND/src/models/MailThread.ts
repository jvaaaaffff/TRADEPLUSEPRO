import mongoose, { Schema, type Document } from 'mongoose';

export interface ThreadMessageEntry {
  id: string;
  senderName: string;
  senderEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  timestamp: string;
  direction: 'outbound' | 'inbound';
  isUnread?: boolean;
}

export interface MailThreadDocument extends Document {
  clientId?: string;
  buyerEmail: string;
  buyerName: string;
  companyName: string;
  country: string;
  flag: string;
  category: string;
  campaignId?: string;
  campaignName?: string;
  subject: string;
  status: 'awaiting_reply' | 'replied' | 'hot_lead';
  unreadCount: number;
  lastUpdated: string;
  messages: ThreadMessageEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const threadMessageSchema = new Schema<ThreadMessageEntry>(
  {
    id: { type: String, required: true },
    senderName: { type: String, required: true },
    senderEmail: { type: String, required: true },
    toEmail: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    timestamp: { type: String, required: true },
    direction: { type: String, enum: ['outbound', 'inbound'], required: true },
    isUnread: { type: Boolean, default: false },
  },
  { _id: false }
);

const mailThreadSchema = new Schema<MailThreadDocument>(
  {
    clientId: { type: String },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    buyerName: { type: String, default: 'Procurement Team' },
    companyName: { type: String, required: true },
    country: { type: String, default: 'Global', index: true },
    flag: { type: String, default: '🌍' },
    category: { type: String, default: 'General Trade' },
    campaignId: { type: String },
    campaignName: { type: String },
    subject: { type: String, required: true },
    status: {
      type: String,
      enum: ['awaiting_reply', 'replied', 'hot_lead'],
      default: 'awaiting_reply',
      index: true,
    },
    unreadCount: { type: Number, default: 0 },
    lastUpdated: { type: String, default: '' },
    messages: { type: [threadMessageSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'mail_threads',
  }
);

export const MailThreadModel =
  mongoose.models.MailThread ||
  mongoose.model<MailThreadDocument>('MailThread', mailThreadSchema);
