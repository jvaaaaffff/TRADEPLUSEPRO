import mongoose, { Schema, type Document } from 'mongoose';

export interface SenderCompanyDocument extends Document {
  name: string;
  tagline: string;
  senderName: string;
  senderEmail: string;
  phone: string;
  website: string;
  address: string;
  iecOrLicense: string;
  accentHex: string;
  signature: string;
  createdAt: Date;
  updatedAt: Date;
}

const senderCompanySchema = new Schema<SenderCompanyDocument>(
  {
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: '', trim: true },
    senderName: { type: String, required: true, trim: true },
    senderEmail: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    website: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    iecOrLicense: { type: String, default: '', trim: true },
    accentHex: { type: String, default: '#4f46e5' },
    signature: { type: String, default: '' },
  },
  {
    timestamps: true,
    collection: 'sender_companies',
  }
);

export const SenderCompanyModel =
  mongoose.models.SenderCompany ||
  mongoose.model<SenderCompanyDocument>('SenderCompany', senderCompanySchema);
