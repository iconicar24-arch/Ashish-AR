import { useState } from 'react';
import { Search, Plus, Calendar, User, ArrowRight, Trash2, Edit, FileText, CheckCircle2, AlertCircle, TrendingUp, DollarSign, Globe, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { Invoice } from '../types';
import { CURRENCIES, getCurrencySymbol, convertAmount } from '../constants';
import { calculateInvoiceTotals } from '../utils/finance';

interface InvoiceListProps {
  invoices: Invoice[];
  onSelectInvoice: (invoice: Invoice) => void;
  onEditInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (id: string) => void;
  onNewInvoice: () => void;
}

export default function InvoiceList({
  invoices,
  onSelectInvoice,
  onEditInvoice,
  onDeleteInvoice,
  onNewInvoice
}: InvoiceListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [dashboardCurrency, setDashboardCurrency] = useState('USD');
  const [showAnalytics, setShowAnalytics] = useState(true);

  // Accurate Calculations for KPI Cards based on actual payments and discounts
  const totalInvoicesGenerated = invoices.length;
  const grandTotalValue = invoices.reduce((sum, inv) => {
    const { total } = calculateInvoiceTotals(inv);
    return sum + convertAmount(total, inv.currency || 'USD', dashboardCurrency);
  }, 0);
  const totalAmountPaid = invoices.reduce((sum, inv) => {
    const { amountPaid } = calculateInvoiceTotals(inv);
    return sum + convertAmount(amountPaid, inv.currency || 'USD', dashboardCurrency);
  }, 0);
  const totalBalanceDue = Math.max(0, grandTotalValue - totalAmountPaid);

  const getNormalizedStatus = (status: string) => {
    if (status === 'full') return 'paid';
    if (status === 'half') return 'partial';
    return status;
  };

  // Filtered and sorted invoices
  const filteredInvoices = invoices
    .filter(inv => {
      const matchSearch =
        inv.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.yourName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase());

      const normStatus = getNormalizedStatus(inv.paymentStatus);
      const matchStatus = statusFilter === 'all' || normStatus === statusFilter;

      return matchSearch && matchStatus;
    })
    .sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return sortBy === 'newest' ? dateB - dateA : dateA - dateB;
    });

  // Analytics chronological trend data
  const trendData = [...invoices]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(inv => {
      const { total, amountPaid, balanceDue } = calculateInvoiceTotals(inv);
      return {
        name: inv.invoiceNumber,
        'Value': Number(convertAmount(total, inv.currency || 'USD', dashboardCurrency).toFixed(2)),
        'Paid': Number(convertAmount(amountPaid, inv.currency || 'USD', dashboardCurrency).toFixed(2)),
        'Outstanding': Number(convertAmount(balanceDue, inv.currency || 'USD', dashboardCurrency).toFixed(2)),
      };
    });

  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  const getInvoiceTotal = (invoice: Invoice) => {
    return invoice.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
  };

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Dashboard Top Header & Currency Switcher */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white/60 dark:bg-[#1c1c1e]/40 p-4 rounded-2xl border border-slate-200/45 dark:border-slate-800/65 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#2c2c2e] text-slate-700 dark:text-slate-300 flex items-center justify-center">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">Ledger Metrics</h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">Aggregated volumes converted automatically</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2.5 self-stretch sm:self-auto justify-between sm:justify-start">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">Metric Currency:</span>
          <select
            value={dashboardCurrency}
            onChange={(e) => setDashboardCurrency(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#1c1c1e] outline-none focus:border-blue-500 transition-colors cursor-pointer"
          >
            {CURRENCIES.map(c => (
              <option key={c.code} value={c.code}>{c.code} ({c.symbol}) - {c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Stats Cards - Apple Look and feel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-[#2c2c2e] text-slate-600 dark:text-slate-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Invoices</p>
              <h4 className="text-xl font-bold text-[#1d1d1f] dark:text-[#f5f5f7] mt-0.5">{totalInvoicesGenerated}</h4>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Generated Value</p>
              <h4 className="text-xl font-bold text-[#1d1d1f] dark:text-[#f5f5f7] mt-0.5">
                {getCurrencySymbol(dashboardCurrency)}{grandTotalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h4>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Amount Paid</p>
              <h4 className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {getCurrencySymbol(dashboardCurrency)}{totalAmountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h4>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Balance Due</p>
              <h4 className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {getCurrencySymbol(dashboardCurrency)}{totalBalanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h4>
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Charting Panel */}
      {showAnalytics && trendData.length > 0 && (
        <div className="bg-white dark:bg-[#1c1c1e] rounded-3xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm p-5 md:p-6 transition-all duration-300">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#2c2c2e] text-slate-700 dark:text-slate-300 flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">Profit & Loss Analysis</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500">Chronological transaction flow and realized revenue trends</p>
              </div>
            </div>
            
            <button
              onClick={() => setShowAnalytics(false)}
              className="text-xs font-bold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
            >
              Hide Charts
            </button>
          </div>

          <div className="h-64 sm:h-80 w-full font-mono text-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorPaid" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorOutstanding" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:hidden" />
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" className="hidden dark:block" />
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(30, 41, 59, 0.95)',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#f8fafc'
                  }}
                  itemStyle={{ color: '#f8fafc' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Area type="monotone" dataKey="Value" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorValue)" name="Invoice Value" />
                <Area type="monotone" dataKey="Paid" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPaid)" name="Actual Paid (Profit)" />
                <Area type="monotone" dataKey="Outstanding" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOutstanding)" name="Outstanding (Loss)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Button to toggle analytics back on if hidden */}
      {!showAnalytics && trendData.length > 0 && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowAnalytics(true)}
            className="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Show Profit & Loss Analytics Chart
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1c1c1e] p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm flex flex-col xl:flex-row justify-between items-stretch xl:items-center gap-4 transition-colors duration-300">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Client, Issuer, or Invoice #..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-transparent focus:border-blue-500 bg-[#f5f5f7] dark:bg-[#2c2c2e] text-slate-800 dark:text-[#f5f5f7] focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/5 outline-none transition-all text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-slate-200/40 dark:border-slate-800/40 p-0.5 bg-slate-100 dark:bg-[#2c2c2e]">
            {(['all', 'paid', 'partial', 'unpaid'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                  statusFilter === filter
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {filter === 'all' ? 'All' : filter}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest')}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1c1c1e] outline-none focus:border-blue-500 transition-colors cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <button
            onClick={onNewInvoice}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-1.5 transition-all self-end xl:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Invoice List Cards */}
      <div className="space-y-4">
        {filteredInvoices.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-100 dark:border-slate-800 p-12 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-blue-950 dark:text-blue-100">No Invoices Found</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 leading-relaxed">
              {invoices.length === 0
                ? "You haven't generated any invoices yet. Create your first professional invoice right now!"
                : "No invoices match your search query or selected status filter. Try resetting your filters."}
            </p>
            {invoices.length === 0 && (
              <button
                onClick={onNewInvoice}
                className="mt-5 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-1.5 transition-all shadow-md shadow-blue-200"
              >
                <Plus className="w-4 h-4" />
                Generate First Invoice
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AnimatePresence mode="popLayout">
              {filteredInvoices.map((inv) => {
                const { total, amountPaid, balanceDue } = calculateInvoiceTotals(inv);
                const normStatus = getNormalizedStatus(inv.paymentStatus);
                
                // Set status style
                let statusBg = 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/55';
                let statusDot = 'bg-emerald-500';
                let statusLabel = 'Paid';
                
                if (normStatus === 'partial') {
                  statusBg = 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/55';
                  statusDot = 'bg-amber-500';
                  statusLabel = 'Partial';
                } else if (normStatus === 'unpaid') {
                  statusBg = 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-900/55';
                  statusDot = 'bg-rose-500';
                  statusLabel = 'Unpaid';
                }

                const accentColor = inv.invoiceColor || '#2563eb';

                return (
                  <motion.div
                    key={inv.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="group bg-white dark:bg-[#1c1c1e] rounded-3xl border border-slate-200/50 dark:border-slate-800/50 hover:border-slate-300/80 dark:hover:border-slate-700/80 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_32px_rgba(0,0,0,0.04)] p-5 flex flex-col justify-between gap-5 transition-all duration-300 relative overflow-hidden"
                    style={{ borderLeft: `4px solid ${accentColor}` }}
                  >
                    <div className="space-y-3.5">
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-1">
                          <span 
                            className="text-xs font-mono font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full"
                            style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
                          >
                            {inv.invoiceNumber}
                          </span>
                          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 pt-1 group-hover:text-blue-600 transition-colors">
                            {inv.clientName}
                          </h3>
                        </div>

                        {/* Status Badge */}
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${statusBg}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
                          {statusLabel}
                        </span>
                      </div>

                      {/* Client vs Issuer Details */}
                      <div className="grid grid-cols-2 gap-2 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                        <div className="space-y-0.5">
                          <span className="text-slate-400 dark:text-slate-500 font-semibold block">Issued By</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300 truncate block">{inv.yourName}</span>
                        </div>
                        <div className="space-y-0.5 border-l border-slate-100 dark:border-slate-800 pl-3">
                          <span className="text-slate-400 dark:text-slate-500 font-semibold block">Date Created</span>
                          <span className="font-medium text-slate-600 dark:text-slate-400 block flex items-center gap-1 truncate">
                            <Calendar className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                            {formatDateTime(inv.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Values & Actions */}
                    <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4 mt-auto">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">Invoice Total</span>
                        <span className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono">
                          {getCurrencySymbol(inv.currency || 'USD')}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs font-bold text-slate-400">{inv.currency || 'USD'}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {/* Edit Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditInvoice(inv);
                          }}
                          className="p-2 text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-xl transition-all"
                          title="Edit Invoice"
                          id={`edit-inv-btn-${inv.id}`}
                        >
                          <Edit className="w-4.5 h-4.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteInvoice(inv.id);
                          }}
                          className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-all"
                          title="Delete Invoice"
                          id={`delete-inv-btn-${inv.id}`}
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>

                        {/* Preview / Arrow trigger */}
                        <button
                          onClick={() => onSelectInvoice(inv)}
                          className="ml-1 bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-blue-300 hover:bg-blue-600 dark:hover:bg-blue-600 hover:text-white px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 transition-all"
                          title="View Invoice Detail"
                        >
                          View
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
