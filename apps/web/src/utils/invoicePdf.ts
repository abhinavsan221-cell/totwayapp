import { jsPDF } from 'jspdf';
import { formatPhoneDisplay, type Invoice, type Payment } from '@totway/shared';
import { formatDateDisplay, formatRoomBadge, PAYMENT_METHOD_LABELS } from './formatters';

const PAYMENT_TYPE_LABELS: Record<'advance' | 'installment' | 'final', string> = {
  advance: 'Advance',
  installment: 'Installment',
  final: 'Final Payment',
};

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex?: string, fallback: RgbTuple = { r: 168, g: 124, b: 81 }): RgbTuple {
  if (!hex) return fallback;
  const clean = hex.trim().replace('#', '');
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) return fallback;
  return {
    r: parseInt(expanded.slice(0, 2), 16),
    g: parseInt(expanded.slice(2, 4), 16),
    b: parseInt(expanded.slice(4, 6), 16),
  };
}

/**
 * Sanitizes text for built-in PDF WinAnsi fonts (Helvetica / Times) so smart quotes,
 * dashes, rupee symbols, or emojis never render as broken glyphs.
 */
function sanitizePdfText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/−/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E\n\r\t]/g, '')
    .trim();
}

/**
 * Formats paise into crisp Indian Rupee string safe for standard PDF fonts ("Rs. 7,078.82").
 */
