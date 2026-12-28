import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  type PaymentMethod,
  type PaymentType,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { computeInvoicesSummary } from '../../store/studioLogic';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import {
  formatDateDisplay,
  getTodayISO,
  EDITING_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '../../utils/formatters';
import { canViewBooking } from '../../utils/permissions';
import { ExcelExportModal } from '../../components/shared/ExcelExportModal';

export interface InvoicesPageProps {
  initialTab?: 'invoices' | 'payments';
  hideTopTabs?: boolean;
}

type InvoiceStatusFilter = 'all' | 'pending' | 'paid' | 'cancelled';

const PAYMENT_TYPE_OPTIONS: Array<{ value: PaymentType; label: string }> = [
  { value: 'advance', label: 'Advance' },
  { value: 'installment', label: 'Installment' },
  { value: 'final', label: 'Final' },
];

const ALL_METHODS: PaymentMethod[] = ['upi', 'cash', 'bank_transfer', 'card'];

/* -------------------------------------------------------------------------- */
/* Crisp Add Payment Modal                                                     */
/* -------------------------------------------------------------------------- */

interface AddPaymentModalProps {
  open: boolean;
  bookingId: string | null;
  onClose: () => void;
}

const AddPaymentModal: React.FC<AddPaymentModalProps> = ({ open, bookingId, onClose }) => {
  const { state, recordPayment, openWhatsAppComposer, openInvoicePreview } = useStudio();

  const selectableBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.status !== 'cancelled')
        .slice()
        .sort((a, b) => {
          if (a.balanceDuePaise > 0 && b.balanceDuePaise === 0) return -1;
          if (a.balanceDuePaise === 0 && b.balanceDuePaise > 0) return 1;
          return b.shootDate.localeCompare(a.shootDate);
        }),
    [state.bookings]
  );

  const acceptedMethods = useMemo(
    () =>
      state.settings.payments.acceptedMethods.length > 0
        ? state.settings.payments.acceptedMethods
        : ALL_METHODS,
    [state.settings.payments.acceptedMethods]
  );

  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('installment');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [referenceNo, setReferenceNo] = useState('');
  const [paidDate, setPaidDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [savedReceipt, setSavedReceipt] = useState<{
    bookingId: string;
    customerId: string;
    invoiceId: string;
    amountPaise: number;
    customerName: string;
    bookingCode: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setSavedReceipt(null);
    setError('');
    setReferenceNo('');
    setNotes('');
    setPaidDate(getTodayISO());
    setPaymentMethod(acceptedMethods[0] ?? 'upi');

    const targetId =
      bookingId ||
      selectableBookings.find((b) => b.balanceDuePaise > 0)?.id ||
      selectableBookings[0]?.id ||
      '';
    setSelectedBookingId(targetId);

    const targetBooking = state.bookings.find((b) => b.id === targetId);
    if (targetBooking) {
      const rem = paiseToRupees(targetBooking.balanceDuePaise);
      setAmountRupees(rem > 0 ? String(rem) : '');
      setPaymentType(
        targetBooking.amountPaidPaise === 0
          ? 'advance'
          : targetBooking.balanceDuePaise > 0
            ? 'final'
            : 'installment'
      );
    } else {
      setAmountRupees('');
      setPaymentType('advance');
    }
    // Only reset modal state when opening or switching target booking,
    // never when saving a payment updates state.bookings (preserves receipt view).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bookingId]);

  const selectedBooking = useMemo(
    () => state.bookings.find((b) => b.id === selectedBookingId) ?? null,
    [selectedBookingId, state.bookings]
  );

  const selectedCustomer = useMemo(
    () =>
      selectedBooking
        ? state.customers.find((c) => c.id === selectedBooking.customerId) ?? null
        : null,
    [selectedBooking, state.customers]
  );

  const updatedBookingAfterSave = useMemo(
    () =>
      savedReceipt
        ? state.bookings.find((b) => b.id === savedReceipt.bookingId) ?? null
        : null,
    [savedReceipt, state.bookings]
  );

  const handleBookingChange = (nextId: string) => {
    setSelectedBookingId(nextId);
    setError('');
    const bk = state.bookings.find((b) => b.id === nextId);
    if (bk) {
      const rem = paiseToRupees(bk.balanceDuePaise);
      setAmountRupees(rem > 0 ? String(rem) : '');
      setPaymentType(
        bk.amountPaidPaise === 0
          ? 'advance'
          : bk.balanceDuePaise > 0
            ? 'final'
            : 'installment'
      );
    }
  };

  const handleAmountChange = (val: string) => {
    setAmountRupees(val);
    setError('');
    if (!selectedBooking) return;
    const paise = rupeesToPaise(Number(val));
    if (paise > 0 && selectedBooking.balanceDuePaise > 0) {
      if (paise >= selectedBooking.balanceDuePaise) {
        setPaymentType('final');
      } else if (selectedBooking.amountPaidPaise === 0) {
        setPaymentType('advance');
      } else {
        setPaymentType('installment');
      }
    }
  };

  const handleFillFullBalance = () => {
    if (!selectedBooking || selectedBooking.balanceDuePaise <= 0) return;
    setAmountRupees(String(paiseToRupees(selectedBooking.balanceDuePaise)));
    setPaymentType('final');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking || !selectedCustomer) {
      setError('Please choose a booking.');
      return;
    }
    const parsedAmount = Number(amountRupees);
    const amountPaise = rupeesToPaise(parsedAmount);
    if (!Number.isFinite(parsedAmount) || amountPaise <= 0) {
      setError('Please enter an amount greater than ₹0.');
      return;
    }

    const paidAtIso =
      paidDate === getTodayISO()
        ? new Date().toISOString()
        : `${paidDate}T12:00:00.000Z`;

    const created = recordPayment({
      bookingId: selectedBooking.id,
      amountPaise,
      paymentMethod,
      paymentType,
      referenceNo: referenceNo.trim() || undefined,
      paidAt: paidAtIso,
      notes: notes.trim() || undefined,
    });

    if (!created) {
      setError('Could not save this payment. Please check the selected booking.');
      return;
    }

    setSavedReceipt({
      bookingId: selectedBooking.id,
      customerId: selectedBooking.customerId,
      invoiceId: created.invoiceId,
      amountPaise: created.amountPaise,
      customerName: selectedCustomer.name,
      bookingCode: selectedBooking.bookingCode,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={savedReceipt ? 'Payment Saved' : 'Add Payment'}
      subtitle={
        savedReceipt
          ? `${savedReceipt.customerName} · ${savedReceipt.bookingCode}`
          : 'Record an advance, installment, or final payment.'
      }
      size="md"
      footer={
        savedReceipt ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Done
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const invId = savedReceipt.invoiceId;
                onClose();
                openInvoicePreview(invId);
              }}
            >
              <FileText className="w-4 h-4" />
              View Invoice
            </Button>
            <Button
              variant="whatsapp"
              onClick={() => {
                const { bookingId: bkId, customerId } = savedReceipt;
                onClose();
                openWhatsAppComposer({
                  bookingId: bkId,
                  customerId,
                  eventKey: 'payment_confirmation',
                });
              }}
            >
              <MessageCircle className="w-4 h-4" />
              Send Receipt on WhatsApp
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="add-payment-form"
              disabled={!selectedBooking}
            >
              <CheckCircle2 className="w-4 h-4" />
              Save Payment
            </Button>
          </>
        )
      }
    >
      {savedReceipt ? (
        <div className="py-5 text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center border border-[var(--success)]/20">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <div className="font-heading text-3xl text-[var(--fg)] tabular-nums">
              {formatINR(savedReceipt.amountPaise)}
            </div>
            <p className="text-sm text-[var(--fg-muted)] mt-1">
              Payment recorded for{' '}
              <span className="font-medium text-[var(--fg)]">{savedReceipt.customerName}</span>.
            </p>
          </div>
          {updatedBookingAfterSave && (
            <div className="rounded-xl bg-[var(--secondary)]/80 border border-[var(--border)] p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] text-[var(--fg-muted)]">Total</div>
                <div className="text-sm font-semibold text-[var(--fg)] tabular-nums mt-0.5">
                  {formatINR(updatedBookingAfterSave.finalAmountPaise)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--fg-muted)]">Paid</div>
                <div className="text-sm font-semibold text-[var(--success)] tabular-nums mt-0.5">
                  {formatINR(updatedBookingAfterSave.amountPaidPaise)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--fg-muted)]">Balance</div>
                <div className="text-sm font-semibold text-[var(--fg)] tabular-nums mt-0.5">
                  {formatINR(updatedBookingAfterSave.balanceDuePaise)}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <form id="add-payment-form" onSubmit={handleSubmit} className="space-y-4">
          {!bookingId && (
            <Field label="Booking" required>
              <Select
                value={selectedBookingId}
                onChange={(e) => handleBookingChange(e.target.value)}
              >
                {selectableBookings.length === 0 && (
                  <option value="">No bookings available</option>
                )}
                {selectableBookings.map((bk) => {
                  const cust = state.customers.find((c) => c.id === bk.customerId);
                  return (
                    <option key={bk.id} value={bk.id}>
                      {bk.bookingCode} — {cust?.name ?? 'Customer'} (
                      {bk.balanceDuePaise > 0
                        ? `${formatINR(bk.balanceDuePaise)} due`
                        : 'Paid'}
                      )
                    </option>
                  );
                })}
              </Select>
            </Field>
          )}

          {selectedBooking && selectedCustomer && (
            <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--fg)] truncate">
                    {selectedCustomer.name}
                  </div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    {selectedBooking.bookingCode}
                  </div>
                </div>
                <Badge tone={PAYMENT_STATUS_META[selectedBooking.paymentStatus].tone}>
                  {PAYMENT_STATUS_META[selectedBooking.paymentStatus].label}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-xs">
                <div>
                  <div className="text-[var(--fg-subtle)]">Total</div>
                  <div className="font-semibold text-[var(--fg)] tabular-nums">
                    {formatINR(selectedBooking.finalAmountPaise)}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--fg-subtle)]">Paid</div>
                  <div className="font-semibold text-[var(--success)] tabular-nums">
                    {formatINR(selectedBooking.amountPaidPaise)}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--fg-subtle)]">Balance</div>
                  <div className="font-semibold text-[var(--primary)] tabular-nums">
                    {formatINR(selectedBooking.balanceDuePaise)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <Field label="Amount (₹)" required error={error}>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--fg-muted)]">
                ₹
              </span>
              <Input
                type="number"
                step="0.01"
                min="1"
                inputMode="decimal"
                placeholder="5000"
                value={amountRupees}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="pl-8 tabular-nums font-medium"
                required
              />
            </div>
            {selectedBooking && selectedBooking.balanceDuePaise > 0 && (
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={handleFillFullBalance}
                  className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25 hover:bg-[var(--primary)]/20 transition-colors cursor-pointer tabular-nums"
                >
                  Full Balance ({formatINR(selectedBooking.balanceDuePaise)})
                </button>
              </div>
            )}
          </Field>

          <Field label="Payment Type">
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPaymentType(opt.value)}
                  className={`px-3 py-2 rounded-[10px] text-xs font-medium border transition-colors cursor-pointer ${
                    paymentType === opt.value
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Method">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALL_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`px-3 py-2 rounded-[10px] text-xs font-medium border transition-colors cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[var(--primary)]/14 text-[var(--primary)] border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[method]}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Reference No (Optional)">
              <Input
                placeholder="UPI or Bank reference"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
              />
            </Field>
            <Field label="Date" required>
              <Input
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                required
              />
            </Field>
          </div>

          <Field label="Notes (Optional)">
            <Textarea
              rows={2}
              placeholder="Any short note about this payment..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </form>
      )}
    </Modal>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Invoices & Payments Page                                               */
