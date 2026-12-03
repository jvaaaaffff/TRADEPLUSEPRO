import { Router } from 'express';
import { z } from 'zod';
import { EmailTemplateModel } from '../models/EmailTemplate.js';
import { requireDb } from '../middleware/requireDb.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

export const templatesRouter = Router();
templatesRouter.use(requireDb);

const templateSchema = z.object({
  name: z.string().min(1),
  badge: z.string().optional().default('My Saved'),
  description: z.string().optional().default('Custom saved export template'),
  subject: z.string().min(1),
  body: z.string().min(1),
  isCustom: z.boolean().optional().default(true),
});

templatesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await EmailTemplateModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      ok: true,
      items: items.map((t) => ({
        id: String(t._id),
        name: t.name,
        badge: t.badge,
        description: t.description,
        subject: t.subject,
        body: t.body,
        isCustom: t.isCustom,
      })),
    });
  })
);

templatesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = templateSchema.parse(req.body);
    const created = await EmailTemplateModel.create(data);
    res.status(201).json({
      ok: true,
      item: {
        id: String(created._id),
        name: created.name,
        badge: created.badge,
        description: created.description,
        subject: created.subject,
        body: created.body,
        isCustom: created.isCustom,
      },
    });
  })
);

templatesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const deleted = await EmailTemplateModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new HttpError(404, 'Template not found.');
    }
    res.json({ ok: true, id: req.params.id });
  })
);
