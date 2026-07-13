import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Receipt, FileText, CheckCircle2, ChevronRight, RefreshCw, Layers, Sun, Moon } from 'lucide-react';
import { Invoice, InvoiceItem } from './types';
import InvoiceList from './components/InvoiceList';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import GoogleDriveHub from './components/GoogleDriveHub';

// Key for LocalStorage
const LOCAL_STORAGE_KEY = 'invoice_generator_invoices_v1';

// Dynamic sample invoices to seed on first run
const SAMPLE_INVOICES: Invoice[] = [
  {
    id: 'sample-1',
    invoiceNumber: 'INV-2026-8842',
    clientName: 'Acme Corporation Inc.',
    yourName: 'Sarah Jenkins Design',
    invoiceDetails: 'This invoice covers the phase 1 deliverables for the corporate branding redesign and style guide. Net 30 payment terms apply. Bank details for routing: Union Bank Acct #987654321.',
    items: [
      {
        id: 's1-i1',
        description: 'Brand Identity & Visual Assets Design',
        quantity: 1,
        price: 3200.00
      },
      {
        id: 's1-i2',
        description: 'Responsive UI Design & Component Prototyping',
        quantity: 40,
        price: 75.00
      },
      {
        id: 's1-i3',
        description: 'User Experience Research & Persona Maps',
        quantity: 2,
        price: 600.00
      }
    ],
    paymentStatus: 'paid',
    amountPaid: 7400.00,
    discountType: 'none',
    discountValue: 0,
    invoiceColor: '#2563eb', // Default Blue
    currency: 'USD',
    createdAt: '2026-07-10T09:30:00.000Z'
  },
  {
    id: 'sample-2',
    invoiceNumber: 'INV-2026-4419',
    clientName: 'Globex Logistics Co.',
    yourName: 'Sarah Jenkins Design',
    invoiceDetails: 'Phase 2 development of cloud dashboard interfaces and live shipment map plotting with real-time tracking support. Half-payment terms agreed for pre-deployment verification.',
    items: [
      {
        id: 's2-i1',
        description: 'Cloud Infrastructure Configuration & Setup',
        quantity: 1,
        price: 1500.00
      },
      {
        id: 's2-i2',
        description: 'Real-time WebSocket Tracking Board UI Coding',
        quantity: 80,
        price: 90.00
      }
    ],
    paymentStatus: 'partial',
    amountPaid: 4350.00,
    discountType: 'none',
    discountValue: 0,
    invoiceColor: '#10b981', // Default Emerald
    currency: 'USD',
    createdAt: '2026-07-12T14:45:00.000Z'
  }
];

