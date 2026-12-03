import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { deduplicateIncomingClients } from './utils/dedupUtils.js';
import { resolveCountryMeta } from './utils/countryUtils.js';
import { renderEmailTemplate } from './utils/mailer.js';

describe('TradePulse Backend Utilities & HTTP Contracts', () => {
  it('merges duplicate company names and emails while combining categories', () => {
    const { clients, stats } = deduplicateIncomingClients([
      {
        companyName: 'Al-Futtaim Global Imports',
        contactName: 'Tariq Al Mansoor',
        email: 'tariq@alfuttaim.ae',
        country: 'UAE',
        category: 'Spices & Agro',
        portOrCity: 'Dubai',
        phone: '+971 50 441 8821',
      },
      {
        companyName: 'Al-Futtaim Global Imports LLC',
        contactName: 'Tariq Al Mansoor',
        email: 'TARIQ@alfuttaim.ae',
        country: 'Dubai',
        category: 'Basmati & Grains',
      },
      {
        companyName: 'Invalid Buyer Co',
        email: 'not-an-email',
        country: 'Germany',
      },
    ]);

    expect(stats.rawRows).toBe(3);
    expect(stats.mergedDuplicates).toBe(1);
    expect(stats.uniqueClients).toBe(2);
    expect(stats.invalidEmails).toBe(1);

    expect(clients[0].country).toBe('United Arab Emirates');
    expect(clients[0].categories).toEqual(['Spices & Agro', 'Basmati & Grains']);
    expect(clients[0].category).toBe('Spices & Agro, Basmati & Grains');
    expect(clients[0].phone).toBe('+971 50 441 8821');
  });

  it('normalizes country aliases and renders email templates cleanly', () => {
    expect(resolveCountryMeta('U.S.A.').canonical).toBe('United States');
    expect(resolveCountryMeta('uk').canonical).toBe('United Kingdom');
    expect(resolveCountryMeta('ksa').canonical).toBe('Saudi Arabia');

    const rendered = renderEmailTemplate(
      'Hi {{ContactName}} from {{CompanyName}} in {{Country}} ({{Category}}) — {{MyCompany}}',
      {
        contactName: 'Lukas',
        companyName: 'Hanseatic GmbH',
        country: 'Germany',
        city: 'Hamburg',
        category: 'Auto Components',
        myCompany: 'Aurelia Exports',
        senderName: 'Nirmit',
        signature: 'Best, Nirmit',
      }
    );
    expect(rendered).toBe(
      'Hi Lukas from Hanseatic GmbH in Germany (Auto Components) — Aurelia Exports'
    );
  });

  it('responds cleanly on /api/health, 404 routes, and DB-disconnected guard', async () => {
    const app = createApp();

    const rootRes = await request(app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.body.ok).toBe(true);
    expect(rootRes.body.health).toBe('/api/health');

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.ok).toBe(true);
    expect(healthRes.body.service).toBe('tradepulse-backend');

    const notFoundRes = await request(app).get('/api/does-not-exist');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.ok).toBe(false);

    const dbGuardRes = await request(app).get('/api/clients');
    expect(dbGuardRes.status).toBe(503);
    expect(dbGuardRes.body.ok).toBe(false);
    expect(dbGuardRes.body.error).toContain('MongoDB');
  });
});
