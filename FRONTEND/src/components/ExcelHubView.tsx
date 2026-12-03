import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  Download,
  Sparkles,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Send,
  ChevronDown,
  ChevronUp,
  Layers,
  Globe,
  Database,
  Zap,
  Users,
  ArrowRight,
  PieChart,
  Loader2,
  FileText,
} from 'lucide-react';
import type {
  CategorySegment,
  ClientRecord,
  ColumnMapping,
  CountrySegment,
  ParsedSheetRaw,
  UploadDedupStats,
} from '../types/trade';
import { downloadSampleExcelTemplate } from '../utils/excelParser';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  parseAnyDocumentFile,
} from '../utils/documentParser';

interface ExcelHubViewProps {
  clients: ClientRecord[];
  countrySegments: CountrySegment[];
  categorySegments: CategorySegment[];
  rawSheet: ParsedSheetRaw | null;
  activeMapping: ColumnMapping | null;
  fileName: string;
  uploadStats: UploadDedupStats | null;
  onSheetParsed: (raw: ParsedSheetRaw, file: File, mode: 'replace' | 'merge') => void;
  onMappingChange: (mapping: ColumnMapping) => void;
  onSwitchWorksheet: (sheetName: string) => void;
  onLoadSampleData: () => void;
  onLoadBulk1200Data: () => void;
  onViewBuyersForCountry: (country: string) => void;
  onViewBuyersForCategory: (category: string) => void;
  onViewAllBuyers: () => void;
  onComposeForCountry: (country: string) => void;
  onComposeForCategory: (category: string) => void;
  onComposeAll: () => void;
}

const SEGMENT_BAR_COLORS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-sky-500',
  'bg-rose-500',
  'bg-teal-500',
  'bg-orange-500',
];

