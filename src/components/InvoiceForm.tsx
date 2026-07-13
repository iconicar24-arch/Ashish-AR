import React, { useState, useEffect, FormEvent, useRef } from 'react';
import { Plus, Trash2, Save, ArrowLeft, Upload, Palette, Image as ImageIcon, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Invoice, InvoiceItem, PaymentStatus } from '../types';
import { CURRENCIES, getCurrencySymbol } from '../constants';
import { calculateInvoiceTotals } from '../utils/finance';

interface InvoiceFormProps {
  invoice?: Invoice; // If passed, we are editing this invoice
  onSave: (invoice: Omit<Invoice, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => void;
  onCancel: () => void;
}

const DESIGNER_COLORS = [
  { name: 'Clean White', value: '#ffffff' },
  { name: 'Classic Blue', value: '#2563eb' },
  { name: 'Emerald Green', value: '#10b981' },
  { name: 'Royal Purple', value: '#8b5cf6' },
  { name: 'Amber Orange', value: '#f59e0b' },
  { name: 'Charcoal Slate', value: '#475569' }
];

const INTERNAL_COLORS = [
  { name: 'Pristine White', value: '#ffffff' },
  { name: 'Iceberg Slate', value: '#f1f5f9' },
  { name: 'Warm Cream', value: '#fafaf9' },
  { name: 'Sage Tint', value: '#f0fdf4' },
  { name: 'Sky Mint', value: '#f0f9ff' },
  { name: 'Soft Gray', value: '#f4f4f5' }
];

export default function InvoiceForm({ invoice, onSave, onCancel }: InvoiceFormProps) {
  const [clientName, setClientName] = useState('');
  const [yourName, setYourName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDetails, setInvoiceDetails] = useState('');
  
  // Custom states matching requested features
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'flat'>('none');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [invoiceColor, setInvoiceColor] = useState('#ffffff');
  const [internalColor, setInternalColor] = useState('#ffffff');
  const [brandLogo, setBrandLogo] = useState<string>('');

  const [currency, setCurrency] = useState('USD');
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: '1', description: '', quantity: 1, price: 0 }
  ]);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pre-fill form if editing
  useEffect(() => {
    if (invoice) {
      setClientName(invoice.clientName);
      setYourName(invoice.yourName);
      setInvoiceNumber(invoice.invoiceNumber);
      setInvoiceDetails(invoice.invoiceDetails);
      setCurrency(invoice.currency || 'USD');
      setItems(invoice.items.length > 0 ? invoice.items : [{ id: '1', description: '', quantity: 1, price: 0 }]);
      
      // Load optional parameters
      const status = (invoice.paymentStatus as string) === 'full' ? 'paid' : ((invoice.paymentStatus as string) === 'half' ? 'partial' : (invoice.paymentStatus || 'paid'));
      setPaymentStatus(status as PaymentStatus);
      setAmountPaid(invoice.amountPaid !== undefined ? invoice.amountPaid : 0);
      setDiscountType(invoice.discountType || 'none');
      setDiscountValue(invoice.discountValue || 0);
      setInvoiceColor(invoice.invoiceColor || '#ffffff');
      setInternalColor(invoice.internalColor || '#ffffff');
      setBrandLogo(invoice.brandLogo || '');
    } else {
      // Auto-generate invoice number for new invoices
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      setInvoiceNumber(`INV-2026-${randomNum}`);
    }
  }, [invoice]);

  const handleAddItem = () => {
    const newItem: InvoiceItem = {
      id: Date.now().toString(),
      description: '',
      quantity: 1,
      price: 0
    };
    setItems([...items, newItem]);
  };

  // ONE-CLICK DELETION OF ITEMS
  // If user deletes the last item, we automatically insert a clean blank item to prevent system breaks
  const handleRemoveItem = (id: string) => {
    const updated = items.filter(item => item.id !== id);
    if (updated.length === 0) {
      setItems([{ id: Date.now().toString(), description: '', quantity: 1, price: 0 }]);
    } else {
      setItems(updated);
    }
    setError('');
  };

  const handleItemChange = (id: string, field: keyof InvoiceItem, value: string | number) => {
    setItems(
      items.map(item => {
        if (item.id === id) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  // Financial Calculations for current draft
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
  let discountDeduction = 0;
  if (discountType === 'percent') {
    discountDeduction = subtotal * ((discountValue || 0) / 100);
  } else if (discountType === 'flat') {
    discountDeduction = discountValue || 0;
  }
  discountDeduction = Math.min(discountDeduction, subtotal);
  const grandTotal = Math.max(0, subtotal - discountDeduction);
  const outstandingBalance = Math.max(0, grandTotal - amountPaid);

  // Auto-fill custom payment amount when status is changed
  const handleStatusChange = (status: PaymentStatus) => {
    setPaymentStatus(status);
    if (status === 'paid') {
      setAmountPaid(grandTotal);
    } else if (status === 'unpaid') {
      setAmountPaid(0);
    } else if (status === 'partial') {
      setAmountPaid(Number((grandTotal / 2).toFixed(2)));
    }
  };

  // Handle logo file processing
  const processLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, JPEG, or SVG).');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setError('Brand logo file must be smaller than 100MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setBrandLogo(e.target.result as string);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processLogoFile(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processLogoFile(e.dataTransfer.files[0]);
    }
  };

  const removeLogo = () => {
    setBrandLogo('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!clientName.trim()) {
      setError('Client Name is required.');
      return;
    }
    if (!yourName.trim()) {
      setError('Your Name (Issuer) is required.');
      return;
    }
    if (!invoiceNumber.trim()) {
      setError('Invoice Number is required.');
      return;
    }
    
    // Check items
    const invalidItem = items.find(item => !item.description.trim() || item.quantity <= 0 || item.price < 0);
    if (invalidItem) {
      setError('Please make sure all items have a valid description, quantity greater than 0, and non-negative price.');
      return;
    }

    onSave({
      id: invoice?.id,
      invoiceNumber: invoiceNumber.trim(),
      clientName: clientName.trim(),
      yourName: yourName.trim(),
      invoiceDetails: invoiceDetails.trim(),
      items,
      paymentStatus,
      amountPaid,
      discountType,
      discountValue,
      invoiceColor,
      internalColor,
      brandLogo,
      currency,
      createdAt: invoice?.createdAt // Keep original creation date if editing
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.25 }}
      className="bg-white dark:bg-[#1c1c1e] rounded-3xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm overflow-hidden transition-colors"
    >
      <div className="bg-blue-600 px-6 py-5 text-white flex justify-between items-center" style={{ backgroundColor: invoiceColor }}>
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-100" />
            {invoice ? 'Edit Invoice Layout' : 'Generate Premium Invoice'}
          </h2>
          <p className="text-blue-100 text-xs mt-0.5">
            {invoice ? `Updating ${invoice.invoiceNumber}` : 'Configure custom branding, colors, discounts, and custom payment amounts'}
          </p>
        </div>
        <button
          onClick={onCancel}
          className="text-white hover:bg-white/10 transition-colors px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-sm font-medium border border-white/20"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-8">
        {error && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
            {error}
          </div>
        )}

        {/* SECTION 1: Brand Customization (Logo & Theme Accent Color) */}
        <div className="bg-slate-50/70 dark:bg-slate-950/50 p-5 md:p-6 rounded-2xl border border-blue-50/50 dark:border-slate-800/60 grid grid-cols-1 md:grid-cols-2 gap-6 transition-colors">
          {/* Logo Drag-n-Drop */}
          <div className="space-y-2">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Brand Logo (Base64 saved)</label>
            {brandLogo ? (
              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <img src={brandLogo} alt="Uploaded logo preview" className="h-14 w-auto object-contain rounded bg-slate-50" referrerPolicy="no-referrer" />
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Logo Uploaded</p>
                  <button
                    type="button"
                    onClick={removeLogo}
                    className="text-[10px] font-bold text-red-500 hover:text-red-700 underline mt-0.5"
                  >
                    Remove Logo
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Upload className="w-5 h-5 text-slate-400 dark:text-slate-600" />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Drag & Drop or <span className="text-blue-600 dark:text-blue-400 underline">Browse Logo</span>
                </span>
                <span className="text-[9px] text-slate-400 uppercase">PNG, JPG up to 100MB</span>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleLogoUpload}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            )}
          </div>

          {/* Color customization */}
          <div className="space-y-3">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Customize Invoice Color Theme</label>
            <div className="grid grid-cols-6 gap-2">
              {DESIGNER_COLORS.map((col) => (
                <button
                  type="button"
                  key={col.value}
                  onClick={() => setInvoiceColor(col.value)}
                  className={`w-full aspect-square rounded-xl border-2 transition-all relative ${
                    invoiceColor === col.value
                      ? 'border-slate-800 dark:border-white scale-105 shadow-md shadow-slate-100 dark:shadow-none'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: col.value }}
                  title={col.name}
                >
                  {invoiceColor === col.value && (
                    <div className="absolute inset-0 m-auto w-2 h-2 rounded-full bg-slate-600 shadow-sm" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Custom Hex:</span>
              <input
                type="text"
                value={invoiceColor}
                onChange={(e) => setInvoiceColor(e.target.value)}
                placeholder="#2563eb"
                className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 focus:border-blue-500 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
              />
            </div>

            <hr className="border-slate-200 dark:border-slate-800/40 my-3" />

            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Customize Sheet Canvas Background (Internal Color)</label>
            <div className="grid grid-cols-6 gap-2">
              {INTERNAL_COLORS.map((col) => (
                <button
                  type="button"
                  key={col.value}
                  onClick={() => setInternalColor(col.value)}
                  className={`w-full aspect-square rounded-xl border-2 transition-all relative ${
                    internalColor === col.value
                      ? 'border-slate-800 dark:border-white scale-105 shadow-md shadow-slate-100 dark:shadow-none'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: col.value }}
                  title={col.name}
                >
                  {internalColor === col.value && (
                    <div className="absolute inset-0 m-auto w-2 h-2 rounded-full bg-slate-600 shadow-sm" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Custom Hex:</span>
              <input
                type="text"
                value={internalColor}
                onChange={(e) => setInternalColor(e.target.value)}
                placeholder="#ffffff"
                className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 focus:border-blue-500 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Core Invoice Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-blue-950 dark:text-blue-50">Your Name (Issuer / Sender)</label>
            <input
              type="text"
              value={yourName}
              onChange={(e) => setYourName(e.target.value)}
              placeholder="e.g. John Doe Consulting"
              className="w-full px-4 py-2.5 rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm placeholder:text-slate-400 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-blue-950 dark:text-blue-50">Client Name (Recipient)</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Acme Corporation"
              className="w-full px-4 py-2.5 rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm placeholder:text-slate-400 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-blue-950 dark:text-blue-50">Invoice Number</label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="e.g. INV-2026-001"
              className="w-full px-4 py-2.5 rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm placeholder:text-slate-400 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-blue-950 dark:text-blue-50">Base Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-medium"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) - {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* SECTION 3: Additional Notes / Memo */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-blue-950 dark:text-blue-50">Invoice Details / Memo Notes</label>
          <textarea
            value={invoiceDetails}
            onChange={(e) => setInvoiceDetails(e.target.value)}
            placeholder="Describe project details, payment terms, contact info, or Bank Account / IBAN routing details..."
            rows={3}
            className="w-full px-4 py-2.5 rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-sm placeholder:text-slate-400 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 resize-y"
          />
        </div>

        {/* SECTION 4: Items List */}
        <div className="space-y-4">
          <div className="flex justify-between items-center border-b border-blue-50 dark:border-slate-800 pb-2">
            <h3 className="text-base font-bold text-blue-950 dark:text-blue-50 flex items-center gap-2">
              Invoice Items
            </h3>
            <button
              type="button"
              onClick={handleAddItem}
              className="text-xs bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-lg flex items-center gap-1 font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item
            </button>
          </div>

          <div className="space-y-3">
            {/* Table Header for medium screens */}
            <div className="hidden md:grid grid-cols-12 gap-4 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              <div className="col-span-6">Description of the Item</div>
              <div className="col-span-2 text-right">Quantity</div>
              <div className="col-span-3 text-right">Unit Price ({getCurrencySymbol(currency)})</div>
              <div className="col-span-1 text-center">Action</div>
            </div>

            {items.map((item, index) => (
              <div
                key={item.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 md:p-0 rounded-xl bg-slate-50/50 dark:bg-slate-950 md:bg-transparent border border-slate-100 dark:border-slate-800 md:border-none"
              >
                {/* Description */}
                <div className="col-span-12 md:col-span-6 space-y-1">
                  <label className="block md:hidden text-xs font-semibold text-blue-950 dark:text-blue-200">Item Description</label>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                    placeholder="e.g. Website Design & Coding"
                    className="w-full px-3 py-2 rounded-lg border border-blue-100 dark:border-slate-800 focus:border-blue-500 outline-none transition-all text-sm bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Quantity */}
                <div className="col-span-6 md:col-span-2 space-y-1">
                  <label className="block md:hidden text-xs font-semibold text-blue-950 dark:text-blue-200 text-right md:text-left">Qty</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity === 0 ? '' : item.quantity}
                    onChange={(e) => handleItemChange(item.id, 'quantity', parseInt(e.target.value) || 0)}
                    placeholder="1"
                    className="w-full px-3 py-2 text-right rounded-lg border border-blue-100 dark:border-slate-800 focus:border-blue-500 outline-none transition-all text-sm bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Price */}
                <div className="col-span-6 md:col-span-3 space-y-1">
                  <label className="block md:hidden text-xs font-semibold text-blue-950 dark:text-blue-200 text-right">Unit Price ({getCurrencySymbol(currency)})</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={item.price === 0 ? '' : item.price}
                    onChange={(e) => handleItemChange(item.id, 'price', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-right rounded-lg border border-blue-100 dark:border-slate-800 focus:border-blue-500 outline-none transition-all text-sm bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* ONE-CLICK DELETION BUTTON */}
                <div className="col-span-12 md:col-span-1 flex justify-end md:justify-center items-center pt-2 md:pt-0 border-t border-slate-100 dark:border-slate-800 md:border-none mt-2 md:mt-0">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-all"
                    title="Remove item instantly"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION 5: Offering Discounts & Setting Payment Terms */}
        <div className="bg-slate-50/70 dark:bg-slate-950/50 p-5 md:p-6 rounded-2xl border border-blue-50/50 dark:border-slate-800/60 grid grid-cols-1 md:grid-cols-2 gap-6 transition-colors">
          {/* Custom Discount Panel */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Offer Customer Discount</h4>
            
            <div className="flex gap-2">
              {(['none', 'percent', 'flat'] as const).map((type) => (
                <button
                  type="button"
                  key={type}
                  onClick={() => {
                    setDiscountType(type);
                    if (type === 'none') setDiscountValue(0);
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all ${
                    discountType === type
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                  }`}
                >
                  {type === 'none' ? 'No Discount' : type === 'percent' ? 'Percentage %' : 'Flat Off'}
                </button>
              ))}
            </div>

            {discountType !== 'none' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="flex items-center gap-2"
              >
                <span className="text-xs font-semibold text-slate-500">
                  {discountType === 'percent' ? 'Percent Rate (%):' : 'Flat Amount Off:'}
                </span>
                <input
                  type="number"
                  min="0"
                  value={discountValue === 0 ? '' : discountValue}
                  onChange={(e) => setDiscountValue(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder={discountType === 'percent' ? '10' : '50.00'}
                  className="w-28 px-3 py-1.5 text-right rounded-xl border border-slate-200 dark:border-slate-800 focus:border-blue-500 outline-none text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                />
              </motion.div>
            )}
          </div>

          {/* Payment Terms & Custom Numerical Amount Paid */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Actual Ledger Payments</h4>
            
            <div className="flex gap-2">
              {(['paid', 'partial', 'unpaid'] as const).map((status) => (
                <button
                  type="button"
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all ${
                    paymentStatus === status
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                  }`}
                >
                  {status === 'paid' ? 'Fully Paid' : status === 'partial' ? 'Partially Paid' : 'Unpaid'}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Actual Payment Received Amount ({getCurrencySymbol(currency)}):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-right rounded-xl border border-blue-100 dark:border-slate-800 focus:border-blue-500 outline-none text-sm font-mono font-bold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setAmountPaid(grandTotal)}
                  className="px-2 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg text-[10px] font-bold uppercase transition-colors"
                  title="Apply full payment"
                >
                  Full
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 6: Order Summary Calculations Box */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 flex flex-col items-end space-y-2.5">
          <div className="flex justify-between w-full max-w-xs text-sm text-slate-500 dark:text-slate-400">
            <span>Subtotal:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {getCurrencySymbol(currency)}{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          {discountType !== 'none' && (
            <div className="flex justify-between w-full max-w-xs text-sm text-red-500">
              <span>Discount ({discountType === 'percent' ? `${discountValue}%` : 'Flat'}):</span>
              <span className="font-semibold">
                -{getCurrencySymbol(currency)}{discountDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          <div className="flex justify-between w-full max-w-xs text-base font-black text-blue-950 dark:text-blue-50 pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <span>Total Value:</span>
            <span>
              {getCurrencySymbol(currency)}{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex justify-between w-full max-w-xs text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            <span>Amount Paid:</span>
            <span>
              {getCurrencySymbol(currency)}{amountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex justify-between w-full max-w-xs text-sm font-semibold text-amber-600 dark:text-amber-500">
            <span>Remaining Balance:</span>
            <span>
              {getCurrencySymbol(currency)}{outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Form Actions footer */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all"
            style={{ backgroundColor: invoiceColor }}
          >
            <Save className="w-4 h-4" />
            {invoice ? 'Save Custom Invoice' : 'Generate Premium Invoice'}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
