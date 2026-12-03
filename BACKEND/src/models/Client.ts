import mongoose, { Schema, type Document } from 'mongoose';

export interface ClientDocument extends Document {
  dedupKey: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  region: string;
  flag: string;
  category: string;
  categories: string[];
  portOrCity: string;
  phone: string;
  emailValid: boolean;
  sourceFile?: string;
  createdAt: Date;
  updatedAt: Date;
}

const clientSchema = new Schema<ClientDocument>(
  {
    dedupKey: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true, trim: true, index: true },
    contactName: { type: String, default: 'Procurement Team', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true, index: true },
    country: { type: String, required: true, trim: true, index: true },
    region: { type: String, default: 'Global', trim: true },
    flag: { type: String, default: '🌍' },
    category: { type: String, default: 'General Trade', trim: true },
    categories: { type: [String], default: ['General Trade'], index: true },
    portOrCity: { type: String, default: 'Main Port', trim: true },
    phone: { type: String, default: '—', trim: true },
    emailValid: { type: Boolean, default: false, index: true },
    sourceFile: { type: String, default: '' },
  },
  {
    timestamps: true,
    collection: 'clients',
  }
);

clientSchema.index({ country: 1, categories: 1 });

export const ClientModel =
  mongoose.models.Client || mongoose.model<ClientDocument>('Client', clientSchema);
