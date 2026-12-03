import mongoose, { Schema, type Document } from 'mongoose';

export interface EmailTemplateDocument extends Document {
  name: string;
  badge: string;
  description: string;
  subject: string;
  body: string;
  isCustom: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const emailTemplateSchema = new Schema<EmailTemplateDocument>(
  {
    name: { type: String, required: true, trim: true },
    badge: { type: String, default: 'My Saved', trim: true },
    description: { type: String, default: 'Custom saved export template', trim: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    isCustom: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'email_templates',
  }
);

export const EmailTemplateModel =
  mongoose.models.EmailTemplate ||
  mongoose.model<EmailTemplateDocument>('EmailTemplate', emailTemplateSchema);