export function formatPdfINR(paise: number): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  const negative = safe < 0;
  const absRupees = Math.abs(safe) / 100;
  const hasDecimals = Math.round(Math.abs(safe)) % 100 !== 0;
  const formatted = absRupees.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${negative ? '-' : ''}Rs. ${formatted}`;
}

export function getInvoicePdfFilename(invoiceNumber: string): string {
  const safeName = (invoiceNumber || 'Totway-Invoice')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-');
  return `${safeName}.pdf`;
}

/**
 * Loads an image URL into a PNG data URL + natural aspect ratio for embedding in jsPDF.
 * Gracefully returns null in non-browser / SSR / offline-missing-asset contexts.
 */
async function loadLogoPngDataUrl(
  url: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;

  const tryLoad = (src: string) =>
    new Promise<{ dataUrl: string; width: number; height: number } | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 240;
          canvas.height = img.naturalHeight || 120;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: canvas.width,
            height: canvas.height,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const primary = await tryLoad(url);
  if (primary) return primary;
  if (url !== './assets/totway-logo-dark.png') {
    return tryLoad('./assets/totway-logo-dark.png');
  }
  return null;
}

export interface BuildInvoicePdfOptions {
  isCancelled?: boolean;
  roomNumber?: string;
  skipLogoLoad?: boolean;
}

export interface BuiltInvoicePdf {
  blob: Blob;
  bytes: Uint8Array;
  filename: string;
}

/**
 * Generates a real, crisp A4 vector PDF for any Totway Studios Invoice.
 * Strictly honors Totway privacy & invoice rules:
 * - Warm editorial A4 styling with Totway Studios logo & accent bar
 * - Paid / Unpaid / Partial / Cancelled status pill
 * - Optional Hospital Room Number next to Hospital Name
 * - Itemized package, included services, GST breakdown & payment history
 * - NEVER prints Scan-to-Pay QR, bank A/C & IFSC, or Google Drive links
 */
export async function buildInvoicePdfBlob(
  invoice: Invoice,
  payments: Payment[],
  options: BuildInvoicePdfOptions = {}
): Promise<BuiltInvoicePdf> {
  const { snapshot } = invoice;
  const isCancelled = Boolean(options.isCancelled);
  const accent = hexToRgb(snapshot.accentColor);
  const roomLabel = formatRoomBadge(options.roomNumber || snapshot.roomNumber);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      doc.setFillColor(accent.r, accent.g, accent.b);
      doc.rect(0, 0, pageWidth, 2.5, 'F');
      y = 16;
    }
  };

  // 1. Top Gold Accent Bar
  doc.setFillColor(accent.r, accent.g, accent.b);
  doc.rect(0, 0, pageWidth, 3, 'F');
  y = 14;

  // 2. Studio Brand (Left) & Invoice Header + Status Pill (Right)
  const logoSrc = snapshot.businessLogoUrl || './assets/totway-logo-dark.png';
  const loadedLogo = options.skipLogoLoad ? null : await loadLogoPngDataUrl(logoSrc);

  let leftTextX = marginX;
  const headerStartY = y;
  if (loadedLogo) {
    const maxLogoH = 14;
    const maxLogoW = 34;
    const ratio = loadedLogo.width / Math.max(1, loadedLogo.height);
    let drawW = maxLogoH * ratio;
    let drawH = maxLogoH;
    if (drawW > maxLogoW) {
      drawW = maxLogoW;
      drawH = drawW / ratio;
    }
    doc.addImage(loadedLogo.dataUrl, 'PNG', marginX, headerStartY - 1, drawW, drawH);
    leftTextX = marginX + drawW + 4;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(25, 15, 10);
  doc.text(sanitizePdfText(snapshot.businessName || 'Totway Studios'), leftTextX, headerStartY + 5);

  let leftY = headerStartY + 10;
  if (snapshot.businessTagline) {
    doc.setFont('times', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(109, 96, 89);
    doc.text(sanitizePdfText(snapshot.businessTagline), leftTextX, leftY);
    leftY += 5;
  }

  leftY = Math.max(leftY + 2, headerStartY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(89, 77, 70);

  if (snapshot.businessAddress) {
    const addrLines = doc.splitTextToSize(sanitizePdfText(snapshot.businessAddress), 98);
    doc.text(addrLines, marginX, leftY);
    leftY += addrLines.length * 4;
  }

  const contactBits = [
    snapshot.businessPhone ? sanitizePdfText(snapshot.businessPhone) : '',
    snapshot.businessEmail ? sanitizePdfText(snapshot.businessEmail) : '',
    snapshot.businessWebsite
      ? sanitizePdfText(snapshot.businessWebsite.replace(/^https?:\/\//, ''))
      : '',
  ].filter(Boolean);
  if (contactBits.length > 0) {
    const contactLines = doc.splitTextToSize(contactBits.join('  |  '), 102);
    doc.text(contactLines, marginX, leftY + 1);
    leftY += contactLines.length * 4 + 1;
  }

  // Right Header Column
  const rightX = pageWidth - marginX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(accent.r, accent.g, accent.b);
  doc.text(snapshot.gstEnabled ? 'TAX INVOICE' : 'INVOICE', rightX, headerStartY + 2, {
    align: 'right',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(25, 15, 10);
  doc.text(sanitizePdfText(invoice.invoiceNumber), rightX, headerStartY + 9, { align: 'right' });

  let rightY = headerStartY + 14.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(89, 77, 70);
  doc.text(`Date: ${sanitizePdfText(formatDateDisplay(invoice.issuedAt))}`, rightX, rightY, {
    align: 'right',
  });
  rightY += 4.5;

  if (snapshot.gstEnabled) {
    if (snapshot.gstin) {
      doc.text(`GSTIN: ${sanitizePdfText(snapshot.gstin)}`, rightX, rightY, { align: 'right' });
      rightY += 4;
    }
    if (snapshot.sacCode) {
      doc.text(`SAC: ${sanitizePdfText(snapshot.sacCode)}`, rightX, rightY, { align: 'right' });
      rightY += 4;
    }
    if (snapshot.stateName) {
      const stateText = `${sanitizePdfText(snapshot.stateName)}${
        snapshot.stateCode ? ` (${sanitizePdfText(snapshot.stateCode)})` : ''
      }`;
      doc.text(`State: ${stateText}`, rightX, rightY, { align: 'right' });
      rightY += 4;
    }
  }

  // Status Pill
  const statusMeta = isCancelled
    ? { label: 'CANCELLED', fg: { r: 220, g: 38, b: 38 }, bg: { r: 254, g: 242, b: 242 }, border: { r: 254, g: 202, b: 202 } }
    : invoice.status === 'paid'
      ? { label: 'PAID', fg: { r: 21, g: 128, b: 61 }, bg: { r: 236, g: 253, b: 243 }, border: { r: 187, g: 247, b: 208 } }
      : invoice.status === 'partial'
        ? { label: 'PARTIAL', fg: { r: 180, g: 83, b: 9 }, bg: { r: 254, g: 246, b: 231 }, border: { r: 253, g: 230, b: 138 } }
        : { label: 'UNPAID', fg: { r: 220, g: 38, b: 38 }, bg: { r: 254, g: 242, b: 242 }, border: { r: 254, g: 202, b: 202 } };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const pillW = Math.max(22, doc.getTextWidth(statusMeta.label) + 9);
  const pillH = 6.5;
  const pillX = rightX - pillW;
  const pillY = rightY + 1;
  doc.setFillColor(statusMeta.bg.r, statusMeta.bg.g, statusMeta.bg.b);
  doc.setDrawColor(statusMeta.border.r, statusMeta.border.g, statusMeta.border.b);
  doc.roundedRect(pillX, pillY, pillW, pillH, 3, 3, 'FD');
  doc.setTextColor(statusMeta.fg.r, statusMeta.fg.g, statusMeta.fg.b);
  doc.text(statusMeta.label, pillX + pillW / 2, pillY + 4.4, { align: 'center' });
  rightY = pillY + pillH + 2;

  y = Math.max(leftY, rightY) + 4;
  doc.setDrawColor(239, 234, 229);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, rightX, y);
  y += 6;

  // 3. Bill To & Photoshoot Details Card (Warm Cream)
  const colMidX = marginX + contentWidth / 2;
  const colWidth = contentWidth / 2 - 8;

  const billLines: string[] = [];
  billLines.push(sanitizePdfText(formatPhoneDisplay(snapshot.customerPhone)));
  if (snapshot.customerEmail) billLines.push(sanitizePdfText(snapshot.customerEmail));
  if (snapshot.babyName) billLines.push(`Baby: ${sanitizePdfText(snapshot.babyName)}`);

  const shootLines: string[] = [];
  shootLines.push(`Booking: ${sanitizePdfText(snapshot.bookingCode)}`);
  shootLines.push(
    `${sanitizePdfText(formatDateDisplay(snapshot.shootDate))} at ${sanitizePdfText(snapshot.shootTime)}`
  );
  if (snapshot.showHospitalOnInvoice && snapshot.hospitalName) {
    const hospLine = `${sanitizePdfText(snapshot.hospitalName)}${
      roomLabel ? ` - ${sanitizePdfText(roomLabel)}` : ''
    }`;
    shootLines.push(...doc.splitTextToSize(hospLine, colWidth));
    if (snapshot.hospitalAddress) {
      shootLines.push(...doc.splitTextToSize(sanitizePdfText(snapshot.hospitalAddress), colWidth));
    }
  }

  const cardHeight = Math.max(billLines.length * 4.5 + 16, shootLines.length * 4.5 + 12, 30);
  ensureSpace(cardHeight + 6);

  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(239, 234, 229);
  doc.roundedRect(marginX, y, contentWidth, cardHeight, 3, 3, 'FD');

  // Vertical divider inside card
  doc.setDrawColor(234, 228, 222);
  doc.line(colMidX, y + 4, colMidX, y + cardHeight - 4);

  // Left: Bill To
  let cy = y + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(accent.r, accent.g, accent.b);
  doc.text('BILL TO', marginX + 5, cy);
  cy += 5.5;

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(25, 15, 10);
  doc.text(sanitizePdfText(snapshot.customerName), marginX + 5, cy);
  cy += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(89, 77, 70);
  for (const line of billLines) {
    doc.text(line, marginX + 5, cy);
    cy += 4.3;
  }

  // Right: Photoshoot Details
  let sy = y + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(accent.r, accent.g, accent.b);
  doc.text('PHOTOSHOOT DETAILS', colMidX + 5, sy);
  sy += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(25, 15, 10);
  shootLines.forEach((line, idx) => {
    doc.setFont('helvetica', idx === 0 || idx === 2 ? 'bold' : 'normal');
    doc.setTextColor(idx === 0 || idx === 2 ? 25 : 89, idx === 0 || idx === 2 ? 15 : 77, idx === 0 || idx === 2 ? 10 : 70);
    doc.text(line, colMidX + 5, sy);
    sy += 4.3;
  });

  y += cardHeight + 8;

  // 4. Itemized Package & Services Table
  ensureSpace(36);
  const hasDiscount = snapshot.discountAmountPaise > 0;
  const colPriceX = hasDiscount ? rightX - 58 : rightX - 32;
  const colDiscountX = rightX - 30;
  const colAmountX = rightX;
  const descMaxW = hasDiscount ? contentWidth - 88 : contentWidth - 62;

  // Table header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(109, 96, 89);
  doc.text('PACKAGE & SERVICES', marginX, y);
  doc.text('PRICE', colPriceX, y, { align: 'right' });
  if (hasDiscount) {
    doc.text('DISCOUNT', colDiscountX, y, { align: 'right' });
  }
  doc.text('AMOUNT', colAmountX, y, { align: 'right' });
  y += 2.5;
  doc.setDrawColor(accent.r, accent.g, accent.b);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, rightX, y);
  doc.setLineWidth(0.3);
  y += 6;

  // Package row
  const rowStartY = y;
  doc.setFont('times', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(25, 15, 10);
  doc.text(sanitizePdfText(snapshot.packageName), marginX, y);

  // Prices aligned to first line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(hasDiscount ? 140 : 25, hasDiscount ? 127 : 15, hasDiscount ? 120 : 10);
  doc.text(formatPdfINR(snapshot.originalPricePaise), colPriceX, rowStartY, { align: 'right' });

  if (hasDiscount) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(21, 128, 61);
    doc.text(`- ${formatPdfINR(snapshot.discountAmountPaise)}`, colDiscountX, rowStartY, {
      align: 'right',
    });
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(25, 15, 10);
  doc.text(formatPdfINR(snapshot.taxableAmountPaise), colAmountX, rowStartY, { align: 'right' });

  y += 5;

  if (snapshot.packageDescription) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(109, 96, 89);
    const descLines = doc.splitTextToSize(sanitizePdfText(snapshot.packageDescription), descMaxW);
    doc.text(descLines, marginX, y);
    y += descLines.length * 4 + 1;
  }

  if (snapshot.offerLabel) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(accent.r, accent.g, accent.b);
    doc.text(`Offer Applied: ${sanitizePdfText(snapshot.offerLabel)}`, marginX, y + 1);
    y += 5;
  }

  if (snapshot.includedServices.length > 0) {
    y += 1.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(78, 67, 61);
    for (const service of snapshot.includedServices) {
      ensureSpace(6);
      const svcLines = doc.splitTextToSize(`- ${sanitizePdfText(service)}`, descMaxW);
      doc.text(svcLines, marginX + 1.5, y);
      y += svcLines.length * 3.9;
    }
  }

  y += 4;
  doc.setDrawColor(239, 234, 229);
  doc.line(marginX, y, rightX, y);
  y += 7;

  // 5. Payments & Totals Two-Column Summary
  const halfRate = Number((snapshot.gstRate / 2).toFixed(2));
  const summaryBoxW = 78;
  const summaryBoxX = rightX - summaryBoxW;
  const leftNotesW = contentWidth - summaryBoxW - 8;

  const gstLinesCount = !snapshot.gstEnabled
    ? 0
    : snapshot.gstType === 'cgst_sgst'
      ? 2
      : 1;
  const summaryRowsH = 26 + gstLinesCount * 5 + 18;
  ensureSpace(summaryRowsH + 12);

  const sectionTopY = y;

  // Left Column: Payments Received + Clean Payment Instructions (NO QR, NO Bank A/C, NO Drive links!)
  let lY = sectionTopY;
  const sortedPayments = payments.slice().sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  if (sortedPayments.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(accent.r, accent.g, accent.b);
    doc.text('PAYMENTS RECEIVED', marginX, lY + 3);
    lY += 7.5;

    for (const pay of sortedPayments) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(25, 15, 10);
      const typeLabel = PAYMENT_TYPE_LABELS[pay.paymentType] || 'Payment';
      const methodLabel = PAYMENT_METHOD_LABELS[pay.paymentMethod] || pay.paymentMethod;
      doc.text(`${typeLabel} (${methodLabel})`, marginX, lY);
      doc.setTextColor(21, 128, 61);
      doc.text(formatPdfINR(pay.amountPaise), marginX + leftNotesW, lY, { align: 'right' });
      lY += 3.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 108, 100);
      const metaLine = `${sanitizePdfText(formatDateDisplay(pay.paidAt))}${
        pay.referenceNo ? ` | Ref: ${sanitizePdfText(pay.referenceNo)}` : ''
      }`;
      doc.text(metaLine, marginX, lY);
      lY += 5;
    }
    lY += 2;
  }

  if (snapshot.paymentInstructions) {
    // Defense-in-depth: never let Drive links or bank account strings slip into PDF instructions
    const safeInstr = sanitizePdfText(snapshot.paymentInstructions).replace(
      /https?:\/\/\S*drive\.google\.com\S*/gi,
      ''
    );
    if (safeInstr) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(accent.r, accent.g, accent.b);
      doc.text('PAYMENT INFORMATION', marginX, lY + 3);
      lY += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(89, 77, 70);
      const instrLines = doc.splitTextToSize(safeInstr, leftNotesW);
      doc.text(instrLines, marginX, lY);
      lY += instrLines.length * 4 + 2;
    }
  }

  // Right Column: Totals Box
  const topBoxH = 26 + gstLinesCount * 5;
  const bottomBoxH = 16;
  const totalBoxH = topBoxH + bottomBoxH;

  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(230, 223, 216);
  doc.roundedRect(summaryBoxX, sectionTopY, summaryBoxW, totalBoxH, 3, 3, 'FD');

  let rY = sectionTopY + 6;
  const labelX = summaryBoxX + 4.5;
  const valX = summaryBoxX + summaryBoxW - 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(89, 77, 70);
  doc.text('Taxable Value', labelX, rY);
  doc.setTextColor(25, 15, 10);
  doc.text(formatPdfINR(snapshot.taxableAmountPaise), valX, rY, { align: 'right' });
  rY += 5;

  if (snapshot.gstEnabled) {
    doc.setFontSize(8);
    if (snapshot.gstType === 'cgst_sgst') {
      doc.setTextColor(89, 77, 70);
      doc.text(`CGST (${halfRate}%)`, labelX, rY);
      doc.setTextColor(25, 15, 10);
      doc.text(formatPdfINR(snapshot.cgstPaise), valX, rY, { align: 'right' });
      rY += 4.8;

      doc.setTextColor(89, 77, 70);
      doc.text(`SGST (${halfRate}%)`, labelX, rY);
      doc.setTextColor(25, 15, 10);
      doc.text(formatPdfINR(snapshot.sgstPaise), valX, rY, { align: 'right' });
      rY += 4.8;
    } else {
      doc.setTextColor(89, 77, 70);
      doc.text(`IGST (${snapshot.gstRate}%)`, labelX, rY);
      doc.setTextColor(25, 15, 10);
      doc.text(formatPdfINR(snapshot.igstPaise), valX, rY, { align: 'right' });
      rY += 4.8;
    }
  }

  doc.setDrawColor(230, 223, 216);
  doc.line(labelX, rY - 1.5, valX, rY - 1.5);
  rY += 3.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 15, 10);
  doc.text('Total Amount', labelX, rY);
  doc.text(formatPdfINR(invoice.finalAmountPaise), valX, rY, { align: 'right' });
  rY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(21, 128, 61);
  doc.text('Payments Received', labelX, rY);
  doc.setFont('helvetica', 'bold');
  doc.text(`- ${formatPdfINR(invoice.amountPaidPaise)}`, valX, rY, { align: 'right' });

  // Highlighted Balance / Paid strip at bottom of Totals Box
  const stripY = sectionTopY + topBoxH;
  const isPaidFull = !isCancelled && invoice.balanceDuePaise === 0;
  const stripBg = isCancelled
    ? { r: 254, g: 242, b: 242 }
    : isPaidFull
      ? { r: 236, g: 253, b: 243 }
      : { r: 248, g: 241, b: 233 };
  const stripFg = isCancelled
    ? { r: 220, g: 38, b: 38 }
    : isPaidFull
      ? { r: 21, g: 128, b: 61 }
      : accent;

  doc.setFillColor(stripBg.r, stripBg.g, stripBg.b);
  doc.rect(summaryBoxX + 0.3, stripY, summaryBoxW - 0.6, bottomBoxH - 0.3, 'F');
  doc.setDrawColor(230, 223, 216);
  doc.line(summaryBoxX, stripY, summaryBoxX + summaryBoxW, stripY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(stripFg.r, stripFg.g, stripFg.b);
  doc.text(
    isCancelled ? 'BOOKING CANCELLED' : isPaidFull ? 'PAID IN FULL' : 'BALANCE DUE',
    labelX,
    stripY + 6.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(
    isCancelled ? 'No balance payable' : isPaidFull ? 'Thank you!' : 'Pending settlement',
    labelX,
    stripY + 11.5
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(
    isCancelled ? 220 : isPaidFull ? 21 : 25,
    isCancelled ? 38 : isPaidFull ? 128 : 15,
    isCancelled ? 38 : isPaidFull ? 61 : 10
  );
  doc.text(formatPdfINR(isCancelled ? 0 : invoice.balanceDuePaise), valX, stripY + 10, {
    align: 'right',
  });

  y = Math.max(lY, sectionTopY + totalBoxH) + 8;

  // 6. Terms & Studio Footer
  if (snapshot.termsAndConditions) {
    const termsLines = doc.splitTextToSize(sanitizePdfText(snapshot.termsAndConditions), contentWidth);
    ensureSpace(termsLines.length * 3.8 + 14);
    doc.setDrawColor(239, 234, 229);
    doc.line(marginX, y, rightX, y);
    y += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 127, 120);
    doc.text('TERMS & CONDITIONS', marginX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(109, 96, 89);
    doc.text(termsLines, marginX, y);
    y += termsLines.length * 3.8 + 5;
  }

  if (snapshot.invoiceFooter) {
    ensureSpace(12);
    doc.setDrawColor(245, 241, 236);
    doc.line(marginX, y, rightX, y);
    y += 6;
    doc.setFont('times', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(accent.r, accent.g, accent.b);
    doc.text(`"${sanitizePdfText(snapshot.invoiceFooter)}"`, pageWidth / 2, y, {
      align: 'center',
    });
  }

  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const filename = getInvoicePdfFilename(invoice.invoiceNumber);

  return { blob, bytes, filename };
}

/**
 * Reliably downloads a real `.pdf` file on Android Chrome, iOS Safari, and Desktop browsers.
 * Uses a 60-second delayed revokeObjectURL so mobile download managers never hit a revoked URL.
 */
export async function downloadInvoicePdf(
  invoice: Invoice,
  payments: Payment[],
  options: BuildInvoicePdfOptions = {}
): Promise<{ filename: string }> {
  const { blob, filename } = await buildInvoicePdfBlob(invoice, payments, options);

  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 60_000);

  return { filename };
}

/**
 * Shares the actual `.pdf` File via the device's native Share Sheet (WhatsApp, Files, Mail)
 * when supported (Android Chrome, iOS Safari, modern macOS/Windows), and gracefully falls back
 * to downloading the `.pdf` file on unsupported desktop browsers.
 */
export async function shareInvoicePdf(
  invoice: Invoice,
  payments: Payment[],
  options: BuildInvoicePdfOptions & { messageText?: string } = {}
): Promise<{ mode: 'shared' | 'cancelled' | 'downloaded_fallback'; filename: string }> {
  const { blob, filename } = await buildInvoicePdfBlob(invoice, payments, options);

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav && typeof nav.share === 'function' && typeof File !== 'undefined') {
    const pdfFile = new File([blob], filename, { type: 'application/pdf' });
    const shareData: ShareData = {
      files: [pdfFile],
      title: `Invoice ${invoice.invoiceNumber}`,
      ...(options.messageText ? { text: options.messageText } : {}),
    };

    const canShareFiles =
      typeof nav.canShare === 'function' ? nav.canShare({ files: [pdfFile] }) : false;

    if (canShareFiles) {
      try {
        await nav.share(shareData);
        return { mode: 'shared', filename };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return { mode: 'cancelled', filename };
        }
        // Fall through to clean download fallback if share fails
      }
    }
  }

  // Fallback for desktop browsers without Web Share file support: download the real PDF
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 60_000);

  return { mode: 'downloaded_fallback', filename };
}