/* -------------------------------------------------------------------------- */

export const InvoicesPage: React.FC<InvoicesPageProps> = ({
  initialTab = 'invoices',
  hideTopTabs = false,
}) => {
  const {
    currentUser,
    isAdmin,
    isStaff,
    state,
    deletePayment,
    openInvoicePreview,
    openWhatsAppComposer,
    openNewBookingModal,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<'invoices' | 'payments'>(
    isStaff ? 'invoices' : initialTab
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>('all');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalBookingId, setPaymentModalBookingId] = useState<string | null>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    setActiveTab(isStaff ? 'invoices' : initialTab);
  }, [initialTab, isStaff]);

  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const bookingMap = useMemo(
    () => new Map(state.bookings.map((b) => [b.id, b])),
    [state.bookings]
  );
  const editingTaskByInvoiceMap = useMemo(
    () => new Map((state.editingTasks ?? []).map((t) => [t.invoiceId, t])),
    [state.editingTasks]
  );

  // Role-scoped invoices: Admin sees all; Staff sees strictly their own/assigned invoices
  const roleScopedInvoices = useMemo(() => {
    if (!isStaff) return state.invoices;
    return state.invoices.filter((inv) => {
      const bk = bookingMap.get(inv.bookingId);
      return bk ? canViewBooking(currentUser, bk) : false;
    });
  }, [isStaff, state.invoices, bookingMap, currentUser]);

  const summary = useMemo(
    () => computeInvoicesSummary(roleScopedInvoices, state.bookings),
    [roleScopedInvoices, state.bookings]
  );

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleScopedInvoices
      .filter((inv) => {
        const isCancelled = bookingMap.get(inv.bookingId)?.status === 'cancelled';
        if (statusFilter === 'cancelled') return isCancelled;
        if (statusFilter === 'paid') return !isCancelled && inv.status === 'paid';
        if (statusFilter === 'pending') return !isCancelled && inv.status !== 'paid';
        return true;
      })
      .filter((inv) => {
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.snapshot.customerName.toLowerCase().includes(q) ||
          inv.snapshot.bookingCode.toLowerCase().includes(q) ||
          inv.snapshot.packageName.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  }, [roleScopedInvoices, bookingMap, searchQuery, statusFilter]);

  const pendingBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.status !== 'cancelled' && b.balanceDuePaise > 0)
        .slice()
        .sort((a, b) => b.balanceDuePaise - a.balanceDuePaise),
    [state.bookings]
  );

  const sortedPayments = useMemo(
    () => state.payments.slice().sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
    [state.payments]
  );

  const openAddPayment = (bookingId: string | null = null) => {
    setPaymentModalBookingId(bookingId);
    setPaymentModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
            {isStaff ? 'My Invoices' : activeTab === 'payments' ? 'Payments & Pending' : 'Invoices'}
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            {isStaff
              ? 'Create new invoices — every invoice is automatically sent to the Editor Dashboard with a 3-day delivery reminder.'
              : activeTab === 'payments'
                ? 'Collect balances and track received payments.'
                : 'Create, view, and send customer bills. Every invoice automatically notifies the Editor.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {isAdmin && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => setExportOpen(true)}
              className="flex-1 sm:flex-initial"
            >
              <FileSpreadsheet className="w-4 h-4 text-[var(--primary)]" />
              Excel
            </Button>
          )}
          {isAdmin && activeTab === 'payments' ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => openAddPayment(null)}
              className="flex-1 sm:flex-initial"
            >
              <Plus className="w-4 h-4" />
              Add Payment
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={() => openNewBookingModal()}
              className="flex-1 sm:flex-initial"
            >
              <Plus className="w-4 h-4" />
              Create Invoice
            </Button>
          )}
        </div>
      </div>

      {/* Optional inner switch when rendered standalone (Admin only) */}
      {!hideTopTabs && isAdmin && (
        <div
          role="tablist"
          aria-label="Invoices and payments"
          className="inline-flex p-1 rounded-full bg-[var(--secondary)] border border-[var(--border)] w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            onClick={() => setActiveTab('invoices')}
            className={`flex-1 sm:flex-initial px-5 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Invoices
            <span className="ml-2 text-xs text-[var(--fg-subtle)] tabular-nums">
              {state.invoices.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'payments'}
            onClick={() => setActiveTab('payments')}
            className={`flex-1 sm:flex-initial px-5 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'payments'
                ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Payments &amp; Pending
            {pendingBookings.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded-full text-[11px] bg-[var(--warning-bg)] text-[var(--warning)] tabular-nums">
                {pendingBookings.length}
              </span>
            )}
          </button>
        </div>
      )}

      {/* ======================== INVOICES TAB ======================== */}
      {activeTab === 'invoices' && (
        <div key="tab-invoices" className="space-y-5 totway-tab-enter">
          {/* Simple 3-Card Summary (Admin Only — never leak studio revenue to Staff) */}
          {isAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card className="p-5">
                <div className="text-xs font-medium text-[var(--fg-muted)]">Total Billed</div>
                <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-1.5">
                  {formatINR(summary.totalBilled)}
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-xs font-medium text-[var(--fg-muted)]">Collected</div>
                <div className="font-heading text-2xl sm:text-3xl text-[var(--success)] tabular-nums mt-1.5">
                  {formatINR(summary.totalCollected)}
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-xs font-medium text-[var(--fg-muted)]">Pending</div>
                <div className="font-heading text-2xl sm:text-3xl text-[var(--primary)] tabular-nums mt-1.5">
                  {formatINR(summary.totalPending)}
                </div>
              </Card>
            </div>
          )}

          {/* Search & Simple Filter Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                placeholder="Search invoice number, customer, or package..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all' as const, label: 'All', count: roleScopedInvoices.length },
                  { key: 'pending' as const, label: 'Pending', count: summary.pendingCount },
                  { key: 'paid' as const, label: 'Paid', count: summary.paidCount },
                  ...(summary.cancelledCount > 0
                    ? [
                        {
                          key: 'cancelled' as const,
                          label: 'Cancelled',
                          count: summary.cancelledCount,
                        },
                      ]
                    : []),
                ]
              ).map((opt) => {
                const active = statusFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'opacity-85' : 'text-[var(--fg-subtle)]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Invoice List */}
          {filteredInvoices.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No invoices found"
              description={
                state.invoices.length === 0
                  ? 'Invoices are created automatically whenever you add a booking.'
                  : 'Try a different search or filter.'
              }
              action={
                state.invoices.length === 0 ? (
                  <Button onClick={() => openNewBookingModal()}>New Booking</Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    Show All Invoices
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Minimal Table */}
              <Card className="hidden lg:block overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--secondary)]/50 text-xs font-medium text-[var(--fg-muted)]">
                        <th className="py-3.5 px-5">Invoice</th>
                        <th className="py-3.5 px-4">Customer</th>
                        <th className="py-3.5 px-4">Package</th>
                        <th className="py-3.5 px-4 text-right">Total</th>
                        <th className="py-3.5 px-4 text-right">Balance</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                      {filteredInvoices.map((inv) => {
                        const isCancelled = bookingMap.get(inv.bookingId)?.status === 'cancelled';
                        const meta = PAYMENT_STATUS_META[inv.status];
                        const editTask = editingTaskByInvoiceMap.get(inv.id);
                        const editMeta = editTask ? EDITING_STATUS_META[editTask.status] : null;
                        return (
                          <tr
                            key={inv.id}
                            className={`hover:bg-[var(--secondary)]/30 transition-colors ${
                              isCancelled ? 'opacity-70' : ''
                            }`}
                          >
                            <td className="py-4 px-5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openInvoicePreview(inv.id)}
                                className="font-semibold text-[var(--fg)] hover:text-[var(--primary)] tabular-nums cursor-pointer"
                              >
                                {inv.invoiceNumber}
                              </button>
                              <div className="text-xs text-[var(--fg-subtle)] mt-0.5">
                                {formatDateDisplay(inv.issuedAt)}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-medium text-[var(--fg)]">
                                {inv.snapshot.customerName}
                              </div>
                              <div className="text-xs text-[var(--fg-subtle)] mt-0.5">
                                {inv.snapshot.bookingCode}
                                {!isCancelled && editTask && (
                                  <span> · Due {formatDateDisplay(editTask.deliveryDeadline)}</span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-[var(--fg-muted)] max-w-[220px] truncate">
                              {inv.snapshot.packageName}
                            </td>
                            <td className="py-4 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  isCancelled
                                    ? 'line-through text-[var(--fg-subtle)]'
                                    : 'text-[var(--fg)]'
                                }
                              >
                                {formatINR(inv.finalAmountPaise)}
                              </span>
                            </td>
                            <td className="py-4 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                              {isCancelled ? (
                                <span className="text-[var(--fg-subtle)]">—</span>
                              ) : (
                                <span
                                  className={
                                    inv.balanceDuePaise > 0
                                      ? 'text-[var(--warning)]'
                                      : 'text-[var(--fg-subtle)]'
                                  }
                                >
                                  {formatINR(inv.balanceDuePaise)}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                {isCancelled ? (
                                  <Badge tone="danger">Cancelled</Badge>
                                ) : (
                                  <Badge tone={meta.tone}>{meta.label}</Badge>
                                )}
                                {!isCancelled && editMeta && (
                                  <Badge tone={editMeta.tone} className="text-[10px]">
                                    Editor: {editMeta.label}
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openInvoicePreview(inv.id)}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  View PDF
                                </Button>
                                <Button
                                  variant="whatsapp"
                                  size="sm"
                                  onClick={() =>
                                    openWhatsAppComposer({
                                      bookingId: inv.bookingId,
                                      customerId: inv.customerId,
                                      eventKey: 'invoice_delivery',
                                    })
                                  }
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  WhatsApp
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile Spacious Cards */}
              <div className="lg:hidden space-y-3">
                {filteredInvoices.map((inv) => {
                  const isCancelled = bookingMap.get(inv.bookingId)?.status === 'cancelled';
                  const meta = PAYMENT_STATUS_META[inv.status];
                  const editTask = editingTaskByInvoiceMap.get(inv.id);
                  const editMeta = editTask ? EDITING_STATUS_META[editTask.status] : null;
                  return (
                    <Card
                      key={inv.id}
                      className={`p-4 space-y-3.5 ${isCancelled ? 'opacity-75' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openInvoicePreview(inv.id)}
                            className="font-heading text-lg text-[var(--fg)] tabular-nums hover:text-[var(--primary)] cursor-pointer text-left"
                          >
                            {inv.invoiceNumber}
                          </button>
                          <div className="text-sm font-medium text-[var(--fg)] truncate mt-0.5">
                            {inv.snapshot.customerName}
                          </div>
                          <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                            {inv.snapshot.packageName} · {formatDateDisplay(inv.issuedAt)}
                          </div>
                          {!isCancelled && editTask && (
                            <div className="text-[11px] text-[var(--primary)] mt-1">
                              Editor delivery due {formatDateDisplay(editTask.deliveryDeadline)}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {isCancelled ? (
                            <Badge tone="danger">Cancelled</Badge>
                          ) : (
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          )}
                          {!isCancelled && editMeta && (
                            <Badge tone={editMeta.tone} className="text-[10px]">
                              {editMeta.label}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-subtle)] text-sm">
                        <div>
                          <span className="text-xs text-[var(--fg-subtle)] block">Total</span>
                          <span
                            className={`font-semibold tabular-nums ${
                              isCancelled
                                ? 'line-through text-[var(--fg-subtle)]'
                                : 'text-[var(--fg)]'
                            }`}
                          >
                            {formatINR(inv.finalAmountPaise)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-[var(--fg-subtle)] block">Balance</span>
                          {isCancelled ? (
                            <span className="font-semibold text-[var(--fg-subtle)]">—</span>
                          ) : (
                            <span
                              className={`font-semibold tabular-nums ${
                                inv.balanceDuePaise > 0
                                  ? 'text-[var(--warning)]'
                                  : 'text-[var(--fg-subtle)]'
                              }`}
                            >
                              {formatINR(inv.balanceDuePaise)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openInvoicePreview(inv.id)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View PDF
                        </Button>
                        <Button
                          variant="whatsapp"
                          size="sm"
                          onClick={() =>
                            openWhatsAppComposer({
                              bookingId: inv.bookingId,
                              customerId: inv.customerId,
                              eventKey: 'invoice_delivery',
                            })
                          }
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================== PAYMENTS & PENDING TAB ======================== */}
      {activeTab === 'payments' && (
        <div key="tab-payments" className="space-y-8 totway-tab-enter">
          {/* Pending Balances */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-xl text-[var(--fg)]">Pending Balances</h2>
              <span className="text-xs text-[var(--fg-muted)] tabular-nums">
                {pendingBookings.length === 0
                  ? 'All settled'
                  : `${pendingBookings.length} open`}
              </span>
            </div>

            {pendingBookings.length === 0 ? (
              <Card className="p-6 text-center">
                <p className="text-sm text-[var(--fg-muted)]">
                  All bookings are paid in full.
                </p>
              </Card>
            ) : (
              <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
                {pendingBookings.map((bk) => {
                  const cust = customerMap.get(bk.customerId);
                  return (
                    <div
                      key={bk.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--fg)] truncate">
                            {cust?.name ?? 'Customer'}
                          </span>
                          <span className="text-xs text-[var(--fg-subtle)]">
                            {bk.bookingCode}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] mt-0.5 tabular-nums">
                          Paid {formatINR(bk.amountPaidPaise)} of {formatINR(bk.finalAmountPaise)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="sm:text-right mr-1">
                          <div className="text-[11px] text-[var(--fg-subtle)]">Balance Due</div>
                          <div className="font-heading text-xl font-semibold text-[var(--warning)] tabular-nums leading-tight">
                            {formatINR(bk.balanceDuePaise)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openAddPayment(bk.id)}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Payment
                          </Button>
                          <Button
                            variant="whatsapp"
                            size="sm"
                            onClick={() =>
                              openWhatsAppComposer({
                                bookingId: bk.id,
                                customerId: bk.customerId,
                                eventKey: 'payment_reminder',
                              })
                            }
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Send Reminder
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </Card>
            )}
          </section>

          {/* Payment History */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-xl text-[var(--fg)]">Payment History</h2>
              <span className="text-xs text-[var(--fg-muted)] tabular-nums">
                {sortedPayments.length} {sortedPayments.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {sortedPayments.length === 0 ? (
              <EmptyState
                icon={<Receipt className="w-5 h-5" />}
                title="No payments recorded yet"
                description="Payments you collect will appear here automatically."
                action={
                  <Button onClick={() => openAddPayment(null)}>
                    <Plus className="w-4 h-4" />
                    Add Payment
                  </Button>
                }
              />
            ) : (
              <>
                {/* Desktop Table */}
                <Card className="hidden md:block overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--secondary)]/50 text-xs font-medium text-[var(--fg-muted)]">
                          <th className="py-3.5 px-5">Date</th>
                          <th className="py-3.5 px-4">Customer</th>
                          <th className="py-3.5 px-4 text-right">Amount</th>
                          <th className="py-3.5 px-4">Method</th>
                          <th className="py-3.5 px-4">Reference No</th>
                          <th className="py-3.5 px-5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                        {sortedPayments.map((pay) => {
                          const cust = customerMap.get(pay.customerId);
                          const bk = bookingMap.get(pay.bookingId);
                          const confirming = confirmDeletePaymentId === pay.id;

                          return (
                            <tr
                              key={pay.id}
                              className="hover:bg-[var(--secondary)]/30 transition-colors"
                            >
                              <td className="py-3.5 px-5 text-xs text-[var(--fg-muted)] whitespace-nowrap tabular-nums">
                                {formatDateDisplay(pay.paidAt)}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-[var(--fg)]">
                                  {cust?.name ?? 'Customer'}
                                </div>
                                {bk && (
                                  <div className="flex items-center gap-1.5 text-xs text-[var(--fg-subtle)] mt-0.5">
                                    <span>{bk.bookingCode}</span>
                                    {bk.status === 'cancelled' && (
                                      <Badge tone="danger">Cancelled</Badge>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right font-semibold text-[var(--success)] tabular-nums whitespace-nowrap">
                                {formatINR(pay.amountPaise)}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <Badge tone="neutral">
                                  {PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                                </Badge>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[var(--fg-muted)] font-mono">
                                {pay.referenceNo || '—'}
                              </td>
                              <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                {confirming ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      onClick={() => {
                                        deletePayment(pay.id);
                                        setConfirmDeletePaymentId(null);
                                      }}
                                    >
                                      Delete
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setConfirmDeletePaymentId(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Delete payment"
                                    onClick={() => setConfirmDeletePaymentId(pay.id)}
                                  >
                                    <Trash2 className="w-4 h-4 text-[var(--fg-muted)] hover:text-[var(--danger)]" />
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {sortedPayments.map((pay) => {
                    const cust = customerMap.get(pay.customerId);
                    const bk = bookingMap.get(pay.bookingId);
                    const confirming = confirmDeletePaymentId === pay.id;

                    return (
                      <Card key={pay.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--fg)] truncate">
                              {cust?.name ?? 'Customer'}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)] mt-0.5 tabular-nums">
                              <span>
                                {formatDateDisplay(pay.paidAt)}
                                {bk ? ` · ${bk.bookingCode}` : ''}
                              </span>
                              {bk?.status === 'cancelled' && (
                                <Badge tone="danger">Cancelled</Badge>
                              )}
                            </div>
                          </div>
                          <div className="font-heading text-lg font-semibold text-[var(--success)] tabular-nums shrink-0">
                            {formatINR(pay.amountPaise)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <Badge tone="neutral">
                              {PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                            </Badge>
                            {pay.referenceNo && (
                              <span className="text-[11px] font-mono text-[var(--fg-subtle)] truncate">
                                {pay.referenceNo}
                              </span>
                            )}
                          </div>

                          {confirming ? (
                            <div className="inline-flex items-center gap-1 shrink-0">
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  deletePayment(pay.id);
                                  setConfirmDeletePaymentId(null);
                                }}
                              >
                                Delete
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDeletePaymentId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePaymentId(pay.id)}
                              aria-label="Delete payment"
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Add Payment Modal */}
      <AddPaymentModal
        open={paymentModalOpen}
        bookingId={paymentModalBookingId}
        onClose={() => {
          setPaymentModalOpen(false);
          setPaymentModalBookingId(null);
        }}
      />

      {/* Year & Month Excel Export Modal */}
      <ExcelExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};
