import type {
  CampaignRecipientLog,
  ClientRecord,
  EmailTemplate,
  SenderCompanyProfile,
} from '../types/trade';

export const DEFAULT_SENDER_COMPANIES: SenderCompanyProfile[] = [
  {
    id: 'comp-1',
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
    id: 'comp-2',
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

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'tpl-quote',
    name: 'FOB / CIF Price Quotation',
    badge: 'Best Seller',
    description: 'Send updated container pricing & MOQ tailored to their country.',
    subject: 'Updated FOB/CIF Export Price List for {{Country}} — {{MyCompany}}',
    body: `Dear {{ContactName}},

Greetings from {{MyCompany}}!

We are pleased to share our Q4 export pricing and container availability specially curated for {{CompanyName}} in {{Country}} ({{City}}).

Given your active sourcing in {{Category}}, we have reserved priority allocation for 20ft & 40ft FCL shipments with fast transit to {{City}}:

• Competitive FOB & CIF pricing locked for 21 days
• Flexible MOQ & custom private-label packaging
• Full SGS / Phytosanitary & Certificate of Origin documentation

Please reply with your target volume so we can send a formal Proforma Invoice for {{CompanyName}} within 24 hours.

{{Signature}}`,
  },
  {
    id: 'tpl-catalog',
    name: 'New Season Catalog Launch',
    badge: 'Product Launch',
    description: 'Introduce new SKUs & request sample dispatch approval.',
    subject: '2026 Export Catalog & Free Sample Offer for {{CompanyName}} ({{Country}})',
    body: `Hello {{ContactName}},

Hope business at {{CompanyName}} is thriving!

At {{MyCompany}}, we have just launched our 2026 export line across {{Category}} tailored to meet import compliance standards in {{Country}}.

Would you like us to courier a complimentary sample kit directly to your {{City}} office so your procurement team can evaluate our latest quality grades?

Let me know a convenient date for a quick 10-minute call this week.

{{Signature}}`,
  },
  {
    id: 'tpl-vessel',
    name: 'Container Slot & Shipment Alert',
    badge: 'Urgent',
    description: 'Notify regional importers about open vessel space & quick dispatch.',
    subject: 'Priority Vessel Slot Available for {{Country}} — Dispatch This Week',
    body: `Dear {{ContactName}},

We have confirmed priority vessel space departing next week bound for {{City}}, {{Country}}, and wanted to offer {{CompanyName}} first preference on consolidation or full-container booking for {{Category}}.

Confirming your purchase order within the next 72 hours guarantees:
1. Immediate stuffing & pre-shipment inspection
2. Zero port-delay surcharge
3. Express B/L release upon dispatch

Reply directly to this email if you would like us to hold capacity for {{CompanyName}}.

{{Signature}}`,
  },
  {
    id: 'tpl-followup',
    name: 'Trade Fair / Reconnect Follow-up',
    badge: 'Relationship',
    description: 'Warm check-in to reactivate past buyers or trade show leads.',
    subject: 'Checking in on {{CompanyName}}’s upcoming {{Category}} requirements',
    body: `Hi {{ContactName}},

It has been a pleasure keeping {{CompanyName}} in our {{Country}} partner network.

As you plan your upcoming import schedule for {{Category}}, {{MyCompany}} would love to submit a comparative quote for your next tender or replenishment cycle.

Simply share your target specs or last bill-of-materials, and we will beat both lead time and landed cost to {{City}}.

{{Signature}}`,
  },
];

export const MERGE_TAGS = [
  { tag: '{{ContactName}}', label: 'Contact Person' },
  { tag: '{{CompanyName}}', label: 'Client Company' },
  { tag: '{{Country}}', label: 'Country' },
  { tag: '{{City}}', label: 'Port / City' },
  { tag: '{{Category}}', label: 'Product / Category' },
  { tag: '{{MyCompany}}', label: 'My Company Name' },
  { tag: '{{Signature}}', label: 'My Signature' },
];

export function renderTemplateForClient(
  template: string,
  client: ClientRecord,
  senderCompany: SenderCompanyProfile
): string {
  const replacements: Record<string, string> = {
    '{{ContactName}}': client.contactName || 'Procurement Team',
    '{{CompanyName}}': client.companyName || 'Valued Partner',
    '{{Country}}': client.country || 'your market',
    '{{City}}': client.portOrCity || 'your port',
    '{{Category}}': client.category || 'our export line',
    '{{MyCompany}}': senderCompany.name,
    '{{SenderName}}': senderCompany.senderName,
    '{{Signature}}': senderCompany.signature,
  };

  let output = template;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}

export function downloadDispatchCsv(logs: CampaignRecipientLog[], campaignName: string): void {
  const headers = ['Company Name', 'Contact Name', 'Email', 'Country', 'Status', 'Subject', 'Sent At'];
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const lines = [
    headers.join(','),
    ...logs.map((log) =>
      [
        escapeCsv(log.companyName),
        escapeCsv(log.contactName),
        escapeCsv(log.email),
        escapeCsv(log.country),
        escapeCsv(log.status.toUpperCase()),
        escapeCsv(log.renderedSubject),
        escapeCsv(log.sentAt ?? ''),
      ].join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${campaignName.replace(/[^a-z0-9]+/gi, '_')}_Dispatch_Log.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function buildGmailComposeUrl(to: string, subject: string, body: string): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildMailtoUrl(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
