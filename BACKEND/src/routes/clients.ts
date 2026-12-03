import { Router } from 'express';
import { z } from 'zod';
import { ClientModel, type ClientDocument } from '../models/Client.js';
import { requireDb } from '../middleware/requireDb.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { resolveCountryMeta } from '../utils/countryUtils.js';
import {
  computeDedupKey,
  deduplicateIncomingClients,
  isValidEmail,
  splitCategories,
} from '../utils/dedupUtils.js';

export const clientsRouter = Router();

clientsRouter.use(requireDb);

const clientItemSchema = z.object({
  companyName: z.string().optional().default('Unnamed Buyer'),
  contactName: z.string().optional().default('Procurement Team'),
  email: z.string().optional().default(''),
  country: z.string().optional().default(''),
  category: z.string().optional().default('General Trade'),
  portOrCity: z.string().optional().default('Main Port'),
  phone: z.string().optional().default('—'),
  sourceFile: z.string().optional().default(''),
});

const bulkUploadSchema = z.object({
  mode: z.enum(['merge', 'replace']).default('merge'),
  sourceFile: z.string().optional().default('Uploaded_Sheet.xlsx'),
  clients: z.array(clientItemSchema).min(1).max(50000),
});

function formatClientDto(doc: ClientDocument | (Record<string, unknown> & { _id: unknown })) {
  return {
    id: String(doc._id),
    companyName: doc.companyName,
    contactName: doc.contactName,
    email: doc.email,
    country: doc.country,
    region: doc.region,
    flag: doc.flag,
    category: doc.category,
    categories: doc.categories,
    portOrCity: doc.portOrCity,
    phone: doc.phone,
    emailValid: doc.emailValid,
    sourceFile: doc.sourceFile,
  };
}

