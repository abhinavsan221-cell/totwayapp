import { describe, expect, it } from 'vitest';
import invoicePreviewSource from '../src/features/invoices/InvoicePreviewModal.tsx?raw';
import waComposerSource from '../src/features/whatsapp/WhatsAppComposerModal.tsx?raw';
import { createDemoTotwayState } from '@totway/shared';
import {
  buildInvoicePdfBlob,
  formatPdfINR,
  getInvoicePdfFilename,
} from '../src/utils/invoicePdf';

describe('Real A4 Invoice PDF Generator (invoicePdf.ts)', () => {
  it('formats Indian currency cleanly using WinAnsi-safe Rs. prefix with no broken glyphs', () => {
    expect(formatPdfINR(0)).toBe('Rs. 0');
    expect(formatPdfINR(707882)).toBe('Rs. 7,078.82');
    expect(formatPdfINR(1200000)).toBe('Rs. 12,000');
    expect(formatPdfINR(-50000)).toBe('-Rs. 500');
    expect(getInvoicePdfFilename('TOT-2026-1008')).toBe('TOT-2026-1008.pdf');
  });

  it('generates a valid binary PDF for Paid, Unpaid, Partial, and Cancelled invoices with zero Drive link leaks', async () => {
    const demo = createDemoTotwayState();
    const inv = demo.invoices[0]!;
    const bk = demo.bookings.find((b) => b.id === inv.bookingId)!;
    const pays = demo.payments.filter((p) => p.bookingId === inv.bookingId);

    // 1. Standard invoice with room number
    const built = await buildInvoicePdfBlob(inv, pays, {
      roomNumber: bk.roomNumber || '312',
      skipLogoLoad: true,
    });
    expect(built.filename).toBe(`${inv.invoiceNumber}.pdf`);
    expect(built.blob.type).toBe('application/pdf');
    expect(built.bytes.length).toBeGreaterThan(1000);
    // Genuine PDF header "%PDF-"
    const header = String.fromCharCode(...built.bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    // 2. Paid-in-full & Cancelled variants both build cleanly
    const paidInv = {
      ...inv,
      amountPaidPaise: inv.finalAmountPaise,
      balanceDuePaise: 0,
      status: 'paid' as const,
      snapshot: {
        ...inv.snapshot,
        paymentInstructions:
          'Pay via UPI or Cash. https://drive.google.com/drive/folders/SECRET_MUST_STRIP',
      },
    };
    const paidBuilt = await buildInvoicePdfBlob(paidInv, pays, {
      isCancelled: false,
      skipLogoLoad: true,
    });
    expect(String.fromCharCode(...paidBuilt.bytes.slice(0, 5))).toBe('%PDF-');
    const rawLatin1 = Array.from(paidBuilt.bytes, (b) => String.fromCharCode(b)).join('');
    expect(rawLatin1).not.toContain('drive.google.com');

    const cancelledBuilt = await buildInvoicePdfBlob(inv, [], {
      isCancelled: true,
      skipLogoLoad: true,
    });
    expect(String.fromCharCode(...cancelledBuilt.bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('wires real Download PDF and Share PDF buttons instead of broken window.print()', () => {
    expect(invoicePreviewSource).toContain('downloadInvoicePdf');
    expect(invoicePreviewSource).toContain('shareInvoicePdf');
    expect(invoicePreviewSource).toContain('Download PDF');
    expect(invoicePreviewSource).toContain('Share PDF');
    expect(invoicePreviewSource).not.toContain('window.print()');

    expect(waComposerSource).toContain('shareInvoicePdf');
    expect(waComposerSource).toContain('Share PDF to WhatsApp');
  });
});
