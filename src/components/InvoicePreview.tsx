import { useState, useRef, useEffect } from 'react';
import { Printer, Edit, ArrowLeft, Calendar, FileText, Coins, Download, Globe, RefreshCw, FileCode, Database, Check, Image, Cloud, CloudUpload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toPng, toJpeg } from 'html-to-image';
import { User } from 'firebase/auth';
import { jsPDF } from 'jspdf';
import { Invoice } from '../types';
import { CURRENCIES, getCurrencySymbol, convertAmount, EXCHANGE_RATES } from '../constants';
import { calculateInvoiceTotals, getNormalizedStatus } from '../utils/finance';
import { initAuth, googleSignIn, exportInvoiceToDrive, exportImageToDrive } from '../utils/googleDrive';

const isLightColor = (hex: string) => {
  if (!hex || typeof hex !== 'string') return false;
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length !== 6) return false;
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
  return yiq >= 160;
};

interface InvoicePreviewProps {
  invoice: Invoice;
  onEdit: () => void;
  onBack: () => void;
}

export default function InvoicePreview({ invoice, onEdit, onBack }: InvoicePreviewProps) {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [selectedConversionAmount, setSelectedConversionAmount] = useState<number | null>(null);
  const [selectedSourceLabel, setSelectedSourceLabel] = useState<string>('Grand Total');
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  // Google Drive Integration States
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isSavingToDrive, setIsSavingToDrive] = useState<string | null>(null);
  const [driveStatus, setDriveStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    // Monitor Google Drive active session
    const unsubscribe = initAuth(
      (currentUser, token) => {
        setDriveUser(currentUser);
        setDriveToken(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleDriveSignIn = async () => {
    try {
      setDriveStatus(null);
      const result = await googleSignIn();
      if (result) {
        setDriveUser(result.user);
        setDriveToken(result.accessToken);
        setDriveStatus({ type: 'success', message: 'Connected to Google Drive successfully!' });
      }
    } catch (err) {
      console.error('Google Sign In Error', err);
      setDriveStatus({ type: 'error', message: 'Failed to sign in. Verify popup permissions.' });
    }
  };

  const handleExportToDrive = async (format: 'jpg' | 'text' | 'json') => {
    setIsSavingToDrive(format.toUpperCase());
    setDriveStatus(null);
    try {
      if (format === 'jpg') {
        if (!invoiceRef.current) throw new Error('Invoice container not found');
        const element = invoiceRef.current;
        // Generate clean JPG snapshot of the invoice
        const dataUrl = await toJpeg(element, {
          backgroundColor: '#ffffff',
          style: {
            transform: 'scale(1)',
            borderRadius: '0px',
            boxShadow: 'none',
          },
          quality: 0.95,
          pixelRatio: 2,
        });
        const filename = await exportImageToDrive(invoice, dataUrl);
        setDriveStatus({
          type: 'success',
          message: `Saved as JPG '${filename}' inside 'Invoice Pro' folder in your Google Drive!`
        });
      } else {
        const filename = await exportInvoiceToDrive(invoice, format);
        setDriveStatus({
          type: 'success',
          message: `Saved as '${filename}' inside 'Invoice Pro' folder in your Google Drive!`
        });
      }
    } catch (err: any) {
      console.error('Google Drive export error', err);
      setDriveStatus({
        type: 'error',
        message: 'Failed to upload invoice to Google Drive.'
      });
    } finally {
      setIsSavingToDrive(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const exportPDF = async () => {
    if (!invoiceRef.current) return;
    setIsExporting('PDF');
    try {
      const element = invoiceRef.current;
      const dataUrl = await toPng(element, {
        backgroundColor: '#ffffff',
        style: {
          transform: 'scale(1)',
          borderRadius: '0px',
          boxShadow: 'none',
        },
        quality: 1.0,
        pixelRatio: 2,
      });

      const widthPx = element.offsetWidth;
      const heightPx = element.offsetHeight;
      const mmWidth = widthPx * 0.264583;
      const mmHeight = heightPx * 0.264583;

      const pdf = new jsPDF({
        orientation: mmWidth > mmHeight ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [mmWidth, mmHeight],
      });

      pdf.addImage(dataUrl, 'PNG', 0, 0, mmWidth, mmHeight);
      pdf.save(`Invoice_${invoice.invoiceNumber}.pdf`);

      setCopiedFormat('PDF');
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (err) {
      console.error('Failed to export as PDF', err);
    } finally {
      setIsExporting(null);
    }
  };

  const exportImage = async (format: 'png' | 'jpeg') => {
    if (!invoiceRef.current) return;
    setIsExporting(format.toUpperCase());
    try {
      const element = invoiceRef.current;
      
      const options = {
        backgroundColor: '#ffffff',
        style: {
          transform: 'scale(1)',
          borderRadius: '0px',
          boxShadow: 'none',
        },
        quality: 0.95,
        pixelRatio: 2,
      };

      let dataUrl = '';
      if (format === 'png') {
        dataUrl = await toPng(element, options);
      } else {
        dataUrl = await toJpeg(element, options);
      }

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Invoice_${invoice.invoiceNumber}.${format === 'jpeg' ? 'jpg' : 'png'}`;
      link.click();
      
      setCopiedFormat(format === 'jpeg' ? 'JPG' : 'PNG');
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (err) {
      console.error(`Failed to export as ${format}`, err);
    } finally {
      setIsExporting(null);
    }
  };

  const exportWord = () => {
    setIsExporting('WORD');
    try {
      const createdDate = new Date(invoice.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      const { subtotal, total, amountPaid, balanceDue, discountDeduction } = calculateInvoiceTotals(invoice);
      const isDiscounted = invoice.discountType && invoice.discountType !== 'none';
      const normStatus = getNormalizedStatus(invoice.paymentStatus);
      const statusText = normStatus === 'paid' ? 'Fully Paid' : (normStatus === 'partial' ? 'Partially Paid' : 'Unpaid');

      const htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
          <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
          <title>Invoice ${invoice.invoiceNumber}</title>
          <!--[if gte mso 9]>
          <xml>
            <w:WordDocument>
              <w:View>Print</w:View>
              <w:Zoom>100</w:Zoom>
            </w:WordDocument>
          </xml>
          <![endif]-->
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #000000; padding: 40px; background-color: #ffffff; }
            .header-table { width: 100%; border-bottom: 3px solid #000000; padding-bottom: 20px; margin-bottom: 25px; }
            .title { font-size: 28px; font-weight: 800; color: #000000; font-family: 'Segoe UI', Arial, sans-serif; letter-spacing: -0.5px; }
            .invoice-no { font-family: monospace; font-size: 14px; font-weight: bold; color: #000000; margin-top: 5px; }
            .meta-section { width: 100%; margin-bottom: 30px; }
            .meta-block { vertical-align: top; width: 50%; }
            .label { font-size: 10px; font-weight: 800; color: #000000; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
            .value-bold { font-size: 14px; font-weight: bold; color: #000000; }
            .value-text { font-size: 12px; color: #000000; line-height: 1.5; }
            .items-table { width: 100%; border-collapse: collapse; margin-top: 25px; margin-bottom: 25px; }
            .items-table th { background-color: #f8fafc; padding: 12px 10px; text-align: left; font-size: 11px; font-weight: bold; color: #000000; text-transform: uppercase; border-bottom: 2px solid #000000; }
            .items-table td { padding: 12px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #000000; }
            .totals-container { width: 100%; margin-top: 20px; }
            .totals-wrapper { width: 320px; margin-left: auto; border-top: 2px solid #000000; padding-top: 15px; }
            .total-row { width: 100%; margin-bottom: 8px; }
            .total-label { font-size: 12px; color: #000000; }
            .total-val { font-size: 12px; font-weight: bold; text-align: right; color: #000000; }
            .grand-total-label { font-size: 14px; font-weight: 800; color: #000000; }
            .grand-total-val { font-size: 16px; font-weight: 800; text-align: right; color: #000000; }
            .badge-paid { padding: 4px 10px; background-color: #f1f5f9; color: #000000; font-size: 11px; font-weight: bold; border-radius: 6px; border: 1px solid #cbd5e1; }
            .badge-due { padding: 4px 10px; background-color: #f1f5f9; color: #000000; font-size: 11px; font-weight: bold; border-radius: 6px; border: 1px solid #cbd5e1; }
            .footer { text-align: center; border-top: 1px solid #cbd5e1; padding-top: 20px; margin-top: 40px; font-size: 11px; color: #000000; }
          </style>
        </head>
        <body>
          <table class="header-table">
            <tr>
              <td>
                <div class="title">INVOICE</div>
                <div class="invoice-no"># ${invoice.invoiceNumber}</div>
                <div style="font-size: 11px; color: #000000; margin-top: 6px;">Date Generated: ${createdDate}</div>
              </td>
              <td style="text-align: right; vertical-align: bottom;">
                <div style="font-weight: 800; font-size: 18px; color: #000000;">${invoice.yourName}</div>
                <div style="font-size: 11px; color: #000000; margin-top: 4px;">Issuer / Professional Contractor</div>
                <div style="font-size: 11px; font-weight: bold; color: #000000; margin-top: 4px;">Status: <span class="${normStatus === 'paid' ? 'badge-paid' : 'badge-due'}">${statusText}</span></div>
              </td>
            </tr>
          </table>

          <table class="meta-section">
            <tr>
              <td class="meta-block">
                <div class="label">Recipient (Bill To)</div>
                <div class="value-bold">${invoice.clientName}</div>
                <div style="font-size: 11px; color: #000000; margin-top: 2px;">Official Project Recipient</div>
              </td>
              <td class="meta-block" style="padding-left: 20px;">
                ${invoice.invoiceDetails ? `
                  <div class="label">Memo / Details</div>
                  <div class="value-text" style="white-space: pre-wrap;">${invoice.invoiceDetails}</div>
                ` : ''}
              </td>
            </tr>
          </table>

          <table class="items-table">
            <thead>
              <tr>
                <th>Item Description</th>
                <th style="text-align: right; width: 80px;">Quantity</th>
                <th style="text-align: right; width: 120px;">Unit Price</th>
                <th style="text-align: right; width: 120px;">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${invoice.items.map(item => `
                <tr>
                  <td><b>${item.description}</b></td>
                  <td style="text-align: right;">${item.quantity}</td>
                  <td style="text-align: right;">${getCurrencySymbol(invoice.currency || 'USD')}${item.price.toFixed(2)}</td>
                  <td style="text-align: right;"><b>${getCurrencySymbol(invoice.currency || 'USD')}${(item.quantity * item.price).toFixed(2)}</b></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals-container">
            <div class="totals-wrapper">
              <table style="width: 100%;">
                <tr>
                  <td class="total-label">Subtotal:</td>
                  <td class="total-val">${getCurrencySymbol(invoice.currency || 'USD')}${subtotal.toFixed(2)}</td>
                </tr>
                ${isDiscounted ? `
                <tr>
                  <td class="total-label" style="color: #000000;">Discount Deduction:</td>
                  <td class="total-val" style="color: #000000;">-${getCurrencySymbol(invoice.currency || 'USD')}${discountDeduction.toFixed(2)}</td>
                </tr>
                ` : ''}
                <tr>
                  <td class="grand-total-label">Grand Total:</td>
                  <td class="grand-total-val">${getCurrencySymbol(invoice.currency || 'USD')}${total.toFixed(2)}</td>
                </tr>
                <tr>
                  <td class="total-label" style="color: #000000; font-weight: bold;">Amount Paid:</td>
                  <td class="total-val" style="color: #000000; font-weight: bold;">${getCurrencySymbol(invoice.currency || 'USD')}${amountPaid.toFixed(2)}</td>
                </tr>
                <tr>
                  <td class="total-label" style="color: #000000; font-weight: bold;">Remaining Balance:</td>
                  <td class="total-val" style="color: #000000; font-weight: bold;">${getCurrencySymbol(invoice.currency || 'USD')}${balanceDue.toFixed(2)}</td>
                </tr>
              </table>
            </div>
          </div>

          <div class="footer">
            Thank you for your business! Generated professionally on ${createdDate}.
          </div>
        </body>
        </html>
      `;

      // Prepend Byte Order Mark (BOM) to force UTF-8 parsing in MS Word!
      const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Invoice_${invoice.invoiceNumber}.doc`;
      link.click();
      URL.revokeObjectURL(url);

      setCopiedFormat('WORD');
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (err) {
      console.error('Word export error', err);
    } finally {
      setIsExporting(null);
    }
  };

  // Perform Calculations using centralized source of truth
  const { subtotal, total, amountPaid, balanceDue, discountDeduction } = calculateInvoiceTotals(invoice);
  const baseCurrency = invoice.currency || 'USD';
  const normStatus = getNormalizedStatus(invoice.paymentStatus);
  const isDiscounted = invoice.discountType && invoice.discountType !== 'none';
  const accentColor = invoice.invoiceColor || '#2563eb';

  // Initialize selected amount to Grand Total
  useState(() => {
    setSelectedConversionAmount(total);
  });

  // Format date and time
  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return {
        date: date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }),
        time: date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      };
    } catch {
      return { date: isoString, time: '' };
    }
  };

  const createdDateTime = formatDateTime(invoice.createdAt);
  const updatedDateTime = invoice.updatedAt ? formatDateTime(invoice.updatedAt) : null;

  // Formatters
  const formatCurrency = (val: number, currCode: string) => {
    return `${getCurrencySymbol(currCode)}${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currCode}`;
  };

  // Export handlers
  const downloadJSON = () => {
    const dataStr = JSON.stringify({
      ...invoice,
      calculations: {
        subtotal,
        discountDeduction,
        total,
        amountPaid,
        balanceDue
      }
    }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Invoice_${invoice.invoiceNumber}.json`;
    link.click();
    URL.revokeObjectURL(url);
    
    setCopiedFormat('JSON');
    setTimeout(() => setCopiedFormat(null), 2000);
  };

  const downloadCSV = () => {
    const headers = ['Invoice Number', 'Issuer', 'Client', 'Date', 'Status', 'Currency', 'Subtotal', 'Discount Deducted', 'Grand Total', 'Amount Paid', 'Outstanding Balance'];
    const rows = [
      [
        invoice.invoiceNumber,
        invoice.yourName,
        invoice.clientName,
        new Date(invoice.createdAt).toLocaleDateString(),
        normStatus,
        baseCurrency,
        subtotal,
        discountDeduction,
        total,
        amountPaid,
        balanceDue
      ]
    ];
    
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Invoice_${invoice.invoiceNumber}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    setCopiedFormat('CSV');
    setTimeout(() => setCopiedFormat(null), 2000);
  };

  const selectAmountForConversion = (amount: number, label: string) => {
    setSelectedConversionAmount(amount);
    setSelectedSourceLabel(label);
  };

  // Status Badge details
  let statusBadgeBg = 'bg-slate-50 text-black border border-slate-300 font-extrabold';
  let statusBadgeDot = 'bg-black';
  let statusBadgeLabel = 'Paid';
  
  if (normStatus === 'partial') {
    statusBadgeBg = 'bg-slate-50 text-black border border-slate-300 font-extrabold';
    statusBadgeDot = 'bg-slate-700';
    statusBadgeLabel = 'Partial';
  } else if (normStatus === 'unpaid') {
    statusBadgeBg = 'bg-slate-50 text-black border border-slate-300 font-extrabold';
    statusBadgeDot = 'bg-slate-400';
    statusBadgeLabel = 'Unpaid';
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      transition={{ duration: 0.2 }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* LEFT PANEL: High Fidelity Professional Invoice Sheet */}
      <div className="lg:col-span-8 space-y-6 print:col-span-12 print:w-full">
        {/* Action bar - Hidden on print and only on mobile */}
        <div className="flex flex-wrap justify-between items-center gap-3 print:hidden bg-white dark:bg-slate-900 p-4 rounded-xl border border-blue-100 dark:border-slate-800 shadow-sm md:hidden transition-colors">
          <button
            onClick={onBack}
            className="px-3 py-1.5 text-slate-600 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50/60 rounded-lg transition-all flex items-center gap-1.5 text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onEdit}
              className="px-3 py-1.5 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 rounded-lg transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <Edit className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              onClick={exportPDF}
              className="px-3 py-1.5 text-white bg-slate-900 hover:bg-black rounded-lg shadow-sm transition-all flex items-center gap-1.5 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Printable Invoice Card */}
        <div 
          ref={invoiceRef} 
          className="rounded-3xl border border-slate-300 shadow-xl shadow-slate-100/40 overflow-hidden print:border-none print:shadow-none print:rounded-none relative transition-colors"
          style={{ backgroundColor: invoice.internalColor || '#ffffff' }}
        >
          
          {/* Aesthetic Brand Side Margin Accents for ultra-premium look - matching the black typography */}
          <div 
            className="absolute top-0 left-0 w-1.5 h-full print:hidden bg-black" 
          />

          {/* Premium Invoice Top Banner */}
          <div className="pl-8 md:pl-10 pr-8 py-8 md:py-10 border-b border-slate-300 flex flex-col md:flex-row md:justify-between md:items-start gap-6 print:bg-none print:border-b-2 print:border-slate-300 transition-colors bg-transparent">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {invoice.brandLogo ? (
                  <div className="bg-white p-2 rounded-2xl shadow-md border border-slate-200 flex items-center justify-center">
                    <img src={invoice.brandLogo} alt="Brand Logo" className="h-12 w-auto object-contain rounded" referrerPolicy="no-referrer" />
                  </div>
                ) : (
                  <div 
                    className="text-white p-3 rounded-2xl shadow-md flex items-center justify-center bg-black"
                  >
                    <FileText className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h1 className="text-2xl font-black text-black tracking-tight">INVOICE</h1>
                  <p 
                    className="text-xs font-mono font-bold tracking-wider uppercase mt-0.5 text-black"
                  >
                    {invoice.invoiceNumber}
                  </p>
                </div>
              </div>

              {/* Chronology info */}
              <div className="flex flex-col gap-1 text-black text-xs font-medium">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-black" />
                  <span>Generated On: <strong className="text-black font-extrabold">{createdDateTime.date} at {createdDateTime.time}</strong></span>
                </div>
                {updatedDateTime && (
                  <div className="flex items-center gap-1.5 text-black bg-slate-100 py-0.5 px-2 rounded-md w-fit mt-1 border border-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-black" />
                    <span>Modified: <strong className="font-extrabold">{updatedDateTime.date} at {updatedDateTime.time}</strong></span>
                  </div>
                )}
              </div>
            </div>

            {/* Issuer side info */}
            <div className="text-left md:text-right space-y-2 md:self-stretch flex flex-col justify-between items-start md:items-end">
              <div>
                <span 
                  className="text-[10px] uppercase font-black tracking-widest px-3 py-1 rounded-full border bg-transparent text-black border-black"
                >
                  Contractor / Issuer
                </span>
                <h3 className="text-lg font-black text-black mt-2">{invoice.yourName}</h3>
              </div>
              
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold border ${statusBadgeBg}`}>
                <Coins className="w-3.5 h-3.5" />
                <span className="uppercase tracking-wide">{statusBadgeLabel} Payment Status</span>
              </div>
            </div>
          </div>

          {/* Client Specifics and Details */}
          <div className="px-8 md:px-10 py-6 md:py-8 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-100/10 border-b border-slate-300 print:bg-none">
            <div className="space-y-2">
              <span className="text-[10px] uppercase font-black tracking-wider text-black block">Recipient (Bill To)</span>
              <div className="flex items-center gap-2.5 mt-1.5">
                <div className="w-9 h-9 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-sm shadow-sm print:shadow-none">
                  {invoice.clientName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="text-base font-black text-black">{invoice.clientName}</h4>
                  <p className="text-xs text-black font-semibold">Official Project Client</p>
                </div>
              </div>
            </div>

            {invoice.invoiceDetails && (
              <div className="space-y-2 md:border-l md:border-slate-300 md:pl-6">
                <span className="text-[10px] uppercase font-black tracking-wider text-black block">Memo / Details</span>
                <p className="text-black text-xs leading-relaxed whitespace-pre-wrap mt-1 font-medium">{invoice.invoiceDetails}</p>
              </div>
            )}
          </div>

          {/* Professional Table layout */}
          <div className="px-8 md:px-10 py-6 overflow-x-auto">
            <p className="text-[10px] font-bold text-black mb-2 print:hidden">💡 Click on any amount column below to convert it in the right sidebar.</p>
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr className="border-b-2 border-slate-300 text-[10px] uppercase font-black tracking-widest text-black">
                  <th className="py-3 pl-2">Item Description</th>
                  <th className="py-3 text-right w-24">Quantity</th>
                  <th className="py-3 text-right w-32">Unit Price</th>
                  <th className="py-3 text-right w-32 pr-2">Total Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {invoice.items.map((item) => {
                  const lineTotal = item.quantity * item.price;
                  return (
                    <tr 
                      key={item.id} 
                      className="text-black hover:bg-slate-50 transition-colors group cursor-pointer print:hover:bg-transparent"
                    >
                      <td className="py-4 pl-2 font-bold text-black max-w-xs truncate">
                        {item.description}
                      </td>
                      <td className="py-4 text-right font-mono text-black font-medium">
                        {item.quantity}
                      </td>
                      <td 
                        onClick={() => selectAmountForConversion(item.price, `Unit Price of '${item.description}'`)}
                        className="py-4 text-right font-mono text-black hover:text-blue-600 hover:font-bold transition-all"
                        title="Click to convert this unit price"
                      >
                        <span className="underline decoration-dotted decoration-slate-400 group-hover:decoration-blue-600 font-medium">
                          {getCurrencySymbol(baseCurrency)}{item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td 
                        onClick={() => selectAmountForConversion(lineTotal, `Line Total of '${item.description}'`)}
                        className="py-4 text-right font-mono font-black text-black pr-2 hover:text-blue-600 transition-all"
                        title="Click to convert this line total"
                      >
                        <span className="underline decoration-dotted decoration-slate-400 group-hover:decoration-blue-600">
                          {getCurrencySymbol(baseCurrency)}{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Financial Totals Breakdown Sheet */}
          <div className="border-t-2 border-slate-300 px-8 md:px-10 py-6 md:py-8 flex flex-col md:flex-row justify-between items-start md:items-stretch gap-6 print:bg-none transition-colors bg-transparent">
            <div className="max-w-md text-[11px] text-black self-center print:hidden space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-300 font-medium">
              <p className="font-extrabold text-black">Payment Instructions</p>
              <p className="leading-relaxed">
                Please settle the due amount based on the selected policy. Currency conversion rates displayed are reference rates. Ensure correct base currency amounts when transferring funds.
              </p>
            </div>

            <div className="w-full md:w-80 space-y-3 md:self-end">
              <div 
                className="flex justify-between text-xs text-black font-bold cursor-pointer hover:text-blue-600"
                onClick={() => selectAmountForConversion(subtotal, 'Subtotal')}
              >
                <span className="underline decoration-dotted">Subtotal:</span>
                <span className="font-mono">{getCurrencySymbol(baseCurrency)}{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              {isDiscounted && (
                <div 
                  className="flex justify-between text-xs text-black font-bold cursor-pointer"
                  onClick={() => selectAmountForConversion(discountDeduction, 'Discount')}
                >
                  <span>Discount ({invoice.discountType === 'percent' ? `${invoice.discountValue}%` : 'Flat'}):</span>
                  <span className="font-mono">-{getCurrencySymbol(baseCurrency)}{discountDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              )}

              <div 
                className="flex justify-between text-sm font-black text-black cursor-pointer hover:text-blue-600"
                onClick={() => selectAmountForConversion(total, 'Grand Total')}
              >
                <span className="underline decoration-dotted">Grand Total:</span>
                <span 
                  className="font-mono text-base font-black text-black" 
                >
                  {getCurrencySymbol(baseCurrency)}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div 
                className="flex justify-between text-sm font-extrabold text-black bg-slate-50 px-3 py-2 rounded-xl border border-slate-300 cursor-pointer hover:bg-slate-100 transition-all print:bg-none"
                onClick={() => selectAmountForConversion(amountPaid, 'Amount Paid')}
              >
                <span className="underline decoration-dotted">Amount Paid:</span>
                <span className="font-mono font-black text-black">{getCurrencySymbol(baseCurrency)}{amountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              {balanceDue > 0 && (
                <div 
                  className="flex justify-between text-sm font-extrabold text-black bg-slate-50 px-3 py-2 rounded-xl border border-slate-300 cursor-pointer hover:bg-slate-100 transition-all print:bg-none"
                  onClick={() => selectAmountForConversion(balanceDue, 'Remaining Balance')}
                >
                  <span className="underline decoration-dotted">Remaining Balance:</span>
                  <span className="font-mono font-black text-black">{getCurrencySymbol(baseCurrency)}{balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              )}
            </div>
          </div>

          {/* Premium Footer */}
          <div className="hidden print:block text-center border-t border-slate-300 pt-8 pb-4 text-xs text-black font-medium">
            <p className="font-black text-black">Thank you for your business!</p>
            <p className="text-[10px] mt-1 font-mono">{invoice.invoiceNumber} — Generated professionally</p>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Live Interactive Currency Converter and Format Exporter */}
      <div className="lg:col-span-4 space-y-6 print:hidden">
        
        {/* Actions Card */}
        <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm p-5 space-y-4 transition-colors duration-300">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-850 pb-3">
            <div className="p-1.5 bg-slate-100 dark:bg-[#2c2c2e] text-slate-600 dark:text-slate-400 rounded-lg">
              <Printer className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7]">Action Station</h3>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={onBack}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Ledger
            </button>

            <button
              onClick={onEdit}
              className="w-full px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border"
              style={{ 
                backgroundColor: isLightColor(accentColor) ? '#f5f5f7' : `${accentColor}15`, 
                color: isLightColor(accentColor) ? '#1d1d1f' : accentColor,
                borderColor: isLightColor(accentColor) ? '#e5e5ea' : 'transparent'
              }}
            >
              <Edit className="w-4 h-4" />
              Edit This Invoice
            </button>

            <button
              onClick={exportPDF}
              className={`w-full px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer border ${
                isLightColor(accentColor)
                  ? 'bg-slate-900 text-white border-transparent'
                  : 'text-white border-transparent'
              }`}
              style={{ backgroundColor: isLightColor(accentColor) ? undefined : accentColor }}
            >
              <FileText className="w-4 h-4" />
              Export to PDF / Print Sheet
            </button>

            <hr className="border-slate-100 dark:border-slate-800/60 my-1" />

            <div className="space-y-2 text-left">
              <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 dark:text-slate-500 block">Google Drive Cloud Export</span>
              {driveUser ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/20 px-2 py-1 rounded-lg border border-emerald-100 dark:border-emerald-900/40 w-fit">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="truncate max-w-[150px]">Connected: {driveUser.email}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleExportToDrive('jpg')}
                      disabled={isSavingToDrive !== null}
                      className="px-2.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 dark:hover:bg-orange-950/40 text-orange-750 dark:text-orange-400 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-orange-100/40 dark:border-orange-900/30"
                    >
                      {isSavingToDrive === 'JPG' ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <CloudUpload className="w-3 h-3 text-orange-500" />
                      )}
                      Save JPG
                    </button>
                    
                    <button
                      onClick={() => handleExportToDrive('text')}
                      disabled={isSavingToDrive !== null}
                      className="px-2.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/20 dark:hover:bg-blue-950/40 text-blue-700 dark:text-blue-400 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-blue-100/40 dark:border-blue-900/30"
                    >
                      {isSavingToDrive === 'TEXT' ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <CloudUpload className="w-3 h-3" />
                      )}
                      Save TXT
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
                    Connect your Google Account to export print-ready receipts directly to Drive.
                  </p>
                  <button
                    onClick={handleDriveSignIn}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#2c2c2e] dark:hover:bg-[#3a3a3c] text-slate-700 dark:text-[#f5f5f7] text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border border-slate-200/50 dark:border-slate-700/50"
                  >
                    <Cloud className="w-4 h-4 text-blue-500" />
                    Connect Google Drive
                  </button>
                </div>
              )}

              {/* Status Message */}
              <AnimatePresence>
                {driveStatus && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`mt-2 p-2.5 rounded-xl border text-[11px] font-semibold flex items-start gap-1.5 leading-relaxed ${
                      driveStatus.type === 'success'
                        ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800 dark:bg-emerald-950/10 dark:border-emerald-900/30 dark:text-emerald-400'
                        : 'bg-rose-50/50 border-rose-100 text-rose-800 dark:bg-rose-950/10 dark:border-rose-900/30 dark:text-rose-400'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {driveStatus.type === 'success' ? '✓' : '⚠'}
                    </span>
                    <span>{driveStatus.message}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Live Currency Selector / Highlight Converter Card */}
        <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm p-5 space-y-4 transition-colors duration-300">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-slate-100 dark:bg-[#2c2c2e] text-slate-600 dark:text-slate-400 rounded-lg">
                <Globe className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#f5f5f7]">Live Currency Hub</h3>
            </div>
            <span className="text-[10px] bg-blue-50 dark:bg-slate-950 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">Active</span>
          </div>

          {selectedConversionAmount !== null && (
            <div className="space-y-4">
              {/* Selected value metadata */}
              <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-extrabold block">Selected Amount</span>
                <span className="text-xs font-bold text-blue-900 dark:text-blue-300 line-clamp-1 mt-0.5">{selectedSourceLabel}</span>
                <div className="text-lg font-mono font-black text-blue-950 dark:text-blue-50 mt-1">
                  {formatCurrency(selectedConversionAmount, baseCurrency)}
                </div>
              </div>

              {/* Conversions Output Matrix */}
              <div className="space-y-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block">Unified Conversion Values</span>
                <div className="grid grid-cols-1 gap-2">
                  {CURRENCIES.map((c) => {
                    const converted = convertAmount(selectedConversionAmount, baseCurrency, c.code);
                    const isBase = c.code === baseCurrency;
                    return (
                      <div 
                        key={c.code}
                        className={`p-2.5 rounded-xl border flex justify-between items-center transition-all ${
                          isBase 
                            ? 'bg-blue-50/50 dark:bg-slate-850/50 border-blue-200 dark:border-slate-800 shadow-sm' 
                            : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-blue-100 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">{c.code}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">{c.name}</span>
                        </div>
                        <span className="text-xs font-mono font-extrabold text-blue-950 dark:text-blue-50">
                          {c.symbol}{converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div className="text-[9px] text-slate-400 dark:text-slate-500 leading-relaxed text-center italic">
                Exchange rates: 1 USD = {EXCHANGE_RATES.EUR} EUR | {EXCHANGE_RATES.GBP} GBP | {EXCHANGE_RATES.JPY} JPY | {EXCHANGE_RATES.CAD} CAD | {EXCHANGE_RATES.AUD} AUD | {EXCHANGE_RATES.INR} INR
              </div>
            </div>
          )}
        </div>

        {/* Different Formats Exporter Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-100 dark:border-slate-800 shadow-xl shadow-blue-50/30 dark:shadow-none p-5 space-y-4 transition-colors">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="p-1.5 bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400 rounded-lg">
              <Download className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-extrabold text-blue-950 dark:text-blue-50">One-Click Multi-Format Export</h3>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
            Generate and deliver high-fidelity documents and image copies instantly with a single click:
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-1">
            {/* PDF Export */}
            <button
              onClick={exportPDF}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-blue-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 rounded-lg transition-colors">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Save as PDF</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Perfect for print & document sharing</span>
                </div>
              </div>
              {copiedFormat === 'PDF' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-blue-500" />
              )}
            </button>

            {/* Word Export */}
            <button
              onClick={exportWord}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 rounded-lg transition-colors">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Word Document (.doc)</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Editable text format with exact layout</span>
                </div>
              </div>
              {isExporting === 'WORD' ? (
                <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
              ) : copiedFormat === 'WORD' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-indigo-500" />
              )}
            </button>

            {/* PNG Export */}
            <button
              onClick={() => exportImage('png')}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-rose-50 group-hover:text-rose-600 dark:group-hover:text-rose-400 rounded-lg transition-colors">
                  <Image className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">PNG High-Res Image</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Lossless digital image snapshot</span>
                </div>
              </div>
              {isExporting === 'PNG' ? (
                <RefreshCw className="w-4 h-4 text-rose-600 animate-spin" />
              ) : copiedFormat === 'PNG' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-rose-500" />
              )}
            </button>

            {/* JPG Export */}
            <button
              onClick={() => exportImage('jpeg')}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-orange-50 group-hover:text-orange-600 dark:group-hover:text-orange-400 rounded-lg transition-colors">
                  <Image className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">JPG Clean Image</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Highly compatible compressed image</span>
                </div>
              </div>
              {isExporting === 'JPEG' ? (
                <RefreshCw className="w-4 h-4 text-orange-600 animate-spin" />
              ) : copiedFormat === 'JPG' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-orange-500" />
              )}
            </button>

            {/* Spreadsheet CSV Export */}
            <button
              onClick={downloadCSV}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 rounded-lg transition-colors">
                  <FileCode className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Spreadsheet CSV</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Compatible with Excel & Sheets</span>
                </div>
              </div>
              {copiedFormat === 'CSV' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-emerald-500" />
              )}
            </button>

            {/* JSON Export */}
            <button
              onClick={downloadJSON}
              disabled={isExporting !== null}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 hover:bg-blue-50/20 dark:hover:bg-slate-800 text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-500 group-hover:bg-purple-50 group-hover:text-purple-600 dark:group-hover:text-purple-400 rounded-lg transition-colors">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Raw JSON Records</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Secure data backup and portable file</span>
                </div>
              </div>
              {copiedFormat === 'JSON' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-purple-500" />
              )}
            </button>
          </div>
        </div>

      </div>
    </motion.div>
  );
}