export default function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [currentView, setCurrentView] = useState<'list' | 'create' | 'edit' | 'preview'>('list');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const isDarkMode = false;

  // Make sure we clear any existing dark mode class from the HTML element on load
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('invoice_pro_dark_mode');
  }, []);

  // Load invoices from localStorage or bootstrap with samples
  useEffect(() => {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (stored) {
      try {
        setInvoices(JSON.parse(stored));
      } catch (err) {
        console.error('Failed to parse invoices from storage', err);
        setInvoices(SAMPLE_INVOICES);
      }
    } else {
      setInvoices(SAMPLE_INVOICES);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(SAMPLE_INVOICES));
    }
  }, []);

  // Save invoices helper
  const saveToStorage = (updatedInvoices: Invoice[]) => {
    setInvoices(updatedInvoices);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedInvoices));
  };

  const handleCreateOrUpdateInvoice = (invoiceData: Omit<Invoice, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => {
    const now = new Date().toISOString();

    if (invoiceData.id) {
      // Editing existing invoice
      const updated = invoices.map((inv) => {
        if (inv.id === invoiceData.id) {
          return {
            ...inv,
            ...invoiceData,
            updatedAt: now,
            createdAt: invoiceData.createdAt || inv.createdAt // Fallback to current if missing
          } as Invoice;
        }
        return inv;
      });
      saveToStorage(updated);
      
      // Update selected invoice to reflect changes in preview if we came from there
      if (selectedInvoice && selectedInvoice.id === invoiceData.id) {
        const matchingUpdated = updated.find(i => i.id === invoiceData.id);
        if (matchingUpdated) {
          setSelectedInvoice(matchingUpdated);
        }
      }
    } else {
      // Creating a new invoice
      const newInvoice: Invoice = {
        ...(invoiceData as Omit<Invoice, 'id' | 'createdAt'>),
        id: `INV-${Date.now()}`,
        createdAt: now
      };
      saveToStorage([newInvoice, ...invoices]);
    }

    // Redirect to list
    setCurrentView('list');
  };

  const handleDeleteInvoice = (id: string) => {
    const filtered = invoices.filter(inv => inv.id !== id);
    saveToStorage(filtered);
    if (selectedInvoice?.id === id) {
      setSelectedInvoice(null);
    }
  };

  const handleResetToSamples = () => {
    if (confirm('Are you sure you want to restore the sample invoices? This will reset all changes.')) {
      saveToStorage(SAMPLE_INVOICES);
      setCurrentView('list');
      setSelectedInvoice(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#000000] text-[#1d1d1f] dark:text-[#f5f5f7] flex flex-col selection:bg-blue-100 dark:selection:bg-blue-900 selection:text-blue-900 dark:selection:text-blue-100 transition-colors duration-300">
      {/* Global Header Banner - Hidden on Print */}
      <header className="bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-slate-200/50 dark:border-slate-800/50 sticky top-0 z-40 print:hidden transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-2 rounded-2xl shadow-sm">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center gap-1.5">
                Invoice Pro
              </h1>
              <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Ledger & Invoice Tool
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Reset to Samples */}
            <button
              onClick={handleResetToSamples}
              className="text-xs text-slate-400 dark:text-slate-500 hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#1c1c1e] px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 font-semibold transition-colors"
              title="Reset Database to Samples"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset
            </button>
            <span className="text-xs font-mono font-semibold bg-slate-100 dark:bg-[#1c1c1e] text-slate-400 dark:text-slate-500 px-2.5 py-1 rounded-full hidden sm:block">
              2026 UTC
            </span>
          </div>
        </div>
      </header>

      {/* Main Content View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <AnimatePresence mode="wait">
          {currentView === 'list' && (
            <motion.div
              key="list-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <div className="mb-6 md:mb-8">
                <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Invoices Ledger
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                  Manage, print, and generate clean client invoices within your secure browser session.
                </p>
              </div>

              <div className="mb-8">
                <GoogleDriveHub 
                  invoices={invoices} 
                  onRestoreSuccess={(restored) => saveToStorage(restored)} 
                />
              </div>

              <InvoiceList
                invoices={invoices}
                onSelectInvoice={(invoice) => {
                  setSelectedInvoice(invoice);
                  setCurrentView('preview');
                }}
                onEditInvoice={(invoice) => {
                  setSelectedInvoice(invoice);
                  setCurrentView('edit');
                }}
                onDeleteInvoice={handleDeleteInvoice}
                onNewInvoice={() => {
                  setSelectedInvoice(null);
                  setCurrentView('create');
                }}
              />
            </motion.div>
          )}

          {(currentView === 'create' || currentView === 'edit') && (
            <motion.div
              key="form-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="max-w-4xl mx-auto"
            >
              <InvoiceForm
                invoice={currentView === 'edit' && selectedInvoice ? selectedInvoice : undefined}
                onSave={handleCreateOrUpdateInvoice}
                onCancel={() => {
                  setCurrentView(selectedInvoice ? 'preview' : 'list');
                }}
              />
            </motion.div>
          )}

          {currentView === 'preview' && selectedInvoice && (
            <motion.div
              key="preview-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="max-w-4xl mx-auto"
            >
              <InvoicePreview
                invoice={selectedInvoice}
                onEdit={() => {
                  setCurrentView('edit');
                }}
                onBack={() => {
                  setSelectedInvoice(null);
                  setCurrentView('list');
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Global Footer - Hidden on Print */}
      <footer className="bg-transparent border-t border-slate-200/40 dark:border-slate-800/40 py-8 text-center text-xs text-slate-400 dark:text-slate-500 print:hidden mt-12 transition-colors">
        <p className="font-semibold text-slate-500 dark:text-slate-400">Invoice Pro</p>
        <p className="text-[10px] mt-1 text-slate-400 dark:text-slate-500">Secure client-side storage holds all invoice data within your browser session.</p>
      </footer>
    </div>
  );
}
