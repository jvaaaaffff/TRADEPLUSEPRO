import { Router } from 'express';
import { z } from 'zod';
import {
  MailThreadModel,
  type MailThreadDocument,
  type ThreadMessageEntry,
} from '../models/MailThread.js';
import { ClientModel } from '../models/Client.js';
import { requireDb } from '../middleware/requireDb.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { createTransporter } from '../utils/mailer.js';
import { env } from '../config/env.js';

export const inboxRouter = Router();
inboxRouter.use(requireDb);

function formatThreadDto(t: MailThreadDocument | (Record<string, unknown> & { _id: unknown })) {
  return {
    id: String(t._id),
    clientId: t.clientId,
    buyerEmail: t.buyerEmail,
    buyerName: t.buyerName,
    companyName: t.companyName,
    country: t.country,
    flag: t.flag,
    category: t.category,
    campaignId: t.campaignId,
    campaignName: t.campaignName,
    subject: t.subject,
    status: t.status,
    unreadCount: t.unreadCount,
    lastUpdated: t.lastUpdated,
    messages: t.messages,
  };
}

inboxRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const threads = await MailThreadModel.find({}).sort({ updatedAt: -1 }).limit(500).lean();

    const totalSent = threads.length;
    let totalReplied = 0;
    let hotLeads = 0;
    let awaitingReply = 0;
    const countryMap = new Map<
      string,
      { country: string; flag: string; sent: number; replied: number; hotLeads: number; ratePct: number }
    >();

    for (const thread of threads) {
      const replied = thread.status === 'replied' || thread.status === 'hot_lead';
      if (replied) totalReplied += 1;
      else awaitingReply += 1;
      if (thread.status === 'hot_lead') hotLeads += 1;

      const entry = countryMap.get(thread.country) ?? {
        country: thread.country,
        flag: thread.flag || '🌍',
        sent: 0,
        replied: 0,
        hotLeads: 0,
        ratePct: 0,
      };
      entry.sent += 1;
      if (replied) entry.replied += 1;
      if (thread.status === 'hot_lead') entry.hotLeads += 1;
      entry.ratePct = entry.sent > 0 ? Math.round((entry.replied / entry.sent) * 100) : 0;
      countryMap.set(thread.country, entry);
    }

    res.json({
      ok: true,
      items: threads.map((d) =>
        formatThreadDto(d as Record<string, unknown> & { _id: unknown })
      ),
      analytics: {
        totalSent,
        totalReplied,
        hotLeads,
        awaitingReply,
        responseRatePct:
          totalSent > 0 ? Math.round((totalReplied / totalSent) * 1000) / 10 : 0,
        byCountry: Array.from(countryMap.values()).sort(
          (a, b) => b.replied - a.replied || b.sent - a.sent
        ),
      },
    });
  })
);

inboxRouter.post(
  '/:id/reply',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      direction: z.enum(['outbound', 'inbound']).default('outbound'),
      senderName: z.string().min(1),
      senderEmail: z.string().email(),
      body: z.string().min(1),
    });
    const data = schema.parse(req.body);
    const thread = await MailThreadModel.findById(req.params.id);
    if (!thread) {
      throw new HttpError(404, 'Conversation thread not found.');
    }

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const subjectLine = thread.subject.startsWith('Re:')
      ? thread.subject
      : `Re: ${thread.subject}`;

    if (data.direction === 'outbound') {
      const transporter = createTransporter();
      if (transporter) {
        await transporter.sendMail({
          from: `"${data.senderName}" <${env.SMTP_FROM_EMAIL || data.senderEmail}>`,
          replyTo: data.senderEmail,
          to: thread.buyerEmail,
          subject: subjectLine,
          text: data.body,
        });
      }
    } else {
      thread.status = 'replied';
    }

    thread.lastUpdated = nowLabel;
    thread.messages.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: data.senderName,
      senderEmail: data.senderEmail,
      toEmail: data.direction === 'outbound' ? thread.buyerEmail : data.senderEmail,
      subject: subjectLine,
      body: data.body,
      timestamp: nowLabel,
      direction: data.direction,
      isUnread: false,
    });

    await thread.save();
    res.json({ ok: true, item: formatThreadDto(thread) });
  })
);

