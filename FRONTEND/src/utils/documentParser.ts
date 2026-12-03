import type { ParsedSheetRaw } from '../types/trade';
import { detectCountryInText } from './countryUtils';
import { autoDetectMapping, parseExcelFile } from './excelParser';

export const ACCEPTED_DOCUMENT_EXTENSIONS =
  '.xlsx,.xls,.csv,.tsv,.ods,.xlsm,.xlsb,.pdf,.docx,.doc,.txt,.rtf,.json';

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : '';
}

function parseDelimitedTextToTable(
  lines: string[]
): { headers: string[]; rows: Record<string, string>[] } | null {
  const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
  if (cleanLines.length < 2) return null;

  // Test common table delimiters: tab, pipe, semicolon, comma, or 2+ spaces
  const candidates: Array<{ split: (s: string) => string[]; minCols: number }> = [
    { split: (s) => s.split('\t').map((c) => c.trim()), minCols: 2 },
    { split: (s) => s.split('|').map((c) => c.trim()).filter((c, i, arr) => !(i === 0 && c === '') && !(i === arr.length - 1 && c === '')), minCols: 2 },
    { split: (s) => s.split(';').map((c) => c.trim()), minCols: 2 },
    { split: (s) => s.split(',').map((c) => c.trim().replace(/^"|"$/g, '')), minCols: 3 },
    { split: (s) => s.split(/\s{2,}/).map((c) => c.trim()), minCols: 3 },
  ];

  for (const cand of candidates) {
    const headerParts = cand.split(cleanLines[0]);
    if (headerParts.length < cand.minCols) continue;

    // Header row shouldn't itself look like an email address
    const headerLooksLikeData = headerParts.some((h) => /@/.test(h));
    if (headerLooksLikeData) continue;

    const headers = headerParts.map((h, i) => h || `Column ${i + 1}`);
    const parsedRows: Record<string, string>[] = [];

    for (let i = 1; i < cleanLines.length; i++) {
      const cells = cand.split(cleanLines[i]);
      if (cells.length < 2) continue;
      const rowObj: Record<string, string> = {};
      headers.forEach((header, idx) => {
        rowObj[header] = cells[idx] ?? '';
      });
      parsedRows.push(rowObj);
    }

    if (parsedRows.length >= 1) {
      return { headers, rows: parsedRows };
    }
  }

  return null;
}

function extractContactsFromUnstructuredLines(
  lines: string[]
): { headers: string[]; rows: Record<string, string>[] } {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const phoneRegex = /(?:\+?\d[\d\s()-]{6,}\d)/;
  const headers = [
    'Company Name',
    'Contact Person',
    'Email',
    'Country',
    'Category',
    'City',
    'Phone',
  ];
  const rows: Record<string, string>[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const emails = line.match(emailRegex);
    if (!emails || emails.length === 0) continue;

    // Gather context from previous line + current line + next line
    const prevLine = i > 0 ? lines[i - 1].trim() : '';
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';
    const context = `${prevLine} ${line} ${nextLine}`;

    for (const email of emails) {
      const country = detectCountryInText(line) || detectCountryInText(context) || 'Global';
      const phoneMatch = line.match(phoneRegex) || context.match(phoneRegex);
      const phone = phoneMatch ? phoneMatch[0].trim() : '—';

      // Strip email, phone, and separators from current line to infer Company / Contact
      let remainder = line
        .replace(email, '')
        .replace(phone !== '—' ? phone : '', '')
        .replace(/[|•;<>()[\]]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!remainder && prevLine && !emailRegex.test(prevLine)) {
        remainder = prevLine.replace(/[|•]/g, ' ').trim();
      }

      const parts = remainder
        .split(/[-–,/]/)
        .map((p) => p.trim())
        .filter((p) => p.length > 1 && p.toLowerCase() !== country.toLowerCase());

      const domainCompany = email.split('@')[1]?.split('.')[0] ?? 'Buyer';
      const fallbackCompany =
        domainCompany.charAt(0).toUpperCase() + domainCompany.slice(1) + ' Trading';

      const companyName = parts[0] || fallbackCompany;
      const contactName = parts[1] || 'Procurement Team';

      rows.push({
        'Company Name': companyName,
        'Contact Person': contactName,
        Email: email.trim(),
        Country: country,
        Category: 'General Trade',
        City: 'Main Port',
        Phone: phone,
      });
    }
  }

  return { headers, rows };
}

function buildParsedResult(
  fileName: string,
  sheetName: string,
  headers: string[],
  rows: Record<string, string>[]
): ParsedSheetRaw {
  if (rows.length === 0) {
    throw new Error(
      `No buyer rows or email contacts were found in "${fileName}". Make sure the document contains client names, countries, or emails.`
    );
  }
  return {
    fileName,
    sheetNames: [sheetName],
    activeSheet: sheetName,
    headers,
    rows,
    detectedMapping: autoDetectMapping(headers),
  };
}

function parseLinesToSheet(fileName: string, label: string, lines: string[]): ParsedSheetRaw {
  const delimited = parseDelimitedTextToTable(lines);
  if (delimited && delimited.rows.length > 0) {
    return buildParsedResult(fileName, label, delimited.headers, delimited.rows);
  }
  const extracted = extractContactsFromUnstructuredLines(lines);
  return buildParsedResult(fileName, label, extracted.headers, extracted.rows);
}

