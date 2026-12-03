import { Router } from 'express';
import { z } from 'zod';
import { CampaignModel, type CampaignLogEntry } from '../models/Campaign.js';
import { MailThreadModel } from '../models/MailThread.js';
import { requireDb } from '../middleware/requireDb.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createTransporter, renderEmailTemplate } from '../utils/mailer.js';
import { env } from '../config/env.js';

export const campaignsRouter = Router();
campaignsRouter.use(requireDb);

const sendCampaignSchema = z.object({
  senderCompany: z.object({
    id: z.string(),
    name: z.string(),
    senderName: z.string(),
    senderEmail: z.string(),
    signature: z.string().optional().default(''),
  }),
  subjectTemplate: z.string().min(1),
  bodyTemplate: z.string().min(1),
  waveSize: z.number().int().min(0).default(100),
  skipAlreadyMailed: z.boolean().optional().default(false),
  recipients: z
    .array(
      z.object({
        id: z.string(),
        companyName: z.string(),
        contactName: z.string().optional().default('Procurement Team'),
        email: z.string().email(),
        country: z.string(),
        flag: z.string().optional().default('🌍'),
        category: z.string().optional().default('General Trade'),
        portOrCity: z.string().optional().default('Main Port'),
      })
    )
    .min(1),
});

campaignsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const docs = await CampaignModel.find({}).sort({ createdAt: -1 }).limit(50).lean();
    res.json({
      ok: true,
      items: docs.map((c) => ({
        id: String(c._id),
        name: c.name,
        createdAt: new Date(c.createdAt).toLocaleString(),
        senderCompanyId: c.senderCompanyId,
        senderCompanyName: c.senderCompanyName,
        targetCountries: c.targetCountries,
        targetCompanyCount: c.targetCompanyCount,
        totalRecipients: c.totalRecipients,
        sentCount: c.sentCount,
        failedCount: c.failedCount,
        subjectTemplate: c.subjectTemplate,
        deliveryMode: c.deliveryMode,
        logs: c.logs,
      })),
    });
  })
);

campaignsRouter.post(
  '/send',
  asyncHandler(async (req, res) => {
    const data = sendCampaignSchema.parse(req.body);
    let targets = data.recipients;

    if (data.skipAlreadyMailed) {
      const existingThreads = await MailThreadModel.find(
        { buyerEmail: { $in: targets.map((t) => t.email.toLowerCase()) } },
        { buyerEmail: 1 }
      ).lean();
      const mailedSet = new Set(existingThreads.map((t) => t.buyerEmail.toLowerCase()));
      targets = targets.filter((t) => !mailedSet.has(t.email.toLowerCase()));
    }

    const transporter = createTransporter();
    const deliveryMode: 'smtp' | 'preview' = transporter ? 'smtp' : 'preview';
    const logs: CampaignLogEntry[] = [];
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    for (const buyer of targets) {
      const renderedSubject = renderEmailTemplate(data.subjectTemplate, {
        contactName: buyer.contactName,
        companyName: buyer.companyName,
        country: buyer.country,
        city: buyer.portOrCity,
        category: buyer.category,
        myCompany: data.senderCompany.name,
        senderName: data.senderCompany.senderName,
        signature: data.senderCompany.signature,
      });

      const renderedBody = renderEmailTemplate(data.bodyTemplate, {
        contactName: buyer.contactName,
        companyName: buyer.companyName,
        country: buyer.country,
        city: buyer.portOrCity,
        category: buyer.category,
        myCompany: data.senderCompany.name,
        senderName: data.senderCompany.senderName,
        signature: data.senderCompany.signature,
      });

      if (transporter) {
        try {
          await transporter.sendMail({
            from: `"${data.senderCompany.name}" <${env.SMTP_FROM_EMAIL || data.senderCompany.senderEmail}>`,
            replyTo: data.senderCompany.senderEmail,
            to: buyer.email,
            subject: renderedSubject,
            text: renderedBody,
          });
          logs.push({
            clientId: buyer.id,
            companyName: buyer.companyName,
            contactName: buyer.contactName,
            email: buyer.email,
            country: buyer.country,
            flag: buyer.flag,
            status: 'sent',
            renderedSubject,
            renderedBody,
            sentAt: nowTime,
          });
        } catch (err) {
          logs.push({
            clientId: buyer.id,
            companyName: buyer.companyName,
            contactName: buyer.contactName,
            email: buyer.email,
            country: buyer.country,
            flag: buyer.flag,
            status: 'failed',
            renderedSubject,
            renderedBody,
            errorMessage: err instanceof Error ? err.message : 'SMTP error',
          });
        }
      } else {
        logs.push({
          clientId: buyer.id,
          companyName: buyer.companyName,
          contactName: buyer.contactName,
          email: buyer.email,
          country: buyer.country,
          flag: buyer.flag,
          status: 'sent',
          renderedSubject,
          renderedBody,
          sentAt: nowTime,
        });
      }
    }

    const targetCountries = Array.from(new Set(targets.map((t) => t.country)));
    const targetCompanyCount = new Set(targets.map((t) => t.companyName)).size;
    const sentCount = logs.filter((l) => l.status === 'sent').length;
    const failedCount = logs.filter((l) => l.status === 'failed').length;

    const campaignDoc = await CampaignModel.create({
      name: `${data.senderCompany.name} — ${targetCountries.slice(0, 3).join(', ')}${targetCountries.length > 3 ? ` +${targetCountries.length - 3}` : ''}`,
      senderCompanyId: data.senderCompany.id,
      senderCompanyName: data.senderCompany.name,
      targetCountries,
      targetCompanyCount,
      totalRecipients: logs.length,
      sentCount,
      failedCount,
      subjectTemplate: data.subjectTemplate,
      deliveryMode,
      logs,
    });

    // Sync outbound threads into MailThread collection
    if (logs.length > 0) {
      const threadDocs = logs.map((log) => ({
        clientId: log.clientId,
        buyerEmail: log.email.toLowerCase(),
        buyerName: log.contactName,
        companyName: log.companyName,
        country: log.country,
        flag: log.flag,
        category:
          targets.find((t) => t.id === log.clientId)?.category ?? 'General Trade',
        campaignId: String(campaignDoc._id),
        campaignName: campaignDoc.name,
        subject: log.renderedSubject,
        status: 'awaiting_reply' as const,
        unreadCount: 0,
        lastUpdated: nowTime,
        messages: [
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            senderName: `${data.senderCompany.senderName} (${data.senderCompany.name})`,
            senderEmail: data.senderCompany.senderEmail,
            toEmail: log.email,
            subject: log.renderedSubject,
            body: log.renderedBody,
            timestamp: nowTime,
            direction: 'outbound' as const,
            isUnread: false,
          },
        ],
      }));
      await MailThreadModel.insertMany(threadDocs);
    }

    res.status(201).json({
      ok: true,
      deliveryMode,
      item: {
        id: String(campaignDoc._id),
        name: campaignDoc.name,
        createdAt: new Date(campaignDoc.createdAt).toLocaleString(),
        senderCompanyId: campaignDoc.senderCompanyId,
        senderCompanyName: campaignDoc.senderCompanyName,
        targetCountries: campaignDoc.targetCountries,
        targetCompanyCount: campaignDoc.targetCompanyCount,
        totalRecipients: campaignDoc.totalRecipients,
        sentCount: campaignDoc.sentCount,
        failedCount: campaignDoc.failedCount,
        subjectTemplate: campaignDoc.subjectTemplate,
        deliveryMode: campaignDoc.deliveryMode,
        logs: campaignDoc.logs,
      },
    });
  })
);
