import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  IndianRupee,
  MessageCircle,
} from 'lucide-react';
import {
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  type Booking,
  type PaymentMethod,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Button, Field, Input, Modal } from '../ui/Primitives';

const METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank' },
  { value: 'card', label: 'Card' },
];

export interface CollectBalanceModalProps {
  booking: Booking | null;
  customerName?: string;
  onClose: () => void;
}

export const CollectBalanceModal: React.FC<CollectBalanceModalProps> = ({
  booking,
  customerName,
  onClose,
}) => {
  const { state, recordPayment, openWhatsAppComposer, openInvoicePreview } = useStudio();
  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [collectedInfo, setCollectedInfo] = useState<{
    amountPaise: number;
    bookingId: string;
    customerId: string;
    bookingCode: string;
    invoiceId?: string;
  } | null>(null);

  useEffect(() => {
    if (!booking) return;
    setAmountRupees(
      booking.balanceDuePaise > 0 ? String(paiseToRupees(booking.balanceDuePaise)) : ''
    );
    setMethod(state.settings.payments.acceptedMethods[0] || 'upi');
    setReferenceNo('');
    setNotes('');
    setError(null);
    setCollectedInfo(null);
    // Only reset when a new booking opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id]);

  if (!booking) return null;

  const invoice = state.invoices.find((inv) => inv.bookingId === booking.id);
  const acceptedMethods =
    state.settings.payments.acceptedMethods.length > 0
      ? METHOD_OPTIONS.filter((m) =>
          state.settings.payments.acceptedMethods.includes(m.value)
        )
      : METHOD_OPTIONS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Number(amountRupees);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Please enter a valid payment amount.');
      return;
    }
    const amountPaise = rupeesToPaise(parsed);
    const paymentType = amountPaise >= booking.balanceDuePaise ? 'final' : 'installment';

    const saved = recordPayment({
      bookingId: booking.id,
      amountPaise,
      paymentMethod: method,
      paymentType,
      referenceNo: referenceNo.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    if (!saved) {
      setError('Could not record this payment. Please check the booking status.');
      return;
    }

    setCollectedInfo({
      amountPaise,
      bookingId: booking.id,
      customerId: booking.customerId,
      bookingCode: booking.bookingCode,
      invoiceId: invoice?.id,
    });
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title={collectedInfo ? 'Payment Collected' : 'Collect Balance Payment'}
      subtitle={`${customerName || 'Customer'} · ${booking.bookingCode}`}
      size="md"
      footer={
        collectedInfo ? (
          <Button onClick={onClose} className="w-full sm:w-auto">
            Done
          </Button>
        ) : (
          <>
            <Button variant="outline" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="collect-balance-form">
              <Check className="w-4 h-4" />
              Save Payment
            </Button>
          </>
        )
      }
    >
      {collectedInfo ? (
        <div className="space-y-5 py-2 totway-tab-enter">
          <div className="text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="font-heading text-2xl text-[var(--fg)] tabular-nums">
              {formatINR(collectedInfo.amountPaise)}
            </div>
            <p className="text-xs text-[var(--fg-muted)]">
              Logged for {collectedInfo.bookingCode}. Invoice &amp; balance updated immediately.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              variant="whatsapp"
              className="w-full"
              onClick={() => {
                const { bookingId, customerId } = collectedInfo;
                onClose();
                openWhatsAppComposer({
                  bookingId,
                  customerId,
                  eventKey: 'payment_confirmation',
                });
              }}
            >
              <MessageCircle className="w-4 h-4" />
              Send Payment Receipt
            </Button>
            {collectedInfo.invoiceId && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  const invId = collectedInfo.invoiceId!;
                  onClose();
                  openInvoicePreview(invId);
                }}
              >
                <FileText className="w-4 h-4" />
                View Updated Invoice
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form id="collect-balance-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Calm Balance Summary Strip */}
          <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)] text-xs tabular-nums">
            <div>
              <div className="text-[var(--fg-subtle)]">Total</div>
              <div className="text-sm font-semibold text-[var(--fg)] mt-0.5">
                {formatINR(booking.finalAmountPaise)}
              </div>
            </div>
            <div>
              <div className="text-[var(--fg-subtle)]">Paid</div>
              <div className="text-sm font-semibold text-[var(--success)] mt-0.5">
                {formatINR(booking.amountPaidPaise)}
              </div>
            </div>
            <div>
              <div className="text-[var(--fg-subtle)]">Balance Due</div>
              <div className="text-sm font-semibold text-[var(--warning)] mt-0.5">
                {formatINR(booking.balanceDuePaise)}
              </div>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          <Field label="Amount Received (₹)" required>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="number"
                min="1"
                step="any"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="Enter amount"
                className="pl-9 tabular-nums font-medium"
                required
              />
            </div>
          </Field>

          <Field label="Payment Method">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {acceptedMethods.map((opt) => {
                const active = method === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMethod(opt.value)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-medium border transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)] shadow-xs'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="UPI / Transaction Ref (Optional)">
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g. UPI88120..."
              />
            </Field>
            <Field label="Note (Optional)">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Collected at hospital room"
              />
            </Field>
          </div>
        </form>
      )}
    </Modal>
  );
};
