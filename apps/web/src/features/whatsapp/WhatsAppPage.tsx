import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  IndianRupee,
  MessageCircle,
  Paperclip,
  Phone,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatINR, formatPhoneDisplay, type WhatsAppEventKey } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
} from '../../components/ui/Primitives';
import {
  compareTimeSlots,
  formatDateDisplay,
  formatDateTimeDisplay,
  getTodayISO,
} from '../../utils/formatters';
import {
  canManageWhatsAppConnection,
  canViewBooking,
  canViewWhatsAppLog,
} from '../../utils/permissions';

const MESSAGE_TYPE_LABELS: Record<WhatsAppEventKey, string> = {
  booking_confirmation: 'Booking Confirmation',
  invoice_delivery: 'Invoice Delivery',
  payment_confirmation: 'Payment Confirmation',
  shoot_reminder: 'Photoshoot Reminder',
  gallery_ready: 'Photos Ready',
  payment_reminder: 'Payment Reminder',
};

export const WhatsAppPage: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isStaff,
    state,
    bridgeStatus,
    setActiveNav,
    openWhatsAppComposer,
    openInvoicePreview,
    simulateBridgePair,
    simulateBridgeDisconnect,
  } = useStudio();

  const canManageConn = canManageWhatsAppConnection(currentUser);

  // Staff can only send messages for their own bookings
  const visibleBookings = useMemo(
    () => state.bookings.filter((b) => canViewBooking(currentUser, b)),
    [currentUser, state.bookings]
  );

  const selectableCustomers = useMemo(() => {
    if (isAdmin) return state.customers;
    const ownedCustomerIds = new Set(visibleBookings.map((b) => b.customerId));
    return state.customers.filter((c) => ownedCustomerIds.has(c.id));
  }, [isAdmin, state.customers, visibleBookings]);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    selectableCustomers[0]?.id ?? ''
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [selectedEventKey, setSelectedEventKey] =
    useState<WhatsAppEventKey>('booking_confirmation');
  const [historySearch, setHistorySearch] = useState('');
  const [showCustomSend, setShowCustomSend] = useState(false);

  // Keep customer & booking auto-synced
  useEffect(() => {
    if (selectableCustomers.length === 0) {
      setSelectedCustomerId('');
      setSelectedBookingId('');
      return;
    }
    const exists = selectableCustomers.some((c) => c.id === selectedCustomerId);
    const activeCustId = exists ? selectedCustomerId : selectableCustomers[0]!.id;
    if (!exists) setSelectedCustomerId(activeCustId);

    const custBookings = visibleBookings.filter((b) => b.customerId === activeCustId);
    if (!custBookings.some((b) => b.id === selectedBookingId)) {
      setSelectedBookingId(custBookings[0]?.id ?? '');
    }
  }, [selectableCustomers, visibleBookings, selectedCustomerId, selectedBookingId]);

  const customerBookings = useMemo(
    () => visibleBookings.filter((b) => b.customerId === selectedCustomerId),
    [visibleBookings, selectedCustomerId]
  );

  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const hospitalMap = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );
  const invoiceByNumberMap = useMemo(
    () => new Map(state.invoices.map((i) => [i.invoiceNumber, i])),
    [state.invoices]
  );

  // Quick 1-Tap Send Shoot Cards: prioritized by Today -> Upcoming -> Pending Balance -> Recent
  const todayISO = getTodayISO();
  const quickSendBookings = useMemo(() => {
    return visibleBookings
      .filter((b) => b.status !== 'cancelled')
      .slice()
      .sort((a, b) => {
        const rank = (bk: typeof a) =>
          bk.shootDate === todayISO
            ? 0
            : bk.shootDate > todayISO
              ? 1
              : bk.balanceDuePaise > 0
                ? 2
                : 3;
        const ra = rank(a);
        const rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (a.shootDate !== b.shootDate) {
          return ra <= 1
            ? a.shootDate.localeCompare(b.shootDate)
            : b.shootDate.localeCompare(a.shootDate);
        }
        return compareTimeSlots(a.shootTime, b.shootTime);
      })
      .slice(0, 6);
  }, [visibleBookings, todayISO]);

  const visibleLogs = useMemo(
    () => state.whatsappLogs.filter((log) => canViewWhatsAppLog(currentUser, log)),
    [currentUser, state.whatsappLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return visibleLogs
      .filter((log) => {
        if (!q) return true;
        const cust = customerMap.get(log.customerId);
        return (
          (cust?.name.toLowerCase().includes(q) ?? false) ||
          log.recipientPhone.toLowerCase().includes(q) ||
          log.messageBody.toLowerCase().includes(q) ||
          (log.invoiceNumber?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice()
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  }, [visibleLogs, historySearch, customerMap]);

  const isConnected = bridgeStatus.state === 'connected';

  const handleReviewAndSend = () => {
    if (!selectedCustomerId) return;
    openWhatsAppComposer({
      customerId: selectedCustomerId,
      bookingId: selectedBookingId || undefined,
      eventKey: selectedEventKey,
    });
  };

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
            WhatsApp
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            {isStaff
              ? 'Send confirmations, PDF invoices, and reminders for your own bookings.'
              : 'Send confirmations, PDF invoices, and reminders to customers.'}
          </p>
        </div>
        {isAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveNav('settings')}
            className="self-start sm:self-auto"
          >
            <Settings className="w-4 h-4" />
            Message Templates
          </Button>
        )}
      </div>

      {/* Connection Status Card (Read-only for Staff; QR & Controls for Admin) */}
      <Card className="p-5 sm:p-6">
        {isConnected ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-11 w-11 rounded-2xl bg-[var(--whatsapp)]/12 flex items-center justify-center shrink-0">
                <span className="h-3 w-3 rounded-full bg-[var(--whatsapp)] ring-4 ring-[var(--whatsapp)]/25" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-[var(--fg)]">
                  WhatsApp Connected
                </div>
                <div className="text-xs text-[var(--fg-muted)] mt-0.5 tabular-nums truncate">
                  {bridgeStatus.connectedPhone || state.settings.business.phone}
                </div>
              </div>
            </div>

            {canManageConn && (
              <Button
                variant="outline"
                size="sm"
                onClick={simulateBridgeDisconnect}
                className="self-start sm:self-auto"
              >
                Disconnect / Re-scan QR
              </Button>
            )}
          </div>
        ) : !canManageConn ? (
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[var(--warning-bg)] flex items-center justify-center shrink-0">
              <span className="h-3 w-3 rounded-full bg-[var(--warning)] ring-4 ring-[var(--warning)]/25" />
            </div>
            <div>
              <div className="text-base font-semibold text-[var(--fg)]">
                WhatsApp Disconnected
              </div>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Please ask Admin to reconnect WhatsApp, or use Open in WhatsApp App when sending.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <div className="bg-white p-3.5 rounded-2xl border border-[#E0D9D2] shadow-xs shrink-0">
              <QRCodeSVG
                value={bridgeStatus.qrDataUrl || 'totway-studio-whatsapp-qr-connect'}
                size={140}
                bgColor="#FFFFFF"
                fgColor="#190F0A"
                level="M"
              />
            </div>

            <div className="space-y-3 flex-1 text-center sm:text-left">
              <div>
                <h2 className="font-heading text-xl text-[var(--fg)]">
                  Connect Your Studio WhatsApp
                </h2>
                <p className="text-xs text-[var(--fg-muted)] mt-1">
                  Scan this QR code once to send messages and PDF invoices directly.
                </p>
              </div>
              <ol className="text-sm text-[var(--fg)] space-y-1.5 list-decimal list-inside">
                <li>Open WhatsApp on phone</li>
                <li>
                  Tap <strong>Linked Devices</strong> → <strong>Link a Device</strong>
                </li>
                <li>Scan this QR code</li>
              </ol>
              <div className="pt-1">
                <Button variant="whatsapp" size="sm" onClick={simulateBridgePair}>
                  Simulate QR Scan
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 1-Tap Quick Send Cards (Fast Hospital Workflow — No Dropdown Hunting) */}
      {quickSendBookings.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--whatsapp)]" />
              <h2 className="font-heading text-xl text-[var(--fg)]">
                Quick 1-Tap Send
              </h2>
            </div>
            <span className="text-xs text-[var(--fg-subtle)]">
              Tap any button to preview &amp; send
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {quickSendBookings.map((booking) => {
              const cust = customerMap.get(booking.customerId);
              const hosp = hospitalMap.get(booking.hospitalId);
              const isToday = booking.shootDate === todayISO;
              const phoneHref = cust?.whatsappNumber
                ? `tel:${cust.whatsappNumber.replace(/\s+/g, '')}`
                : undefined;

              return (
                <Card key={booking.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-[var(--fg)] truncate">
                          {cust?.name || 'Customer'}
                        </span>
                        {booking.babyName && (
                          <span className="text-xs text-[var(--primary)]">
                            · {booking.babyName}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--fg-muted)] mt-0.5 truncate">
                        <span className="font-medium text-[var(--fg)]">
                          {isToday ? 'Today' : formatDateDisplay(booking.shootDate)} ·{' '}
                          {booking.shootTime}
                        </span>
                        {' · '}
                        {hosp?.name || 'Hospital'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {booking.balanceDuePaise > 0 ? (
                        <Badge tone="warning" className="tabular-nums text-[10px]">
                          Due {formatINR(booking.balanceDuePaise)}
                        </Badge>
                      ) : (
                        <Badge tone="success" className="text-[10px]">
                          Paid
                        </Badge>
                      )}
                      {phoneHref && (
                        <a
                          href={phoneHref}
                          aria-label={`Call ${cust?.name || 'customer'}`}
                          className="h-8 w-8 rounded-lg bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center hover:bg-[var(--muted)] transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppComposer({
                          bookingId: booking.id,
                          customerId: booking.customerId,
                          eventKey: 'booking_confirmation',
                        })
                      }
                      className="min-h-[36px] px-3 rounded-xl bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] hover:bg-[var(--whatsapp)]/20 border border-[var(--whatsapp)]/25 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Confirmation
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppComposer({
                          bookingId: booking.id,
                          customerId: booking.customerId,
                          eventKey: 'invoice_delivery',
                        })
                      }
                      className="min-h-[36px] px-3 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Invoice PDF
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppComposer({
                          bookingId: booking.id,
                          customerId: booking.customerId,
                          eventKey: 'shoot_reminder',
                        })
                      }
                      className="min-h-[36px] px-3 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Reminder
                    </button>

                    {booking.balanceDuePaise > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppComposer({
                            bookingId: booking.id,
                            customerId: booking.customerId,
                            eventKey: 'payment_reminder',
                          })
                        }
                        className="min-h-[36px] px-3 rounded-xl bg-[var(--warning-bg)] text-[var(--warning)] hover:opacity-90 border border-[var(--warning)]/25 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        Balance
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Collapsible Custom Send Card */}
      <Card className="p-4 sm:p-5">
        <button
          type="button"
          onClick={() => setShowCustomSend((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div>
            <h2 className="font-heading text-base sm:text-lg text-[var(--fg)]">
              Send to Another Customer or Template
            </h2>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              Pick any saved customer, booking, and message type manually
            </p>
          </div>
          <span className="h-8 w-8 rounded-full bg-[var(--secondary)] text-[var(--fg-muted)] flex items-center justify-center shrink-0">
            {showCustomSend || quickSendBookings.length === 0 ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {(showCustomSend || quickSendBookings.length === 0) && (
          <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] totway-tab-enter">
            {selectableCustomers.length === 0 ? (
              <p className="text-sm text-[var(--fg-muted)]">
                {isStaff
                  ? 'Create a booking first to send WhatsApp messages for your bookings.'
                  : 'Add a customer or booking first to send a WhatsApp message.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-4">
                  <Field label="Customer">
                    <Select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                    >
                      {selectableCustomers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({formatPhoneDisplay(c.whatsappNumber)})
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <div className="md:col-span-3">
                  <Field label="Booking">
                    <Select
                      value={selectedBookingId}
                      onChange={(e) => setSelectedBookingId(e.target.value)}
                      disabled={customerBookings.length === 0}
                    >
                      {customerBookings.length === 0 ? (
                        <option value="">No bookings yet</option>
                      ) : (
                        customerBookings.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.bookingCode} · {formatDateDisplay(b.shootDate)}
                          </option>
                        ))
                      )}
                    </Select>
                  </Field>
                </div>

                <div className="md:col-span-3">
                  <Field label="Message Type">
                    <Select
                      value={selectedEventKey}
                      onChange={(e) =>
                        setSelectedEventKey(e.target.value as WhatsAppEventKey)
                      }
                    >
                      {state.templates.map((tpl) => (
                        <option key={tpl.eventKey} value={tpl.eventKey}>
                          {MESSAGE_TYPE_LABELS[tpl.eventKey] ?? tpl.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <div className="md:col-span-2">
                  <Button
                    variant="whatsapp"
                    className="w-full"
                    disabled={!selectedCustomerId || (isStaff && !selectedBookingId)}
                    onClick={handleReviewAndSend}
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Message History */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-heading text-xl text-[var(--fg)]">
            {isStaff ? 'My Message History' : 'Message History'}
          </h2>
          {visibleLogs.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                placeholder="Search customer or message..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="pl-10 pr-9"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {filteredLogs.length === 0 ? (
          <EmptyState
            icon={<MessageCircle className="w-5 h-5" />}
            title="No messages sent yet"
            description={
              visibleLogs.length === 0
                ? 'Messages you send to customers will appear here.'
                : 'No messages matched your search.'
            }
          />
        ) : (
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {filteredLogs.map((log) => {
              const customer = customerMap.get(log.customerId);
              const linkedInvoice = log.invoiceNumber
                ? invoiceByNumberMap.get(log.invoiceNumber)
                : undefined;

              return (
                <div key={log.id} className="p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-[var(--fg)]">
                        {customer?.name ?? 'Customer'}
                      </span>
                      <span className="text-xs text-[var(--fg-subtle)] tabular-nums">
                        {formatPhoneDisplay(log.recipientPhone)}
                      </span>
                      <Badge tone="neutral">{MESSAGE_TYPE_LABELS[log.eventKey]}</Badge>
                      {isAdmin && log.createdByName && (
                        <Badge tone="neutral" className="text-[10px]">
                          By {log.createdByName}
                        </Badge>
                      )}
                      {log.attachedPdf && (
                        <button
                          type="button"
                          onClick={() =>
                            linkedInvoice && openInvoicePreview(linkedInvoice.id)
                          }
                          disabled={!linkedInvoice}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25 hover:bg-[var(--primary)]/20 transition-colors cursor-pointer disabled:cursor-default"
                        >
                          {linkedInvoice ? (
                            <FileText className="w-3 h-3" />
                          ) : (
                            <Paperclip className="w-3 h-3" />
                          )}
                          <span>PDF{log.invoiceNumber ? ` · ${log.invoiceNumber}` : ''}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--fg-subtle)] tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDateTimeDisplay(log.sentAt)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          openWhatsAppComposer({
                            customerId: log.customerId,
                            bookingId: log.bookingId,
                            eventKey: log.eventKey,
                          })
                        }
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Resend
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--fg-muted)] line-clamp-2 whitespace-pre-line leading-relaxed">
                    {log.messageBody}
                  </p>
                </div>
              );
            })}
          </Card>
        )}
      </section>
    </div>
  );
};
