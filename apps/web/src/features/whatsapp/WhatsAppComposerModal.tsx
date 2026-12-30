import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileText,
  RotateCcw,
  Send,
  Share2,
} from 'lucide-react';
import {
  assertNoDriveLinkLeak,
  buildWaMeUrl,
  formatPhoneDisplay,
  type WhatsAppEventKey,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import {
  Badge,
  Button,
  Field,
  Modal,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import { getInitials } from '../../utils/formatters';
import { shareInvoicePdf } from '../../utils/invoicePdf';
import { canSendWhatsAppFor } from '../../utils/permissions';

const MESSAGE_TYPE_LABELS: Record<WhatsAppEventKey, string> = {
  booking_confirmation: 'Booking Confirmation',
  invoice_delivery: 'Invoice Delivery',
  payment_confirmation: 'Payment Confirmation',
  shoot_reminder: 'Photoshoot Reminder',
  gallery_ready: 'Photos Ready',
  payment_reminder: 'Payment Reminder',
};

export const WhatsAppComposerModal: React.FC = () => {
  const {
    currentUser,
    isStaff,
    state,
    bridgeStatus,
    waComposerContext,
    closeWhatsAppComposer,
    buildRenderedWhatsAppMessage,
    sendWhatsAppManual,
    openInvoicePreview,
    notify,
  } = useStudio();

  const [selectedEventKey, setSelectedEventKey] =
    useState<WhatsAppEventKey>('booking_confirmation');
  const [messageBody, setMessageBody] = useState('');
  const [attachInvoicePdf, setAttachInvoicePdf] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sharingPdf, setSharingPdf] = useState(false);

  const customer = useMemo(
    () =>
      waComposerContext
        ? state.customers.find((c) => c.id === waComposerContext.customerId) ?? null
        : null,
    [state.customers, waComposerContext]
  );

  const booking = useMemo(() => {
    if (!waComposerContext) return null;
    if (waComposerContext.bookingId) {
      return state.bookings.find((b) => b.id === waComposerContext.bookingId) ?? null;
    }
    return state.bookings.find((b) => b.customerId === waComposerContext.customerId) ?? null;
  }, [state.bookings, waComposerContext]);

  const invoice = useMemo(() => {
    if (!booking) return null;
    return state.invoices.find((i) => i.bookingId === booking.id) ?? null;
  }, [booking, state.invoices]);

  const invoicePayments = useMemo(() => {
    if (!invoice) return [];
    return state.payments.filter((p) => p.bookingId === invoice.bookingId);
  }, [invoice, state.payments]);

  useEffect(() => {
    if (!waComposerContext) return;
    setSelectedEventKey(waComposerContext.eventKey);
    const rendered = buildRenderedWhatsAppMessage({
      customerId: waComposerContext.customerId,
      bookingId: waComposerContext.bookingId,
      eventKey: waComposerContext.eventKey,
    });
    setMessageBody(rendered.message);
    setAttachInvoicePdf(rendered.attachInvoicePdf);
    setSendError(null);
  }, [waComposerContext, buildRenderedWhatsAppMessage]);

  const handleEventChange = (nextEvent: WhatsAppEventKey) => {
    if (!waComposerContext) return;
    setSelectedEventKey(nextEvent);
    const rendered = buildRenderedWhatsAppMessage({
      customerId: waComposerContext.customerId,
      bookingId: waComposerContext.bookingId,
      eventKey: nextEvent,
    });
    setMessageBody(rendered.message);
    setAttachInvoicePdf(rendered.attachInvoicePdf);
    setSendError(null);
  };

  const handleResetMessage = () => {
    if (!waComposerContext) return;
    const rendered = buildRenderedWhatsAppMessage({
      customerId: waComposerContext.customerId,
      bookingId: waComposerContext.bookingId,
      eventKey: selectedEventKey,
    });
    setMessageBody(rendered.message);
    setAttachInvoicePdf(rendered.attachInvoicePdf);
    setSendError(null);
  };

  // Quietly verify no Google Drive link is pasted into the outgoing message
  const driveLinkCheck = useMemo(() => {
    return assertNoDriveLinkLeak(messageBody, [
      customer?.driveFolderUrl,
      booking?.driveFolderUrl,
      state.settings.storage.driveRootFolderUrl,
    ]);
  }, [
    messageBody,
    customer?.driveFolderUrl,
    booking?.driveFolderUrl,
    state.settings.storage.driveRootFolderUrl,
  ]);

  if (!waComposerContext || !customer) return null;

  const canSendForBooking = canSendWhatsAppFor(currentUser, booking);
  const isDisconnected =
    state.settings.whatsapp.providerMode === 'baileys_bridge' &&
    bridgeStatus.state !== 'connected';
  const canSend = canSendForBooking && driveLinkCheck.safe && messageBody.trim().length > 0;
  const invoiceFileName = invoice ? `${invoice.invoiceNumber}.pdf` : null;

  const handleSend = () => {
    setSendError(null);
    if (!canSend) return;
    const res = sendWhatsAppManual({
      customerId: customer.id,
      bookingId: booking?.id,
      eventKey: selectedEventKey,
      messageBody: messageBody.trim(),
      attachInvoicePdf: Boolean(attachInvoicePdf && invoice),
    });
    if (res.ok) {
      closeWhatsAppComposer();
    } else {
      setSendError(
        res.error ||
          'WhatsApp is not connected right now. Scan the QR code on the WhatsApp page, or use Open in WhatsApp App below.'
      );
    }
  };

  const handleOpenInWhatsAppApp = () => {
    if (!canSend) return;
    const url = buildWaMeUrl(customer.whatsappNumber, messageBody.trim());
    window.open(url, '_blank', 'noopener,noreferrer');
    notify('Opened in WhatsApp', `Message ready for ${customer.name}.`, 'info');
  };

  const handleSharePdfToWhatsApp = async () => {
    if (!canSend || !invoice || sharingPdf) return;
    setSharingPdf(true);
    try {
      const res = await shareInvoicePdf(invoice, invoicePayments, {
        isCancelled: booking?.status === 'cancelled',
        roomNumber: booking?.roomNumber,
        messageText: messageBody.trim(),
      });
      if (res.mode === 'shared') {
        notify('PDF shared to WhatsApp', `${res.filename} sent via share menu.`, 'success');
      } else if (res.mode === 'downloaded_fallback') {
        const url = buildWaMeUrl(customer.whatsappNumber, messageBody.trim());
        window.open(url, '_blank', 'noopener,noreferrer');
        notify(
          'PDF downloaded & WhatsApp opened',
          `Attach ${res.filename} from Downloads to send with your message.`,
          'info'
        );
      }
    } catch {
      notify('Could not share PDF', 'Please try Download PDF from the invoice preview.', 'warning');
    } finally {
      setSharingPdf(false);
    }
  };

  return (
    <Modal
      open={Boolean(waComposerContext)}
      onClose={closeWhatsAppComposer}
      title="Send WhatsApp Message"
      subtitle="Review and edit the message before sending."
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
          <Button variant="ghost" onClick={closeWhatsAppComposer}>
            Cancel
          </Button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {invoice && attachInvoicePdf && (
              <Button
                variant="secondary"
                disabled={!canSend}
                loading={sharingPdf}
                onClick={handleSharePdfToWhatsApp}
              >
                <Share2 className="w-4 h-4" />
                Share PDF to WhatsApp
              </Button>
            )}
            <Button
              variant="outline"
              disabled={!canSend}
              onClick={handleOpenInWhatsAppApp}
            >
              <ExternalLink className="w-4 h-4" />
              Open in WhatsApp App
            </Button>
            <Button variant="whatsapp" disabled={!canSend} onClick={handleSend}>
              <Send className="w-4 h-4" />
              Send on WhatsApp
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Recipient Summary */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)]">
          <div className="h-11 w-11 rounded-full bg-[var(--card)] border border-[var(--border)] text-[var(--primary)] font-heading font-semibold text-sm flex items-center justify-center shrink-0">
            {getInitials(customer.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[var(--fg)] truncate">
                {customer.name}
              </span>
              {booking && <Badge tone="primary">{booking.bookingCode}</Badge>}
            </div>
            <div className="text-xs text-[var(--fg-muted)] mt-0.5 tabular-nums">
              {formatPhoneDisplay(customer.whatsappNumber)}
            </div>
          </div>
        </div>

        {/* Message Type Dropdown */}
        <Field label="Message Type">
          <Select
            value={selectedEventKey}
            onChange={(e) => handleEventChange(e.target.value as WhatsAppEventKey)}
          >
            {state.templates.map((tpl) => (
              <option key={tpl.eventKey} value={tpl.eventKey}>
                {MESSAGE_TYPE_LABELS[tpl.eventKey] ?? tpl.title}
              </option>
            ))}
          </Select>
        </Field>

        {/* Editable Message Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium tracking-wide text-[var(--fg-muted)]">
              Message
            </label>
            <button
              type="button"
              onClick={handleResetMessage}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
          <Textarea
            rows={8}
            value={messageBody}
            onChange={(e) => {
              setMessageBody(e.target.value);
              setSendError(null);
            }}
            placeholder="Write your message..."
            className={
              !driveLinkCheck.safe
                ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20'
                : ''
            }
          />

          {/* Only shown if someone types/pastes a Google Drive URL */}
          {!driveLinkCheck.safe && (
            <div
              role="alert"
              className="flex items-center gap-2 text-xs text-[var(--danger)] pt-1"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Google Drive links are kept private and cannot be sent to clients.</span>
            </div>
          )}
        </div>

        {/* Simple Invoice PDF Attachment Checkbox */}
        {invoice && invoiceFileName && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)]">
            <label className="flex items-center gap-3 text-sm text-[var(--fg)] cursor-pointer min-w-0">
              <input
                type="checkbox"
                checked={attachInvoicePdf}
                onChange={(e) => setAttachInvoicePdf(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)] cursor-pointer shrink-0"
              />
              <span className="truncate font-medium">
                Attach Invoice PDF ({invoiceFileName})
              </span>
            </label>
            <button
              type="button"
              onClick={() => openInvoicePreview(invoice.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Preview
            </button>
          </div>
        )}

        {/* Quiet disconnection note if needed */}
        {(isDisconnected || sendError || !canSendForBooking) && (
          <div className="rounded-xl px-3.5 py-2.5 bg-[var(--warning-bg)] border border-[var(--warning)]/25 text-xs text-[var(--warning)]">
            {!canSendForBooking
              ? 'You can only send WhatsApp messages for your own bookings.'
              : sendError ||
                (isStaff
                  ? 'WhatsApp is currently disconnected. Please ask Admin to reconnect, or tap Open in WhatsApp App below.'
                  : 'WhatsApp is currently disconnected. You can reconnect it on the WhatsApp page, or tap Open in WhatsApp App below.')}
          </div>
        )}
      </div>
    </Modal>
  );
};
