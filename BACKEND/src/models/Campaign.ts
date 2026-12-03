import mongoose, { Schema, type Document } from 'mongoose';

export interface CampaignLogEntry {
  clientId: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  flag: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  renderedSubject: string;
  renderedBody: string;
  sentAt?: string;
  errorMessage?: string;
}

export interface CampaignDocument extends Document {
  name: string;
  senderCompanyId: string;
  senderCompanyName: string;
  targetCountries: string[];
  targetCompanyCount: number;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  subjectTemplate: string;
  deliveryMode: 'smtp' | 'preview';
  logs: CampaignLogEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const campaignLogSchema = new Schema<CampaignLogEntry>(
  {
    clientId: { type: String, required: true },
    companyName: { type: String, required: true },
    contactName: { type: String, default: 'Procurement Team' },
    email: { type: String, required: true },
    country: { type: String, required: true },
    flag: { type: String, default: '🌍' },
    status: {
      type: String,
      enum: ['queued', 'sending', 'sent', 'failed'],
      default: 'queued',
    },
    renderedSubject: { type: String, required: true },
    renderedBody: { type: String, required: true },
    sentAt: { type: String },
    errorMessage: { type: String },
  },
  { _id: false }
);

const campaignSchema = new Schema<CampaignDocument>(
  {
    name: { type: String, required: true, trim: true },
    senderCompanyId: { type: String, required: true },
    senderCompanyName: { type: String, required: true },
    targetCountries: { type: [String], default: [] },
    targetCompanyCount: { type: Number, default: 0 },
    totalRecipients: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    subjectTemplate: { type: String, required: true },
    deliveryMode: { type: String, enum: ['smtp', 'preview'], default: 'preview' },
    logs: { type: [campaignLogSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'campaigns',
  }
);

export const CampaignModel =
  mongoose.models.Campaign || mongoose.model<CampaignDocument>('Campaign', campaignSchema);