inboxRouter.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(['awaiting_reply', 'replied', 'hot_lead']).optional(),
      markRead: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    const thread = await MailThreadModel.findById(req.params.id);
    if (!thread) {
      throw new HttpError(404, 'Conversation thread not found.');
    }

    if (data.status) thread.status = data.status;
    if (data.markRead) {
      thread.unreadCount = 0;
      thread.messages = thread.messages.map((m: ThreadMessageEntry) => ({
        ...m,
        isUnread: false,
      }));
    }

    await thread.save();
    res.json({ ok: true, item: formatThreadDto(thread) });
  })
);

inboxRouter.post(
  '/simulate-replies',
  asyncHandler(async (req, res) => {
    const senderEmail = String(req.body?.senderEmail || 'exports@aureliaglobal.com');
    const senderName = String(req.body?.senderName || 'Aurelia Global Exports');

    let threads = await MailThreadModel.find({}).sort({ createdAt: -1 }).limit(50).lean();
    if (threads.length === 0) {
      const sampleBuyers = await ClientModel.find({ emailValid: true }).limit(8).lean();
      if (sampleBuyers.length > 0) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        await MailThreadModel.insertMany(
          sampleBuyers.map((c) => ({
            clientId: String(c._id),
            buyerEmail: c.email,
            buyerName: c.contactName,
            companyName: c.companyName,
            country: c.country,
            flag: c.flag,
            category: c.category,
            subject: `FOB/CIF Export Quotation for ${c.country} — ${senderName}`,
            status: 'awaiting_reply',
            unreadCount: 0,
            lastUpdated: now,
            messages: [
              {
                id: `seed-${String(c._id)}`,
                senderName,
                senderEmail,
                toEmail: c.email,
                subject: `FOB/CIF Export Quotation for ${c.country}`,
                body: `Dear ${c.contactName},\n\nSharing our export quotation for ${c.companyName} (${c.country}).`,
                timestamp: now,
                direction: 'outbound',
              },
            ],
          }))
        );
        threads = await MailThreadModel.find({}).sort({ createdAt: -1 }).limit(50).lean();
      }
    }

    const awaiting = threads.filter((t) => t.status === 'awaiting_reply');
    const toReply = awaiting.slice(0, Math.min(4, Math.max(1, Math.ceil(awaiting.length * 0.4))));
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    for (let i = 0; i < toReply.length; i++) {
      const t = toReply[i];
      const isHot = i % 2 === 0;
      await MailThreadModel.findByIdAndUpdate(t._id, {
        $set: {
          status: isHot ? 'hot_lead' : 'replied',
          lastUpdated: nowLabel,
        },
        $inc: { unreadCount: 1 },
        $push: {
          messages: {
            id: `sim-${Date.now()}-${i}`,
            senderName: `${t.buyerName} (${t.companyName})`,
            senderEmail: t.buyerEmail,
            toEmail: senderEmail,
            subject: `Re: ${t.subject}`,
            body: isHot
              ? `Dear Export Team,\n\nThank you for the ${t.country} quote! Please send a Proforma Invoice for 1x40ft container of ${t.category}.\n\nRegards,\n${t.buyerName}`
              : `Hello,\n\nReceived your catalog at ${t.companyName}. Please share your MOQ and SGS inspection details for ${t.category}.\n\nThanks,\n${t.buyerName}`,
            timestamp: nowLabel,
            direction: 'inbound',
            isUnread: true,
          },
        },
      });
    }

    const updated = await MailThreadModel.find({}).sort({ updatedAt: -1 }).limit(200).lean();
    res.json({
      ok: true,
      items: updated.map((d) =>
        formatThreadDto(d as Record<string, unknown> & { _id: unknown })
      ),
    });
  })
);
