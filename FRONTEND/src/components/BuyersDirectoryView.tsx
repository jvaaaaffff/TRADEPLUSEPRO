import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  UserPlus,
  FileDown,
  Send,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Check,
  X,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  UploadCloud,
  Database,
} from 'lucide-react';
import type {
  CategorySegment,
  ClientRecord,
  CountrySegment,
} from '../types/trade';
import { exportClientsToExcel, isValidEmail } from '../utils/excelParser';
import { resolveCountryMeta } from '../utils/countryUtils';
import { buildWhatsAppUrl } from '../utils/mailUtils';

interface BuyersDirectoryViewProps {
  clients: ClientRecord[];
  countrySegments: CountrySegment[];
  categorySegments: CategorySegment[];
  initialCountryFilter?: string;
  initialCategoryFilter?: string;
  onAddClient: (client: ClientRecord) => void;
  onUpdateClient: (client: ClientRecord) => void;
  onRemoveClient: (id: string) => void;
  onBulkRemoveClients: (ids: string[]) => void;
  onClearAllClients: () => void;
  onGoToUpload: () => void;
  onComposeForFiltered: (country: string, category: string) => void;
}

type SortKey =
  | 'country'
  | 'companyName'
  | 'contactName'
  | 'email'
  | 'category'
  | 'portOrCity';

interface InlineDraft {
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  category: string;
  portOrCity: string;
  phone: string;
}

const EMPTY_DRAFT: InlineDraft = {
  companyName: '',
  contactName: '',
  email: '',
  country: '',
  category: 'Spices & Agro',
  portOrCity: '',
  phone: '',
};

