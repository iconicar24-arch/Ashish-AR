export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  price: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientName: string;
  yourName: string;
  invoiceDetails: string;
  items: InvoiceItem[];
  paymentStatus: PaymentStatus;
  amountPaid: number; // Actual custom numerical payment amount
  discountType: 'none' | 'percent' | 'flat';
  discountValue: number;
  invoiceColor: string; // Theme color selected for the invoice (e.g. Hex or CSS class)
  internalColor?: string; // Color of the internal part of the invoice page (e.g., background or card fill)
  brandLogo?: string; // Base64 representation of the brand logo
  currency: string; // e.g., 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'INR'
  createdAt: string; // ISO string representing automatic date and time
  updatedAt?: string;
}