// GET /api/clients?page=1&limit=100&country=ALL&category=ALL&search=&sortBy=country&sortDir=asc&invalidOnly=false
clientsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(5000, Math.max(1, Number(req.query.limit) || 1000));
    const country = String(req.query.country || 'ALL').trim();
    const category = String(req.query.category || 'ALL').trim();
    const search = String(req.query.search || '').trim();
    const invalidOnly = String(req.query.invalidOnly || 'false') === 'true';

    const allowedSortKeys = new Set([
      'country',
      'companyName',
      'contactName',
      'email',
      'category',
      'portOrCity',
      'createdAt',
    ]);
    const rawSortBy = String(req.query.sortBy || 'country');
    const sortBy = allowedSortKeys.has(rawSortBy) ? rawSortBy : 'country';
    const sortDir = String(req.query.sortDir || 'asc') === 'desc' ? -1 : 1;

    const filter: Record<string, unknown> = {};
    if (country !== 'ALL' && country !== '') filter.country = country;
    if (category !== 'ALL' && category !== '') filter.categories = category;
    if (invalidOnly) filter.emailValid = false;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { companyName: regex },
        { contactName: regex },
        { email: regex },
        { country: regex },
        { category: regex },
        { portOrCity: regex },
      ];
    }

    const [items, total] = await Promise.all([
      ClientModel.find(filter)
        .sort({ [sortBy]: sortDir })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ClientModel.countDocuments(filter),
    ]);

    res.json({
      ok: true,
      items: items.map((d) => formatClientDto(d as Record<string, unknown> & { _id: unknown })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

// GET /api/clients/analytics — MongoDB Aggregation for Country % and Category %
clientsRouter.get(
  '/analytics',
  asyncHandler(async (_req, res) => {
    const [totalClients, countryAgg, categoryAgg] = await Promise.all([
      ClientModel.countDocuments(),
      ClientModel.aggregate([
        {
          $group: {
            _id: '$country',
            flag: { $first: '$flag' },
            region: { $first: '$region' },
            count: { $sum: 1 },
            validEmailCount: {
              $sum: { $cond: ['$emailValid', 1, 0] },
            },
          },
        },
        { $sort: { count: -1 } },
      ]),
      ClientModel.aggregate([
        { $unwind: '$categories' },
        {
          $group: {
            _id: '$categories',
            count: { $sum: 1 },
            countries: { $addToSet: '$country' },
            validEmailCount: {
              $sum: { $cond: ['$emailValid', 1, 0] },
            },
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      ok: true,
      totalClients,
      byCountry: countryAgg.map((row) => ({
        country: row._id,
        flag: row.flag || '🌍',
        region: row.region || 'Global',
        count: row.count,
        validEmailCount: row.validEmailCount,
        percentage:
          totalClients > 0 ? Math.round((row.count / totalClients) * 1000) / 10 : 0,
      })),
      byCategory: categoryAgg.map((row) => ({
        category: row._id,
        count: row.count,
        countriesCount: Array.isArray(row.countries) ? row.countries.length : 0,
        validEmailCount: row.validEmailCount,
        percentage:
          totalClients > 0 ? Math.round((row.count / totalClients) * 1000) / 10 : 0,
      })),
    });
  })
);

// POST /api/clients/bulk-upload
clientsRouter.post(
  '/bulk-upload',
  asyncHandler(async (req, res) => {
    const payload = bulkUploadSchema.parse(req.body);
    const rowsWithFile = payload.clients.map((c) => ({
      ...c,
      sourceFile: c.sourceFile || payload.sourceFile,
    }));

    const { clients: deduped, stats } = deduplicateIncomingClients(rowsWithFile);

    if (payload.mode === 'replace') {
      await ClientModel.deleteMany({});
    }

    if (deduped.length > 0) {
      // Check existing keys when merging so categories combine seamlessly
      const keys = deduped.map((d) => d.dedupKey);
      const existingDocs =
        payload.mode === 'merge'
          ? await ClientModel.find({ dedupKey: { $in: keys } }).lean()
          : [];
      const existingByKey = new Map(existingDocs.map((d) => [d.dedupKey, d]));

      const ops = deduped.map((item) => {
        const prev = existingByKey.get(item.dedupKey);
        const mergedCats = prev
          ? Array.from(
              new Set([
                ...(prev.categories || []).filter((c: string) => c !== 'General Trade'),
                ...item.categories.filter((c) => c !== 'General Trade'),
              ])
            )
          : item.categories;
        const finalCats = mergedCats.length > 0 ? mergedCats : ['General Trade'];

        return {
          updateOne: {
            filter: { dedupKey: item.dedupKey },
            update: {
              $set: {
                dedupKey: item.dedupKey,
                companyName: prev?.companyName || item.companyName,
                contactName:
                  prev?.contactName && prev.contactName !== 'Procurement Team'
                    ? prev.contactName
                    : item.contactName,
                email: item.email,
                country: item.country,
                region: item.region,
                flag: item.flag,
                categories: finalCats,
                category: finalCats.join(', '),
                portOrCity:
                  prev?.portOrCity && prev.portOrCity !== 'Main Port'
                    ? prev.portOrCity
                    : item.portOrCity,
                phone: prev?.phone && prev.phone !== '—' ? prev.phone : item.phone,
                emailValid: item.emailValid,
                sourceFile: item.sourceFile,
              },
            },
            upsert: true,
          },
        };
      });

      await ClientModel.bulkWrite(ops, { ordered: false });
    }

    const allSaved = await ClientModel.find({}).sort({ country: 1 }).lean();

    res.status(201).json({
      ok: true,
      stats: {
        ...stats,
        totalInDatabase: allSaved.length,
      },
      items: allSaved.map((d) =>
        formatClientDto(d as Record<string, unknown> & { _id: unknown })
      ),
    });
  })
);

// POST /api/clients — Add a single buyer
clientsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = clientItemSchema.parse(req.body);
    const meta = resolveCountryMeta(parsed.country);
    const email = parsed.email.trim().toLowerCase();
    const categories = splitCategories(parsed.category);
    const dedupKey = computeDedupKey({
      email,
      companyName: parsed.companyName,
      country: meta.canonical,
    });

    const doc = await ClientModel.findOneAndUpdate(
      { dedupKey },
      {
        $set: {
          dedupKey,
          companyName: parsed.companyName.trim() || 'Unnamed Buyer',
          contactName: parsed.contactName.trim() || 'Procurement Team',
          email,
          country: meta.canonical,
          region: meta.region,
          flag: meta.flag,
          categories,
          category: categories.join(', '),
          portOrCity: parsed.portOrCity.trim() || 'Main Port',
          phone: parsed.phone.trim() || '—',
          emailValid: isValidEmail(email),
          sourceFile: parsed.sourceFile || 'Manual Entry',
        },
      },
      { new: true, upsert: true }
    );

    res.status(201).json({
      ok: true,
      item: formatClientDto(doc),
    });
  })
);

// PATCH /api/clients/:id — Inline edit buyer
clientsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const parsed = clientItemSchema.partial().parse(req.body);
    const existing = await ClientModel.findById(req.params.id);
    if (!existing) {
      throw new HttpError(404, 'Buyer record not found.');
    }

    const countryInput = parsed.country ?? existing.country;
    const meta = resolveCountryMeta(countryInput);
    const email = (parsed.email ?? existing.email).trim().toLowerCase();
    const companyName = (parsed.companyName ?? existing.companyName).trim() || 'Unnamed Buyer';
    const categories = splitCategories(parsed.category ?? existing.category);

    existing.companyName = companyName;
    existing.contactName = (parsed.contactName ?? existing.contactName).trim() || 'Procurement Team';
    existing.email = email;
    existing.country = meta.canonical;
    existing.region = meta.region;
    existing.flag = meta.flag;
    existing.categories = categories;
    existing.category = categories.join(', ');
    existing.portOrCity = (parsed.portOrCity ?? existing.portOrCity).trim() || 'Main Port';
    existing.phone = (parsed.phone ?? existing.phone).trim() || '—';
    existing.emailValid = isValidEmail(email);
    existing.dedupKey = computeDedupKey({ email, companyName, country: meta.canonical });

    await existing.save();

    res.json({
      ok: true,
      item: formatClientDto(existing),
    });
  })
);

// POST /api/clients/bulk-delete
clientsRouter.post(
  '/bulk-delete',
  asyncHandler(async (req, res) => {
    const { ids } = z.object({ ids: z.array(z.string()).min(1) }).parse(req.body);
    const result = await ClientModel.deleteMany({ _id: { $in: ids } });
    res.json({ ok: true, deletedCount: result.deletedCount });
  })
);

// DELETE /api/clients/:id
clientsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const deleted = await ClientModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new HttpError(404, 'Buyer record not found.');
    }
    res.json({ ok: true, id: req.params.id });
  })
);

// DELETE /api/clients — Clear all buyers
clientsRouter.delete(
  '/',
  asyncHandler(async (_req, res) => {
    const result = await ClientModel.deleteMany({});
    res.json({ ok: true, deletedCount: result.deletedCount });
  })
);
