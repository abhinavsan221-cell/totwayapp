import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  Download,
  Globe,
  Mail,
  MessageCircle,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import { formatINR, formatPhoneDisplay } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Button } from '../../components/ui/Primitives';
import { formatDateDisplay, formatRoomBadge, PAYMENT_METHOD_LABELS } from '../../utils/formatters';
import { downloadInvoicePdf, shareInvoicePdf } from '../../utils/invoicePdf';
import { canRecordPaymentFor } from '../../utils/permissions';

const PAYMENT_TYPE_LABELS: Record<'advance' | 'installment' | 'final', string> = {
  advance: 'Advance',
  installment: 'Installment',
  final: 'Final Payment',
};

export const InvoicePreviewModal: React.FC = () => {
  const {
    currentUser,
    state,
    bookingModalOpen,
    previewInvoiceId,
    closeInvoicePreview,
    openWhatsAppComposer,
    setBookingPaidStatus,
    notify,
  } = useStudio();

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);

  const invoice = useMemo(
    () => state.invoices.find((inv) => inv.id === previewInvoiceId) ?? null,
    [previewInvoiceId, state.invoices]
  );

  const invoicePayments = useMemo(() => {
    if (!invoice) return [];
    return state.payments
      .filter((p) => p.bookingId === invoice.bookingId)
      .slice()
      .sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  }, [invoice, state.payments]);

  useEffect(() => {
    if (!previewInvoiceId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        closeInvoicePreview();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [previewInvoiceId, closeInvoicePreview]);

  if (!previewInvoiceId || !invoice) return null;

  const { snapshot } = invoice;
  const booking = state.bookings.find((b) => b.id === invoice.bookingId);
  const isCancelled = booking?.status === 'cancelled';
  const canTogglePaid = Boolean(!isCancelled && booking && canRecordPaymentFor(currentUser, booking));
  const isPaid = invoice.status === 'paid';
  const roomLabel = formatRoomBadge(snapshot.roomNumber || booking?.roomNumber);
  const accent = snapshot.accentColor || '#A87C51';
  const logoSrc = snapshot.businessLogoUrl || './assets/totway-logo-dark.png';
  const halfRate = Number((snapshot.gstRate / 2).toFixed(2));

  const statusPill = isCancelled
    ? { label: 'Cancelled', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' }
    : invoice.status === 'paid'
      ? { label: 'Paid', color: '#15803D', bg: '#ECFDF3', border: '#BBF7D0' }
      : invoice.status === 'partial'
        ? { label: 'Partial', color: '#B45309', bg: '#FEF6E7', border: '#FDE68A' }
        : { label: 'Unpaid', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const { filename } = await downloadInvoicePdf(invoice, invoicePayments, {
        isCancelled,
        roomNumber: booking?.roomNumber,
      });
      notify('Invoice PDF downloaded', filename, 'success');
    } catch {
      notify('Download failed', 'Could not generate the PDF file. Please try again.', 'danger');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSharePdf = async () => {
    if (sharingPdf) return;
    setSharingPdf(true);
    try {
      const res = await shareInvoicePdf(invoice, invoicePayments, {
        isCancelled,
        roomNumber: booking?.roomNumber,
      });
      if (res.mode === 'shared') {
        notify('Invoice PDF shared', res.filename, 'success');
      } else if (res.mode === 'downloaded_fallback') {
        notify(
          'Invoice PDF downloaded',
          `Attach ${res.filename} directly in WhatsApp or Email.`,
          'info'
        );
      }
    } catch {
      notify('Share failed', 'Could not share the PDF file. Try Download PDF instead.', 'warning');
    } finally {
      setSharingPdf(false);
    }
  };

  const handleSendWhatsApp = () => {
    const { bookingId, customerId } = invoice;
    closeInvoicePreview();
    openWhatsAppComposer({
      bookingId,
      customerId,
      eventKey: 'invoice_delivery',
    });
  };

  const content = (
    <div className="fixed inset-0 z-[92] flex flex-col bg-[#190F0A]/55 backdrop-blur-[3px] totway-backdrop-enter print:static print:bg-white print:block">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body * {
            visibility: hidden !important;
          }
          .invoice-print-sheet,
          .invoice-print-sheet * {
            visibility: visible !important;
          }
          .invoice-print-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #FFFFFF !important;
            color: #190F0A !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Clean Top Bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3 bg-[var(--card)] border-b border-[var(--border)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {bookingModalOpen && (
            <button
              type="button"
              onClick={closeInvoicePreview}
              aria-label="Back to booking"
              className="h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium text-[var(--fg)] bg-[var(--secondary)] hover:bg-[var(--muted)] border border-[var(--border)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <h2 className="font-heading text-lg sm:text-xl text-[var(--fg)] truncate tabular-nums">
            Invoice {invoice.invoiceNumber}
          </h2>
          <span
            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0"
            style={{
              color: statusPill.color,
              backgroundColor: statusPill.bg,
              borderColor: statusPill.border,
            }}
          >
            {statusPill.label}
          </span>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          {canTogglePaid && (
            <div
              role="group"
              aria-label="Invoice payment status"
              className="inline-flex items-center rounded-xl bg-[var(--secondary)] border border-[var(--border)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setBookingPaidStatus(invoice.bookingId, 'paid')}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                  isPaid
                    ? 'bg-[var(--success)] text-white shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                {isPaid && <Check className="w-3.5 h-3.5" />}
                Paid
              </button>
              <button
                type="button"
                onClick={() => setBookingPaidStatus(invoice.bookingId, 'unpaid')}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                  !isPaid
                    ? 'bg-[var(--warning)] text-white shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                Not Paid
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={closeInvoicePreview}
            aria-label="Close invoice"
            className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] hover:text-[var(--fg)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Paper Preview */}
      <div className="flex-1 overflow-y-auto px-3 py-6 sm:px-6 sm:py-8 print:overflow-visible print:p-0">
        <article
          className="invoice-print-sheet mx-auto w-full max-w-[794px] bg-white text-[#190F0A] rounded-2xl border border-[#E6DFD8] shadow-2xl overflow-hidden totway-modal-enter"
          style={{ colorScheme: 'light' }}
        >
          {/* Accent Bar */}
          <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

          <div className="p-6 sm:p-10 space-y-7">
            {/* Studio Brand & Invoice Meta */}
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-[#EFEAE5]">
              <div className="space-y-3 max-w-md">
                <div className="flex items-center gap-3.5">
                  <img
                    src={logoSrc}
                    alt={snapshot.businessName}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.src.endsWith('assets/totway-logo-dark.png')) {
                        img.src = './assets/totway-logo-dark.png';
                      }
                    }}
                    className="h-12 w-auto max-w-[140px] object-contain"
                  />
                  <div>
                    <h1 className="font-heading text-2xl text-[#190F0A] leading-tight">
                      {snapshot.businessName}
                    </h1>
                    {snapshot.businessTagline && (
                      <p className="text-xs italic text-[#6D6059] mt-0.5">
                        {snapshot.businessTagline}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-xs text-[#594D46] space-y-1 leading-relaxed">
                  <p>{snapshot.businessAddress}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-[#8C7F78]" />
                      {snapshot.businessPhone}
                    </span>
                    {snapshot.businessEmail && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-[#8C7F78]" />
                        {snapshot.businessEmail}
                      </span>
                    )}
                    {snapshot.businessWebsite && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3 text-[#8C7F78]" />
                        {snapshot.businessWebsite.replace(/^https?:\/\//, '')}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-row sm:flex-col items-start sm:items-end justify-between gap-3 shrink-0">
                <div className="sm:text-right">
                  <div
                    className="text-[11px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: accent }}
                  >
                    {snapshot.gstEnabled ? 'Tax Invoice' : 'Invoice'}
                  </div>
                  <div className="font-heading text-xl sm:text-2xl text-[#190F0A] tabular-nums mt-0.5">
                    {invoice.invoiceNumber}
                  </div>
                  <div className="text-xs text-[#6D6059] mt-1">
                    Date:{' '}
                    <span className="font-medium text-[#190F0A]">
                      {formatDateDisplay(invoice.issuedAt)}
                    </span>
                  </div>
                  {snapshot.gstEnabled && (
                    <div className="mt-2 text-[11px] text-[#594D46] space-y-0.5 tabular-nums">
                      {snapshot.gstin && (
                        <div>
                          GSTIN:{' '}
                          <span className="font-semibold text-[#190F0A]">{snapshot.gstin}</span>
                        </div>
                      )}
                      {snapshot.sacCode && (
                        <div>
                          SAC:{' '}
                          <span className="font-semibold text-[#190F0A]">{snapshot.sacCode}</span>
                        </div>
                      )}
                      {snapshot.stateName && (
                        <div>
                          State: {snapshot.stateName}
                          {snapshot.stateCode ? ` (${snapshot.stateCode})` : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <span
                  className="inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold tracking-wide"
                  style={{
                    color: statusPill.color,
                    backgroundColor: statusPill.bg,
                    borderColor: statusPill.border,
                  }}
                >
                  {statusPill.label}
                </span>
              </div>
            </header>

            {/* Bill To & Shoot Details */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 rounded-xl bg-[#FAF8F5] border border-[#EFEAE5] p-5">
              <div className="space-y-1.5">
                <div
                  className="text-[10px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: accent }}
                >
                  Bill To
                </div>
                <div className="font-heading text-lg text-[#190F0A] leading-snug">
                  {snapshot.customerName}
                </div>
                <div className="text-xs text-[#594D46] space-y-1">
                  <div>{formatPhoneDisplay(snapshot.customerPhone)}</div>
                  {snapshot.customerEmail && <div>{snapshot.customerEmail}</div>}
                  {snapshot.babyName && (
                    <div className="text-[#190F0A] font-medium pt-0.5">
                      Baby: {snapshot.babyName}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 sm:border-l sm:border-[#EAE4DE] sm:pl-5">
                <div
                  className="text-[10px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: accent }}
                >
                  Photoshoot Details
                </div>
                <div className="text-xs font-semibold text-[#190F0A]">
                  Booking {snapshot.bookingCode}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#594D46]">
                  <Calendar className="w-3.5 h-3.5 text-[#8C7F78] shrink-0" />
                  <span>
                    {formatDateDisplay(snapshot.shootDate)} at {snapshot.shootTime}
                  </span>
                </div>
                {snapshot.showHospitalOnInvoice && snapshot.hospitalName && (
                  <div className="flex items-start gap-1.5 text-xs text-[#594D46] pt-1">
                    <Building2 className="w-3.5 h-3.5 text-[#8C7F78] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-medium text-[#190F0A]">
                        {snapshot.hospitalName}
                        {roomLabel ? ` · ${roomLabel}` : ''}
                      </div>
                      {snapshot.hospitalAddress && (
                        <div className="text-[11px] text-[#6D6059]">
                          {snapshot.hospitalAddress}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Itemized Package & Services */}
            <section className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr
                    className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6D6059] border-b-2"
                    style={{ borderColor: accent }}
                  >
                    <th className="py-2.5 pr-3">Package &amp; Services</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Price</th>
                    {snapshot.discountAmountPaise > 0 && (
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Discount</th>
                    )}
                    <th className="py-2.5 pl-3 text-right whitespace-nowrap">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE5]">
                  <tr>
                    <td className="py-4 pr-3 align-top">
                      <div className="font-heading text-base font-semibold text-[#190F0A]">
                        {snapshot.packageName}
                      </div>
                      {snapshot.packageDescription && (
                        <p className="text-xs text-[#6D6059] mt-1 leading-relaxed max-w-md">
                          {snapshot.packageDescription}
                        </p>
                      )}
                      {snapshot.offerLabel && (
                        <div className="mt-2">
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium border"
                            style={{
                              color: accent,
                              borderColor: `${accent}45`,
                              backgroundColor: `${accent}10`,
                            }}
                          >
                            Offer: {snapshot.offerLabel}
                          </span>
                        </div>
                      )}
                      {snapshot.includedServices.length > 0 && (
                        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                          {snapshot.includedServices.map((service, idx) => (
                            <li
                              key={`${service}-${idx}`}
                              className="flex items-start gap-1.5 text-[11px] text-[#4E433D]"
                            >
                              <span
                                className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: accent }}
                              />
                              <span>{service}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="py-4 px-3 text-right align-top text-sm tabular-nums whitespace-nowrap text-[#594D46]">
                      <span
                        className={
                          snapshot.discountAmountPaise > 0
                            ? 'line-through text-[#8C7F78]'
                            : 'text-[#190F0A] font-medium'
                        }
                      >
                        {formatINR(snapshot.originalPricePaise)}
                      </span>
                    </td>
                    {snapshot.discountAmountPaise > 0 && (
                      <td className="py-4 px-3 text-right align-top text-sm tabular-nums whitespace-nowrap text-[#15803D] font-medium">
                        − {formatINR(snapshot.discountAmountPaise)}
                      </td>
                    )}
                    <td className="py-4 pl-3 text-right align-top text-sm tabular-nums whitespace-nowrap font-semibold text-[#190F0A]">
                      {formatINR(snapshot.taxableAmountPaise)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Payments & Summary Totals */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-1">
              {/* Left: Payments Received & Payment Note */}
              <div className="md:col-span-7 space-y-4">
                {invoicePayments.length > 0 && (
                  <div className="rounded-xl border border-[#EFEAE5] p-4 bg-white">
                    <div
                      className="text-[10px] font-semibold uppercase tracking-[0.16em] mb-2.5"
                      style={{ color: accent }}
                    >
                      Payments Received
                    </div>
                    <div className="space-y-2">
                      {invoicePayments.map((pay) => (
                        <div
                          key={pay.id}
                          className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-[#F5F1EC] last:border-b-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[#190F0A]">
                              {PAYMENT_TYPE_LABELS[pay.paymentType]} ·{' '}
                              <span className="text-[#594D46]">
                                {PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8C7F78]">
                              {formatDateDisplay(pay.paidAt)}
                              {pay.referenceNo ? ` · Ref: ${pay.referenceNo}` : ''}
                            </div>
                          </div>
                          <div className="font-semibold text-[#15803D] tabular-nums shrink-0">
                            {formatINR(pay.amountPaise)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(snapshot.paymentInstructions || snapshot.upiId) && (
                  <div className="rounded-xl border border-[#EFEAE5] bg-[#FAF8F5] p-4 space-y-2 text-xs text-[#594D46]">
                    <div
                      className="text-[10px] font-semibold uppercase tracking-[0.16em]"
                      style={{ color: accent }}
                    >
                      Payment Note
                    </div>
                    {snapshot.paymentInstructions && (
                      <p className="leading-relaxed">{snapshot.paymentInstructions}</p>
                    )}
                    {snapshot.upiId && (
                      <div className="text-[11px]">
                        <span className="font-semibold text-[#190F0A]">UPI:</span>{' '}
                        <span className="font-mono text-[#190F0A]">{snapshot.upiId}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Subtotal, GST (if enabled), Total & Balance Due */}
              <div className="md:col-span-5">
                <div className="rounded-xl border border-[#EFEAE5] overflow-hidden">
                  <div className="p-4 space-y-2.5 text-sm bg-white">
                    <div className="flex items-center justify-between text-xs text-[#594D46]">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-medium text-[#190F0A]">
                        {formatINR(snapshot.taxableAmountPaise)}
                      </span>
                    </div>

                    {snapshot.gstEnabled && (
                      <div className="pt-1.5 border-t border-dashed border-[#EAE4DE] space-y-1.5 text-xs text-[#594D46]">
                        {snapshot.gstType === 'cgst_sgst' ? (
                          <>
                            <div className="flex items-center justify-between">
                              <span>CGST ({halfRate}%)</span>
                              <span className="tabular-nums text-[#190F0A]">
                                {formatINR(snapshot.cgstPaise)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>SGST ({halfRate}%)</span>
                              <span className="tabular-nums text-[#190F0A]">
                                {formatINR(snapshot.sgstPaise)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span>IGST ({snapshot.gstRate}%)</span>
                            <span className="tabular-nums text-[#190F0A]">
                              {formatINR(snapshot.igstPaise)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-3 mt-1 border-t border-[#E6DFD8] flex items-baseline justify-between">
                      <span className="font-semibold text-[#190F0A]">Total Amount</span>
                      <span className="font-heading text-xl font-bold text-[#190F0A] tabular-nums">
                        {formatINR(invoice.finalAmountPaise)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#15803D]">
                      <span>Payments Received</span>
                      <span className="tabular-nums font-semibold">
                        − {formatINR(invoice.amountPaidPaise)}
                      </span>
                    </div>
                  </div>

                  {/* Highlighted Balance Due */}
                  <div
                    className="px-4 py-3.5 flex items-center justify-between border-t"
                    style={{
                      backgroundColor: isCancelled
                        ? '#FEF2F2'
                        : invoice.balanceDuePaise > 0
                          ? `${accent}14`
                          : '#ECFDF3',
                      borderColor: isCancelled
                        ? '#FECACA'
                        : invoice.balanceDuePaise > 0
                          ? `${accent}35`
                          : '#BBF7D0',
                    }}
                  >
                    <div>
                      <div
                        className="text-[10px] font-bold uppercase tracking-[0.14em]"
                        style={{
                          color: isCancelled
                            ? '#DC2626'
                            : invoice.balanceDuePaise > 0
                              ? accent
                              : '#15803D',
                        }}
                      >
                        {isCancelled ? 'Booking Cancelled' : 'Balance Due'}
                      </div>
                      {isCancelled ? (
                        <div className="text-[11px] text-[#DC2626]">No balance payable</div>
                      ) : (
                        invoice.balanceDuePaise === 0 && (
                          <div className="text-[11px] text-[#15803D]">Paid in full</div>
                        )
                      )}
                    </div>
                    <div
                      className="font-heading text-xl font-bold tabular-nums"
                      style={{
                        color: isCancelled
                          ? '#DC2626'
                          : invoice.balanceDuePaise > 0
                            ? '#190F0A'
                            : '#15803D',
                      }}
                    >
                      {formatINR(isCancelled ? 0 : invoice.balanceDuePaise)}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Footer & Terms */}
            {(snapshot.termsAndConditions || snapshot.invoiceFooter) && (
              <footer className="pt-5 border-t border-[#EFEAE5] space-y-3">
                {snapshot.termsAndConditions && (
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7F78] mb-1">
                      Terms &amp; Conditions
                    </div>
                    <p className="text-[11px] text-[#6D6059] whitespace-pre-line leading-relaxed">
                      {snapshot.termsAndConditions}
                    </p>
                  </div>
                )}
                {snapshot.invoiceFooter && (
                  <div className="pt-2 text-center border-t border-[#F5F1EC]">
                    <p className="font-heading italic text-sm" style={{ color: accent }}>
                      “{snapshot.invoiceFooter}”
                    </p>
                  </div>
                )}
              </footer>
            )}
          </div>
        </article>
      </div>

      {/* Clean Footer: Back/Close + Share PDF + Send on WhatsApp + Download PDF */}
      <div className="no-print px-4 sm:px-6 py-3.5 bg-[var(--card)] border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2.5 shrink-0 pb-safe">
        <Button variant="outline" onClick={closeInvoicePreview}>
          {bookingModalOpen ? (
            <>
              <ArrowLeft className="w-4 h-4" />
              Back to Booking
            </>
          ) : (
            'Close'
          )}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" loading={sharingPdf} onClick={handleSharePdf}>
            <Share2 className="w-4 h-4" />
            Share PDF
          </Button>
          <Button variant="whatsapp" onClick={handleSendWhatsApp}>
            <MessageCircle className="w-4 h-4" />
            Send on WhatsApp
          </Button>
          <Button variant="primary" loading={downloadingPdf} onClick={handleDownloadPdf}>
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};