export const BuyersDirectoryView: React.FC<BuyersDirectoryViewProps> = ({
  clients,
  countrySegments,
  categorySegments,
  initialCountryFilter,
  initialCategoryFilter,
  onAddClient,
  onUpdateClient,
  onRemoveClient,
  onBulkRemoveClients,
  onClearAllClients,
  onGoToUpload,
  onComposeForFiltered,
}) => {
  const [selectedCountry, setSelectedCountry] = useState<string>(initialCountryFilter || 'ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryFilter || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyInvalidFilter, setOnlyInvalidFilter] = useState(false);

  const [sortKey, setSortKey] = useState<SortKey>('country');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Inline row editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState<InlineDraft>(EMPTY_DRAFT);

  // Add New Buyer modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addDraft, setAddDraft] = useState<InlineDraft>(EMPTY_DRAFT);

  useEffect(() => {
    if (initialCountryFilter) {
      setSelectedCountry(initialCountryFilter);
      setCurrentPage(1);
    }
  }, [initialCountryFilter]);

  useEffect(() => {
    if (initialCategoryFilter) {
      setSelectedCategory(initialCategoryFilter);
      setCurrentPage(1);
    }
  }, [initialCategoryFilter]);

  const invalidCount = useMemo(
    () => clients.filter((c) => !c.emailValid).length,
    [clients]
  );

  const validCount = clients.length - invalidCount;

  const filteredClients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = clients.filter((client) => {
      if (selectedCountry !== 'ALL' && client.country !== selectedCountry) {
        return false;
      }
      if (
        selectedCategory !== 'ALL' &&
        !client.category
          .split(',')
          .map((s) => s.trim())
          .includes(selectedCategory)
      ) {
        return false;
      }
      if (onlyInvalidFilter && client.emailValid) {
        return false;
      }
      if (!query) return true;
      return (
        client.companyName.toLowerCase().includes(query) ||
        client.contactName.toLowerCase().includes(query) ||
        client.email.toLowerCase().includes(query) ||
        client.country.toLowerCase().includes(query) ||
        client.category.toLowerCase().includes(query) ||
        client.portOrCity.toLowerCase().includes(query) ||
        client.phone.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      const aVal = (a[sortKey] || '').toLowerCase();
      const bVal = (b[sortKey] || '').toLowerCase();
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [clients, selectedCountry, selectedCategory, onlyInvalidFilter, searchQuery, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedClients = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredClients.slice(start, start + pageSize);
  }, [filteredClients, safePage, pageSize]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-indigo-600" />
    ) : (
      <ArrowDown className="w-3 h-3 text-indigo-600" />
    );
  };

  const startInlineEdit = (client: ClientRecord) => {
    setEditingId(client.id);
    setInlineDraft({
      companyName: client.companyName,
      contactName: client.contactName,
      email: client.email,
      country: client.country,
      category: client.category,
      portOrCity: client.portOrCity,
      phone: client.phone === '—' ? '' : client.phone,
    });
  };

  const saveInlineEdit = (original: ClientRecord) => {
    const meta = resolveCountryMeta(inlineDraft.country);
    const emailTrimmed = inlineDraft.email.trim();
    onUpdateClient({
      ...original,
      companyName: inlineDraft.companyName.trim() || original.companyName,
      contactName: inlineDraft.contactName.trim() || 'Procurement Team',
      email: emailTrimmed,
      country: meta.canonical,
      region: meta.region,
      flag: meta.flag,
      category: inlineDraft.category.trim() || 'General Trade',
      portOrCity: inlineDraft.portOrCity.trim() || 'Main Port',
      phone: inlineDraft.phone.trim() || '—',
      emailValid: isValidEmail(emailTrimmed),
    });
    setEditingId(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = resolveCountryMeta(addDraft.country);
    const emailTrimmed = addDraft.email.trim();
    onAddClient({
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyName: addDraft.companyName.trim() || 'Unnamed Buyer',
      contactName: addDraft.contactName.trim() || 'Procurement Team',
      email: emailTrimmed,
      country: meta.canonical,
      region: meta.region,
      flag: meta.flag,
      category: addDraft.category.trim() || 'General Trade',
      portOrCity: addDraft.portOrCity.trim() || 'Main Port',
      phone: addDraft.phone.trim() || '—',
      emailValid: isValidEmail(emailTrimmed),
    });
    setAddModalOpen(false);
    setAddDraft(EMPTY_DRAFT);
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    const pageIds = paginatedClients.map((c) => c.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  if (clients.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
          <Users className="w-8 h-8" />
        </div>
        <h3 className="font-display text-xl font-bold text-slate-900">
          Your Buyers Database is Empty
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mt-2">
          Upload an Excel sheet on the Upload page, or add your first buyer manually right here.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={onGoToUpload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            Go to Upload Excel Page
          </button>
          <button
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Buyer Manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Buyers Data &amp; Live Editor
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <Database className="w-3 h-3" /> {clients.length.toLocaleString()} Saved
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            View, search, sort, and <strong>edit any buyer row inline</strong> (double-click any row or click the pencil icon).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAddDraft({
                ...EMPTY_DRAFT,
                country: selectedCountry !== 'ALL' ? selectedCountry : '',
                category: selectedCategory !== 'ALL' ? selectedCategory : 'Spices & Agro',
              });
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add New Buyer
          </button>

          <button
            onClick={() =>
              exportClientsToExcel(
                filteredClients,
                selectedCountry !== 'ALL'
                  ? selectedCountry
                  : selectedCategory !== 'ALL'
                  ? selectedCategory
                  : 'Buyers_Database'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-emerald-600" />
            Export Filtered ({filteredClients.length.toLocaleString()}) .xlsx
          </button>

          <button
            onClick={() => onComposeForFiltered(selectedCountry, selectedCategory)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Mail Filtered ({filteredClients.filter((c) => c.emailValid).length.toLocaleString()})
          </button>
        </div>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Total Buyers</p>
          <p className="font-display text-2xl font-bold text-slate-900 mt-0.5">
            {clients.length.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Countries</p>
          <p className="font-display text-2xl font-bold text-indigo-600 mt-0.5">
            {countrySegments.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Valid Emails</p>
          <p className="font-display text-2xl font-bold text-emerald-600 mt-0.5">
            {validCount.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Categories</p>
          <p className="font-display text-2xl font-bold text-violet-600 mt-0.5">
            {categorySegments.length}
          </p>
        </div>
      </div>

      {/* Filter & Table Card */}
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter buyers by country"
                value={selectedCountry}
                onChange={(e) => {
                  setSelectedCountry(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Countries ({countrySegments.length})</option>
                {countrySegments.map((seg) => (
                  <option key={seg.country} value={seg.country}>
                    {seg.flag} {seg.country} ({seg.clients.length})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter buyers by category"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Categories ({categorySegments.length})</option>
                {categorySegments.map((cat) => (
                  <option key={cat.category} value={cat.category}>
                    {cat.category} ({cat.clients.length})
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Search buyers"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search company, name, email, phone..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  onClick={() => {
                    onBulkRemoveClients(Array.from(selectedIds));
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected ({selectedIds.size})
                </button>
              )}

              {invalidCount > 0 && (
                <>
                  <button
                    onClick={() => {
                      setOnlyInvalidFilter((p) => !p);
                      setCurrentPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      onlyInvalidFilter
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {invalidCount} Need Email Fix
                  </button>
                  <button
                    onClick={() => {
                      const ids = clients.filter((c) => !c.emailValid).map((c) => c.id);
                      onBulkRemoveClients(ids);
                      setOnlyInvalidFilter(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    Clean Invalid
                  </button>
                </>
              )}

              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
                <option value={250}>250 / page</option>
              </select>

              <button
                onClick={onClearAllClients}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sort Bar (< md) */}
        <div className="md:hidden px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Sort:</span>
            <select
              aria-label="Sort mobile buyers by field"
              value={sortKey}
              onChange={(e) => {
                setSortKey(e.target.value as SortKey);
                setCurrentPage(1);
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="country">Country</option>
              <option value="companyName">Buyer Company</option>
              <option value="contactName">Contact</option>
              <option value="email">Email</option>
              <option value="category">Category</option>
              <option value="portOrCity">Port / City</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer shrink-0"
          >
            {sortDir === 'asc' ? 'A → Z' : 'Z → A'}
          </button>
        </div>

        {/* Mobile Buyer Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-100">
          {paginatedClients.map((client) => {
            const isEditing = editingId === client.id;
            const waUrl = buildWhatsAppUrl(
              client.phone,
              `Hello ${client.contactName} (${client.companyName}), greetings! Checking in regarding ${client.category} supply for ${client.country}.`
            );

            if (isEditing) {
              return (
                <div key={client.id} className="p-4 bg-indigo-50/60 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="font-semibold text-slate-700">Country</span>
                      <input
                        type="text"
                        value={inlineDraft.country}
                        onChange={(e) =>
                          setInlineDraft({ ...inlineDraft, country: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700">Category</span>
                      <input
                        type="text"
                        value={inlineDraft.category}
                        onChange={(e) =>
                          setInlineDraft({ ...inlineDraft, category: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="font-semibold text-slate-700">Buyer Company</span>
                    <input
                      type="text"
                      value={inlineDraft.companyName}
                      onChange={(e) =>
                        setInlineDraft({ ...inlineDraft, companyName: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="font-semibold text-slate-700">Contact</span>
                      <input
                        type="text"
                        value={inlineDraft.contactName}
                        onChange={(e) =>
                          setInlineDraft({ ...inlineDraft, contactName: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700">Port / City</span>
                      <input
                        type="text"
                        value={inlineDraft.portOrCity}
                        onChange={(e) =>
                          setInlineDraft({ ...inlineDraft, portOrCity: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="font-semibold text-slate-700">Email</span>
                    <input
                      type="email"
                      value={inlineDraft.email}
                      onChange={(e) =>
                        setInlineDraft({ ...inlineDraft, email: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700">Phone</span>
                    <input
                      type="text"
                      value={inlineDraft.phone}
                      onChange={(e) =>
                        setInlineDraft({ ...inlineDraft, phone: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => saveInlineEdit(client)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Check className="w-4 h-4" /> Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={client.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      aria-label={`Select ${client.companyName} mobile`}
                      checked={selectedIds.has(client.id)}
                      onChange={() => toggleSelectRow(client.id)}
                      className="mt-1 rounded border-slate-300 text-indigo-600"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 leading-snug">
                        {client.companyName}
                      </p>
                      <p className="text-xs font-semibold text-slate-700 mt-0.5">
                        {client.flag} {client.country} • {client.portOrCity}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
                    {client.category}
                  </span>
                </div>

                <div className="pl-6 space-y-1 text-xs">
                  <p className="text-slate-700">
                    <span className="font-semibold">Contact:</span> {client.contactName}
                  </p>
                  <p className="flex items-center gap-1.5 break-all">
                    {client.emailValid ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    <span
                      className={
                        client.emailValid
                          ? 'text-slate-700 font-medium'
                          : 'text-amber-700 font-semibold underline'
                      }
                    >
                      {client.email || 'Missing email'}
                    </span>
                  </p>
                  {client.phone !== '—' && (
                    <p className="text-slate-600">
                      <span className="font-semibold">Phone:</span> {client.phone}
                    </p>
                  )}
                </div>

                <div className="pl-6 flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startInlineEdit(client)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveClient(client.id)}
                    aria-label={`Remove ${client.companyName}`}
                    className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Editable Desktop Data Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all buyers on this page"
                    checked={
                      paginatedClients.length > 0 &&
                      paginatedClients.every((c) => selectedIds.has(c.id))
                    }
                    onChange={toggleSelectPage}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                </th>
                <th
                  onClick={() => toggleSort('country')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Country {renderSortIcon('country')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('companyName')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Buyer Company {renderSortIcon('companyName')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('contactName')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Contact {renderSortIcon('contactName')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('email')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Email {renderSortIcon('email')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('category')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Category {renderSortIcon('category')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('portOrCity')}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    Port / City {renderSortIcon('portOrCity')}
                  </span>
                </th>
                <th className="py-3 px-3">Phone</th>
                <th className="py-3 px-4 text-right">Edit / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedClients.map((client) => {
                const isEditing = editingId === client.id;
                const waUrl = buildWhatsAppUrl(
                  client.phone,
                  `Hello ${client.contactName} (${client.companyName}), greetings! Checking in regarding ${client.category} supply for ${client.country}.`
                );

                if (isEditing) {
                  return (
                    <tr key={client.id} className="bg-indigo-50/60">
                      <td className="py-2.5 px-4" />
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.country}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, country: e.target.value })
                          }
                          className="w-28 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs font-semibold focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.companyName}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, companyName: e.target.value })
                          }
                          className="w-40 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs font-semibold focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.contactName}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, contactName: e.target.value })
                          }
                          className="w-32 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="email"
                          value={inlineDraft.email}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, email: e.target.value })
                          }
                          className="w-44 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.category}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, category: e.target.value })
                          }
                          className="w-32 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.portOrCity}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, portOrCity: e.target.value })
                          }
                          className="w-28 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          value={inlineDraft.phone}
                          onChange={(e) =>
                            setInlineDraft({ ...inlineDraft, phone: e.target.value })
                          }
                          placeholder="+..."
                          className="w-28 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => saveInlineEdit(client)}
                            title="Save row"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Save
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            title="Cancel edit"
                            className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={client.id}
                    onDoubleClick={() => startInlineEdit(client)}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        aria-label={`Select ${client.companyName}`}
                        checked={selectedIds.has(client.id)}
                        onChange={() => toggleSelectRow(client.id)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-800">
                      <span className="mr-1.5">{client.flag}</span>
                      {client.country}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">
                      {client.companyName}
                    </td>
                    <td className="py-3 px-3 text-slate-700">{client.contactName}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1.5">
                        {client.emailValid ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                        <span
                          className={
                            client.emailValid
                              ? 'text-slate-700 font-medium'
                              : 'text-amber-700 underline decoration-wavy font-semibold'
                          }
                        >
                          {client.email || 'Missing email'}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-medium">
                        {client.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{client.portOrCity}</td>
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      {client.phone}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp ${client.companyName}`}
                            title={`WhatsApp ${client.phone}`}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => startInlineEdit(client)}
                          title="Edit row inline"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-indigo-700 hover:bg-indigo-50 font-semibold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${client.companyName}`}
                          onClick={() => onRemoveClient(client.id)}
                          title="Delete row"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredClients.length > pageSize && (
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing{' '}
              <strong>
                {((safePage - 1) * pageSize + 1).toLocaleString()}–
                {Math.min(safePage * pageSize, filteredClients.length).toLocaleString()}
              </strong>{' '}
              of <strong>{filteredClients.length.toLocaleString()}</strong> buyers
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-2 font-semibold">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Buyer Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddSubmit}
            className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Add New International Buyer
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="block sm:col-span-2">
                <span className="font-semibold text-slate-600">Buyer Company Name *</span>
                <input
                  type="text"
                  required
                  value={addDraft.companyName}
                  onChange={(e) =>
                    setAddDraft({ ...addDraft, companyName: e.target.value })
                  }
                  placeholder="e.g. Al-Futtaim Global Imports"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-600">Country *</span>
                <input
                  type="text"
                  required
                  value={addDraft.country}
                  onChange={(e) => setAddDraft({ ...addDraft, country: e.target.value })}
                  placeholder="e.g. UAE, USA, Germany"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-600">Contact Person</span>
                <input
                  type="text"
                  value={addDraft.contactName}
                  onChange={(e) =>
                    setAddDraft({ ...addDraft, contactName: e.target.value })
                  }
                  placeholder="e.g. Tariq Al Mansoor"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="font-semibold text-slate-600">Email Address *</span>
                <input
                  type="email"
                  required
                  value={addDraft.email}
                  onChange={(e) => setAddDraft({ ...addDraft, email: e.target.value })}
                  placeholder="procurement@company.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-600">Product / Category</span>
                <input
                  type="text"
                  value={addDraft.category}
                  onChange={(e) =>
                    setAddDraft({ ...addDraft, category: e.target.value })
                  }
                  placeholder="e.g. Spices & Agro"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-600">Port / City</span>
                <input
                  type="text"
                  value={addDraft.portOrCity}
                  onChange={(e) =>
                    setAddDraft({ ...addDraft, portOrCity: e.target.value })
                  }
                  placeholder="e.g. Jebel Ali, Dubai"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="font-semibold text-slate-600">Phone / WhatsApp</span>
                <input
                  type="text"
                  value={addDraft.phone}
                  onChange={(e) => setAddDraft({ ...addDraft, phone: e.target.value })}
                  placeholder="+971 50 441 8821"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Add Buyer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