async function parsePdfFile(file: File): Promise<ParsedSheetRaw> {
  const [pdfjsLib, workerUrlMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();

    interface PositionedItem {
      str: string;
      x: number;
      y: number;
    }

    const items: PositionedItem[] = [];
    for (const rawItem of textContent.items) {
      if ('str' in rawItem && rawItem.str.trim()) {
        const transform = rawItem.transform as number[];
        items.push({
          str: rawItem.str,
          x: transform[4] ?? 0,
          y: Math.round(transform[5] ?? 0),
        });
      }
    }

    // Group items by Y coordinate (tolerance 4px)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lineGroups: PositionedItem[][] = [];
    for (const item of items) {
      const lastGroup = lineGroups[lineGroups.length - 1];
      if (!lastGroup || Math.abs(lastGroup[0].y - item.y) > 4) {
        lineGroups.push([item]);
      } else {
        lastGroup.push(item);
      }
    }

    for (const group of lineGroups) {
      group.sort((a, b) => a.x - b.x);
      let lineStr = '';
      let prevEndX = -1;
      for (const item of group) {
        if (prevEndX >= 0 && item.x - prevEndX > 18) {
          lineStr += '  '; // preserve wide table gap for delimited detection
        } else if (prevEndX >= 0) {
          lineStr += ' ';
        }
        lineStr += item.str.trim();
        prevEndX = item.x + item.str.length * 4;
      }
      if (lineStr.trim()) allLines.push(lineStr.trim());
    }
  }

  return parseLinesToSheet(file.name, 'PDF Document', allLines);
}

async function parseDocxFile(file: File): Promise<ParsedSheetRaw> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const htmlResult = await mammoth.convertToHtml({ arrayBuffer });

  if (htmlResult.value && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(htmlResult.value, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));

    if (tables.length > 0) {
      const table = tables[0];
      const trs = Array.from(table.querySelectorAll('tr'));
      if (trs.length >= 2) {
        const headerCells = Array.from(trs[0].querySelectorAll('th, td')).map(
          (cell, i) => cell.textContent?.trim() || `Column ${i + 1}`
        );
        const rows: Record<string, string>[] = [];
        for (let r = 1; r < trs.length; r++) {
          const cells = Array.from(trs[r].querySelectorAll('td, th')).map(
            (cell) => cell.textContent?.trim() || ''
          );
          if (cells.every((c) => !c)) continue;
          const rowObj: Record<string, string> = {};
          headerCells.forEach((h, idx) => {
            rowObj[h] = cells[idx] ?? '';
          });
          rows.push(rowObj);
        }
        if (rows.length > 0) {
          return buildParsedResult(file.name, 'Word Table', headerCells, rows);
        }
      }
    }
  }

  const rawTextResult = await mammoth.extractRawText({ arrayBuffer });
  const lines = rawTextResult.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return parseLinesToSheet(file.name, 'Word Document', lines);
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\{\*?\\[^{}]+}|[{}]|\\'[0-9a-fA-F]{2}|\\[a-z]+-?\d* ?/g, ' ')
    .replace(/[ \t]+/g, ' ');
}

async function parseTextLikeFile(file: File, ext: string): Promise<ParsedSheetRaw> {
  const raw = await file.text();
  const cleaned = ext === 'rtf' ? stripRtf(raw) : raw.replace(/[^\x20-\x7E\r\n\t\u00A0-\uFFFF]/g, ' ');
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return parseLinesToSheet(file.name, `${ext.toUpperCase()} Document`, lines);
}

async function parseJsonFile(file: File): Promise<ParsedSheetRaw> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as unknown;
  let arr: unknown[] = [];

  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const candidate = obj.clients ?? obj.items ?? obj.data ?? obj.buyers ?? obj.records;
    if (Array.isArray(candidate)) arr = candidate;
  }

  if (arr.length === 0) {
    throw new Error('JSON file must contain an array of client objects.');
  }

  const headerSet = new Set<string>();
  const rows: Record<string, string>[] = arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const row: Record<string, string> = {};
      for (const [k, v] of Object.entries(item)) {
        headerSet.add(k);
        row[k] = String(v ?? '').trim();
      }
      return row;
    });

  return buildParsedResult(file.name, 'JSON Import', Array.from(headerSet), rows);
}

export async function parseAnyDocumentFile(
  file: File,
  sheetNameOverride?: string
): Promise<ParsedSheetRaw> {
  const ext = getExtension(file.name);

  if (['xlsx', 'xls', 'csv', 'tsv', 'ods', 'xlsm', 'xlsb'].includes(ext)) {
    return parseExcelFile(file, sheetNameOverride);
  }
  if (ext === 'pdf') {
    return parsePdfFile(file);
  }
  if (ext === 'docx') {
    return parseDocxFile(file);
  }
  if (ext === 'json') {
    return parseJsonFile(file);
  }
  if (['txt', 'rtf', 'doc'].includes(ext)) {
    return parseTextLikeFile(file, ext);
  }

  // Fallback: attempt spreadsheet first, then text extraction
  try {
    return await parseExcelFile(file, sheetNameOverride);
  } catch {
    return parseTextLikeFile(file, ext || 'TEXT');
  }
}
