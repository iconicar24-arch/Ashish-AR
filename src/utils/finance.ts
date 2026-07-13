import { Invoice } from '../types';

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  discountDeduction: number; // Alias for consistency
  total: number;
  amountPaid: number;
  balanceDue: number;
}

export function getNormalizedStatus(status: string): 'paid' | 'partial' | 'unpaid' {
  if (status === 'full' || status === 'paid') return 'paid';
  if (status === 'half' || status === 'partial') return 'partial';
  return 'unpaid';
}

export function calculateInvoiceTotals(inv: Invoice): InvoiceTotals {
  // 1. Calculate subtotal
  const subtotal = inv.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);

  // 2. Calculate discount
  let discount = 0;
  if (inv.discountType === 'percent') {
    discount = subtotal * ((inv.discountValue || 0) / 100);
  } else if (inv.discountType === 'flat') {
    discount = inv.discountValue || 0;
  }
  
  // Ensure discount doesn't exceed subtotal
  discount = Math.min(discount, subtotal);

  // 3. Grand total
  const total = Math.max(0, subtotal - discount);

  // 4. Amount paid
  let amountPaid = 0;
  if (inv.amountPaid !== undefined && inv.amountPaid !== null) {
    amountPaid = inv.amountPaid;
  } else {
    // Fallback for legacy status mapping
    if ((inv.paymentStatus as string) === 'full' || inv.paymentStatus === 'paid') {
      amountPaid = total;
    } else if ((inv.paymentStatus as string) === 'half' || inv.paymentStatus === 'partial') {
      amountPaid = total / 2;
    } else {
      amountPaid = 0;
    }
  }

  // Ensure amount paid doesn't exceed total (or allow it if they overpaid, but let's clamp for standard ledger safety)
  amountPaid = Math.min(amountPaid, total);

  // 5. Balance due
  const balanceDue = Math.max(0, total - amountPaid);

  return {
    subtotal,
    discount,
    discountDeduction: discount,
    total,
    amountPaid,
    balanceDue
  };
}
