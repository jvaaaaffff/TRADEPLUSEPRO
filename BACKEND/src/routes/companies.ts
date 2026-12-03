import { Router } from 'express';
import { z } from 'zod';
import { SenderCompanyModel } from '../models/SenderCompany.js';
import { requireDb } from '../middleware/requireDb.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

export const companiesRouter = Router();
companiesRouter.use(requireDb);

const companySchema = z.object({
  name: z.string().min(1),
  tagline: z.string().optional().default(''),
  senderName: z.string().min(1),
  senderEmail: z.string().email(),
  phone: z.string().optional().default(''),
  website: z.string().optional().default(''),
  address: z.string().optional().default(''),
  iecOrLicense: z.string().optional().default(''),
  accentHex: z.string().optional().default('#4f46e5'),
  signature: z.string().optional().default(''),
});

const DEFAULT_SEED_COMPANIES = [
  {
    name: 'Aurelia Global Exports Pvt. Ltd.',
    tagline: 'Premium Agro, Spices & Processed Foods Exporter',
    senderName: 'Nirmit Shah',
    senderEmail: 'exports@aureliaglobal.com',
    phone: '+91 98250 11223',
    website: 'www.aureliaglobal.com',
    address: '402 Trade Tower, Mundra Port Road, Gujarat, India',
    iecOrLicense: 'IEC: 0819044210 | APEDA Certified',
    accentHex: '#4f46e5',
    signature:
      'Best Regards,\nNirmit Shah — Export Director\nAurelia Global Exports Pvt. Ltd.\nTel: +91 98250 11223 | www.aureliaglobal.com',
  },
  {
    name: 'Meridian Horizon Trading Co.',
    tagline: 'Industrial Components, Ceramics & Packaging Solutions',
    senderName: 'Nirmit Shah',
    senderEmail: 'trade@meridianhorizon.io',
    phone: '+91 98250 88776',
    website: 'www.meridianhorizon.io',
    address: '88 Maritime Plaza, Nhava Sheva Zone, Mumbai, India',
    iecOrLicense: 'IEC: 0317099104 | ISO 9001:2015',
    accentHex: '#059669',
    signature:
      'Warm Regards,\nNirmit Shah — Head of International Trade\nMeridian Horizon Trading Co.\nTel: +91 98250 88776 | www.meridianhorizon.io',
  },
];

companiesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    let items = await SenderCompanyModel.find({}).sort({ createdAt: 1 }).lean();
    if (items.length === 0) {
      const inserted = await SenderCompanyModel.insertMany(DEFAULT_SEED_COMPANIES);
      items = inserted.map((d) => d.toObject());
    }
    res.json({
      ok: true,
      items: items.map((c) => ({
        id: String(c._id),
        name: c.name,
        tagline: c.tagline,
        senderName: c.senderName,
        senderEmail: c.senderEmail,
        phone: c.phone,
        website: c.website,
        address: c.address,
        iecOrLicense: c.iecOrLicense,
        accentHex: c.accentHex,
        signature: c.signature,
      })),
    });
  })
);

companiesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = companySchema.parse(req.body);
    const created = await SenderCompanyModel.create(data);
    res.status(201).json({
      ok: true,
      item: {
        id: String(created._id),
        ...created.toObject(),
      },
    });
  })
);

companiesRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = companySchema.partial().parse(req.body);
    const updated = await SenderCompanyModel.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true }
    );
    if (!updated) {
      throw new HttpError(404, 'Sender company profile not found.');
    }
    res.json({
      ok: true,
      item: {
        id: String(updated._id),
        name: updated.name,
        tagline: updated.tagline,
        senderName: updated.senderName,
        senderEmail: updated.senderEmail,
        phone: updated.phone,
        website: updated.website,
        address: updated.address,
        iecOrLicense: updated.iecOrLicense,
        accentHex: updated.accentHex,
        signature: updated.signature,
      },
    });
  })
);

companiesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const count = await SenderCompanyModel.countDocuments();
    if (count <= 1) {
      throw new HttpError(400, 'At least one sender company profile must remain.');
    }
    const deleted = await SenderCompanyModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new HttpError(404, 'Sender company profile not found.');
    }
    res.json({ ok: true, id: req.params.id });
  })
);