export const ExcelHubView: React.FC<ExcelHubViewProps> = ({
  clients,
  countrySegments,
  categorySegments,
  rawSheet,
  activeMapping,
  fileName,
  uploadStats,
  onSheetParsed,
  onMappingChange,
  onSwitchWorksheet,
  onLoadSampleData,
  onLoadBulk1200Data,
  onViewBuyersForCountry,
  onViewBuyersForCategory,
  onViewAllBuyers,
  onComposeForCountry,
  onComposeForCategory,
  onComposeAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadMode, setUploadMode] = useState<'merge' | 'replace'>('merge');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [segmentTab, setSegmentTab] = useState<'country' | 'category'>('country');
  const [showMapper, setShowMapper] = useState(false);

  const handleFileProcess = async (file: File) => {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const parsed = await parseAnyDocumentFile(file);
      onSheetParsed(parsed, file, clients.length > 0 ? uploadMode : 'replace');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to read this file format.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileProcess(file);
  };

  const totalClients = clients.length;

  const countryPctList = useMemo(() => {
    if (totalClients === 0) return [];
    return countrySegments.map((seg, idx) => {
      const pct = Math.round((seg.clients.length / totalClients) * 1000) / 10;
      return {
        ...seg,
        percentage: pct,
        barColor: SEGMENT_BAR_COLORS[idx % SEGMENT_BAR_COLORS.length],
      };
    });
  }, [countrySegments, totalClients]);

  const categoryPctList = useMemo(() => {
    if (totalClients === 0) return [];
    return categorySegments.map((cat, idx) => {
      const pct = Math.round((cat.clients.length / totalClients) * 1000) / 10;
      return {
        ...cat,
        percentage: pct,
        barColor: SEGMENT_BAR_COLORS[idx % SEGMENT_BAR_COLORS.length],
      };
    });
  }, [categorySegments, totalClients]);

  const mappingFields: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
    { key: 'country', label: 'Country Column', required: true },
    { key: 'companyName', label: 'Buyer Company Name', required: true },
    { key: 'email', label: 'Email Address', required: true },
    { key: 'contactName', label: 'Contact Person' },
    { key: 'category', label: 'Product / Category' },
    { key: 'portOrCity', label: 'City / Destination Port' },
    { key: 'phone', label: 'Phone / WhatsApp' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Upload Any File (Excel, PDF, Word) &amp; Country %
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
              <Database className="w-3 h-3" /> Saved
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Upload <strong>Excel, PDF, Word (.docx), CSV, TXT, or JSON</strong> — we extract buyers, merge duplicates, and calculate Country % automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadSampleExcelTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600" />
            Sample .xlsx
          </button>
          <button
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            Demo (21)
          </button>
          <button
            onClick={onLoadBulk1200Data}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-semibold cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-violet-600" />
            Test 1,200+ Buyers
          </button>
          {clients.length > 0 && (
            <>
              <button
                onClick={onViewAllBuyers}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                Open Buyers Data &amp; Edit
              </button>
              <button
                onClick={onComposeAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Mail All ({clients.filter((c) => c.emailValid).length.toLocaleString()})
              </button>
            </>
          )}
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
        {clients.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <span className="text-xs font-semibold text-slate-600">
              When uploading a new Excel sheet:
            </span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setUploadMode('merge')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  uploadMode === 'merge'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Merge &amp; Dedup with Saved Database
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('replace')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  uploadMode === 'replace'
                    ? 'bg-white text-rose-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Replace Entire Database
              </button>
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 transition-all cursor-pointer ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70 scale-[1.01]'
              : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            aria-label="Upload buyer Excel, PDF, Word, CSV, TXT, or JSON file"
            accept={ACCEPTED_DOCUMENT_EXTENSIONS}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileProcess(file);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white flex items-center justify-center shadow-md shrink-0">
                {isParsing ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <UploadCloud className="w-7 h-7" />
                )}
              </div>
              <div>
                <p className="font-display font-bold text-base text-slate-900">
                  {isParsing
                    ? 'Analyzing document & extracting buyers...'
                    : fileName
                    ? `Database: ${fileName} (${clients.length.toLocaleString()} unique buyers saved)`
                    : 'Drop Excel, PDF, Word (.docx), CSV, TXT, or JSON here'}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Auto-detects tables &amp; emails, extracts Country &amp; Company, and merges duplicates into one buyer!
                </p>
                <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-1.5">
                  {[
                    'Excel (.xlsx / .xls / .ods)',
                    'PDF (.pdf)',
                    'Word (.docx / .doc)',
                    'CSV / TXT / RTF / JSON',
                  ].map((fmt) => (
                    <span
                      key={fmt}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                    >
                      <FileText className="w-2.5 h-2.5 text-indigo-600" aria-hidden="true" />
                      {fmt}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <span className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shrink-0 hover:bg-slate-800 transition-colors">
              {isParsing ? 'Reading File...' : 'Choose Any File'}
            </span>
          </div>
        </div>

        {uploadStats && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Processed <strong>{uploadStats.rawRows.toLocaleString()}</strong> rows →{' '}
                <strong>{uploadStats.mergedDuplicates.toLocaleString()}</strong> duplicates merged →{' '}
                <strong>{uploadStats.uniqueClients.toLocaleString()}</strong> unique buyers stored!
              </span>
            </div>
            <button
              onClick={onViewAllBuyers}
              className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
            >
              View &amp; Edit Buyers Data <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-rose-800 text-sm">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Smart Column Mapper */}
      {rawSheet && activeMapping && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <button
            onClick={() => setShowMapper((prev) => !prev)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
              <span className="text-sm font-semibold text-slate-800">
                Smart Column Mapping &amp; Worksheet Settings
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                Auto-detected {rawSheet.headers.length} columns
              </span>
            </div>
            {showMapper ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showMapper && (
            <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-4">
              {rawSheet.sheetNames.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Worksheet Tab:</span>
                  {rawSheet.sheetNames.map((sheet) => (
                    <button
                      key={sheet}
                      onClick={() => onSwitchWorksheet(sheet)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        sheet === rawSheet.activeSheet
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {sheet}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {mappingFields.map(({ key, label, required }) => (
                  <label key={key} className="block">
                    <span className="text-xs font-semibold text-slate-600">
                      {label} {required && <span className="text-rose-500">*</span>}
                    </span>
                    <select
                      value={activeMapping[key]}
                      onChange={(e) =>
                        onMappingChange({
                          ...activeMapping,
                          [key]: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    >
                      <option value="">— Not Mapped —</option>
                      {rawSheet.headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* COUNTRY-WISE & CATEGORY-WISE PERCENTAGE ANALYTICS */}
      {clients.length > 0 && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <PieChart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {segmentTab === 'country'
                    ? `Country-Wise Client Percentage (${countrySegments.length} Countries • ${totalClients.toLocaleString()} Total Buyers)`
                    : `Category-Wise Client Percentage (${categorySegments.length} Categories)`}
                </h3>
                <p className="text-xs text-slate-500">
                  Shows exact share % of clients in your database — click any card to view &amp; edit its buyers or launch a mail blast
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-2xl bg-slate-100 p-1 shrink-0">
              <button
                onClick={() => setSegmentTab('country')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  segmentTab === 'country'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-indigo-600" />
                Country %
              </button>
              <button
                onClick={() => setSegmentTab('category')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  segmentTab === 'category'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Category %
              </button>
            </div>
          </div>

          {/* Stacked Multi-Segment Percentage Bar */}
          {segmentTab === 'country' && countryPctList.length > 0 && (
            <div className="space-y-2.5">
              <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {countryPctList.map((seg) => (
                  <div
                    key={seg.country}
                    title={`${seg.country}: ${seg.percentage}% (${seg.clients.length} clients)`}
                    className={`h-full ${seg.barColor} border-r border-white/60 last:border-r-0 transition-all duration-500`}
                    style={{ width: `${Math.max(1.5, seg.percentage)}%` }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
                {countryPctList.slice(0, 8).map((seg) => (
                  <span key={seg.country} className="inline-flex items-center gap-1.5 font-medium">
                    <span className={`w-2.5 h-2.5 rounded-full ${seg.barColor}`} />
                    {seg.flag} {seg.country}: <strong className="text-slate-900">{seg.percentage}%</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Percentage Cards Grid */}
          {segmentTab === 'country' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {countryPctList.map((seg) => (
                <div
                  key={seg.country}
                  className="rounded-2xl border border-slate-200/90 hover:border-indigo-300 hover:shadow-md transition-all p-4 flex flex-col justify-between bg-slate-50/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-3xl leading-none">{seg.flag}</span>
                        <div>
                          <h4 className="font-display font-bold text-sm text-slate-900">
                            {seg.country}
                          </h4>
                          <span className="text-[11px] text-slate-600">{seg.region}</span>
                        </div>
                      </div>
                      <span className="font-display text-lg font-extrabold text-indigo-600">
                        {seg.percentage}%
                      </span>
                    </div>

                    {/* Country Share Bar */}
                    <div className="mt-3 h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${seg.barColor} transition-all duration-500`}
                        style={{ width: `${Math.max(4, seg.percentage)}%` }}
                      />
                    </div>

                    <p className="text-xs font-semibold text-slate-700 mt-2">
                      {seg.clients.length.toLocaleString()} of {totalClients.toLocaleString()} clients
                      <span className="text-slate-600 font-normal"> • {seg.validEmailCount} valid</span>
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {seg.topCategories.map((cat) => (
                        <span
                          key={cat}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onViewBuyersForCountry(seg.country)}
                      className="text-[11px] font-bold text-slate-700 hover:text-indigo-600 cursor-pointer"
                    >
                      View &amp; Edit Data →
                    </button>
                    <button
                      onClick={() => onComposeForCountry(seg.country)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Mail
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {categoryPctList.map((cat) => (
                <div
                  key={cat.category}
                  className="rounded-2xl border border-slate-200/90 hover:border-emerald-300 hover:shadow-md transition-all p-4 flex flex-col justify-between bg-slate-50/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-display font-bold text-sm text-slate-900 truncate">
                          {cat.category}
                        </h4>
                        <span className="text-[11px] text-slate-600">
                          Across {cat.countries.length} countries
                        </span>
                      </div>
                      <span className="font-display text-lg font-extrabold text-emerald-700 shrink-0">
                        {cat.percentage}%
                      </span>
                    </div>

                    <div className="mt-3 h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${cat.barColor} transition-all duration-500`}
                        style={{ width: `${Math.max(4, cat.percentage)}%` }}
                      />
                    </div>

                    <p className="text-xs font-semibold text-slate-700 mt-2">
                      {cat.clients.length.toLocaleString()} clients ({cat.validEmailCount} valid)
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onViewBuyersForCategory(cat.category)}
                      className="text-[11px] font-bold text-slate-700 hover:text-emerald-600 cursor-pointer"
                    >
                      View &amp; Edit Data →
                    </button>
                    <button
                      onClick={() => onComposeForCategory(cat.category)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Mail
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
