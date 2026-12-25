import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Camera,
  Clock,
  FileText,
  IndianRupee,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { formatINR, type Booking } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Badge, Button, Card, EmptyState } from '../../components/ui/Primitives';
import { CollectBalanceModal } from '../../components/shared/CollectBalanceModal';
import { QuickBabyPhotoButton } from '../../components/shared/QuickBabyPhotoButton';
import {
  BOOKING_STATUS_META,
  compareTimeSlots,
  formatDateDisplay,
  getTodayISO,
} from '../../utils/formatters';
import { canEditBooking, canViewBooking } from '../../utils/permissions';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const StaffDashboardPage: React.FC = () => {
  const {
    currentUser,
    state,
    setActiveNav,
    openNewBookingModal,
    openAddHospitalFlow,
    openInvoicePreview,
    openWhatsAppComposer,
    updateBooking,
  } = useStudio();

  const todayISO = getTodayISO();
  const [collectTarget, setCollectTarget] = useState<Booking | null>(null);

  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const hospitalMap = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );
  const packageMap = useMemo(
    () => new Map(state.packages.map((p) => [p.id, p])),
    [state.packages]
  );
  const invoiceByBookingMap = useMemo(
    () => new Map(state.invoices.map((inv) => [inv.bookingId, inv])),
    [state.invoices]
  );

  const myBookings = useMemo(
    () => state.bookings.filter((b) => canViewBooking(currentUser, b)),
    [state.bookings, currentUser]
  );

  const activeBookings = useMemo(
    () => myBookings.filter((b) => b.status !== 'cancelled'),
    [myBookings]
  );

  const todaysShoots = useMemo(
    () =>
      activeBookings
        .filter((b) => b.shootDate === todayISO)
        .sort((a, b) => compareTimeSlots(a.shootTime, b.shootTime)),
    [activeBookings, todayISO]
  );

  const upcomingShoots = useMemo(
    () =>
      activeBookings
        .filter((b) => b.shootDate > todayISO)
        .sort((a, b) =>
          a.shootDate !== b.shootDate
            ? a.shootDate.localeCompare(b.shootDate)
            : compareTimeSlots(a.shootTime, b.shootTime)
        ),
    [activeBookings, todayISO]
  );

  const pendingBalanceBookings = useMemo(
    () =>
      activeBookings
        .filter((b) => b.balanceDuePaise > 0)
        .sort((a, b) => a.shootDate.localeCompare(b.shootDate)),
    [activeBookings]
  );

  const totalPendingPaise = useMemo(
    () => pendingBalanceBookings.reduce((sum, b) => sum + b.balanceDuePaise, 0),
    [pendingBalanceBookings]
  );

  const firstName = (currentUser?.name || 'Team').split(' ')[0];
  const todayReadable = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const renderFieldShootCard = (booking: Booking, showDate = false) => {
    const cust = customerMap.get(booking.customerId);
    const hosp = hospitalMap.get(booking.hospitalId);
    const pkg = packageMap.get(booking.packageId);
    const inv = invoiceByBookingMap.get(booking.id);
    const statusMeta = BOOKING_STATUS_META[booking.status];
    const isAssignedByAdmin =
      booking.createdById === 'admin' && booking.assignedToId === (currentUser?.staffId || currentUser?.id);
    const phoneHref = cust?.whatsappNumber
      ? `tel:${cust.whatsappNumber.replace(/\s+/g, '')}`
      : undefined;

    return (
      <Card key={booking.id} className="p-4 sm:p-5 space-y-3.5">
        {/* Top Row: Baby Photo Upload + Customer + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <QuickBabyPhotoButton
              size="lg"
              photoUrl={booking.babyPhotoUrl || cust?.babyPhotoUrl}
              label={booking.babyName || cust?.name || 'Baby'}
              canEdit={canEditBooking(currentUser, booking)}
              onUploaded={(dataUrl) => updateBooking(booking.id, { babyPhotoUrl: dataUrl })}
            />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-sm sm:text-base text-[var(--fg)] truncate">
                  {cust?.name || 'Customer'}
                </span>
                {booking.babyName && (
                  <span className="text-xs text-[var(--primary)] font-medium">
                    · {booking.babyName}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-muted)] mt-0.5">
                <span className="inline-flex items-center gap-1 font-medium text-[var(--primary)]">
                  <Clock className="w-3 h-3" />
                  {showDate ? `${formatDateDisplay(booking.shootDate)} · ` : ''}
                  {booking.shootTime}
                </span>
                <span className="text-[var(--fg-subtle)] tabular-nums">
                  {booking.bookingCode}
                </span>
                {isAssignedByAdmin && (
                  <Badge tone="info" className="text-[10px]">
                    Assigned by Admin
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <Badge tone={statusMeta.tone} className="shrink-0">
            {statusMeta.label}
          </Badge>
        </div>

        {/* Hospital & Package Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--secondary)]/55 text-xs">
          <div className="flex items-center gap-1.5 text-[var(--fg)] min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
            <span className="truncate font-medium">
              {hosp?.name || inv?.snapshot.hospitalName || 'Hospital'}
            </span>
          </div>
          <span className="text-[var(--fg-muted)] truncate">
            {pkg?.name || inv?.snapshot.packageName || 'Package'}
          </span>
        </div>

        {/* Notes (room number / ward tips) */}
        {booking.notes && (
          <p className="text-xs text-[var(--fg-muted)] leading-relaxed px-0.5">
            {booking.notes}
          </p>
        )}

        {/* 1-Tap Field Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {phoneHref && (
            <a
              href={phoneHref}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[var(--primary)]" />
              Call
            </a>
          )}

          <button
            type="button"
            onClick={() =>
              openWhatsAppComposer({
                bookingId: booking.id,
                customerId: booking.customerId,
                eventKey: 'shoot_reminder',
              })
            }
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] hover:bg-[var(--whatsapp)]/20 border border-[var(--whatsapp)]/25 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </button>

          {booking.balanceDuePaise > 0 ? (
            <button
              type="button"
              onClick={() => setCollectTarget(booking)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer tabular-nums"
            >
              <IndianRupee className="w-3.5 h-3.5" />
              Collect {formatINR(booking.balanceDuePaise)}
            </button>
          ) : (
            <Badge tone="success" className="h-[34px] px-3">
              Fully Paid
            </Badge>
          )}

          {inv && (
            <button
              type="button"
              onClick={() => openInvoicePreview(inv.id)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--card)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
            >
              <FileText className="w-3.5 h-3.5" />
              Invoice
            </button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Personal Staff Field Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{todayReadable}</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            {todaysShoots.length > 0
              ? `You have ${todaysShoots.length} shoot${todaysShoots.length === 1 ? '' : 's'} scheduled today. Tap any baby avatar to add a photo fast.`
              : 'Ready for your next hospital shoot. Create a booking or check upcoming shoots below.'}
          </p>
        </div>
      </div>

      {/* 3 Big 1-Tap Field Quick Action Tiles */}
      <section aria-label="Quick field actions" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => openNewBookingModal()}
          className="p-4 sm:p-5 rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] active:scale-[0.99] text-left flex items-center justify-between gap-3 shadow-sm transition-all cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="text-sm sm:text-base font-semibold">New Booking</div>
            <div className="text-xs opacity-85">Add baby, hospital &amp; invoice</div>
          </div>
          <span className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Plus className="w-5 h-5 stroke-[2.25]" />
          </span>
        </button>

        <button
          type="button"
          onClick={openAddHospitalFlow}
          className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)]/50 active:scale-[0.99] text-left flex items-center justify-between gap-3 transition-all cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="text-sm sm:text-base font-semibold text-[var(--fg)]">Add Hospital</div>
            <div className="text-xs text-[var(--fg-muted)]">Save new wing or contact</div>
          </div>
          <span className="h-10 w-10 rounded-xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('whatsapp')}
          className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--whatsapp)]/50 active:scale-[0.99] text-left flex items-center justify-between gap-3 transition-all cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="text-sm sm:text-base font-semibold text-[var(--fg)]">Quick WhatsApp</div>
            <div className="text-xs text-[var(--fg-muted)]">1-tap invoice &amp; reminders</div>
          </div>
          <span className="h-10 w-10 rounded-xl bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </span>
        </button>
      </section>

      {/* 3 Compact Field KPI Strip (Own Shoots Only — Zero Studio Revenue Leak) */}
      <section aria-label="My field summary" className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Today</span>
            <Clock className="w-4 h-4 text-[var(--primary)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {todaysShoots.length}
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1">
            shoot{todaysShoots.length === 1 ? '' : 's'}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Upcoming</span>
            <Calendar className="w-4 h-4 text-[var(--primary)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {upcomingShoots.length}
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1">scheduled</div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">To Collect</span>
            <Wallet className="w-4 h-4 text-[var(--warning)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--warning)] tabular-nums mt-2 leading-none truncate">
            {formatINR(totalPendingPaise)}
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1">
            {pendingBalanceBookings.length} booking{pendingBalanceBookings.length === 1 ? '' : 's'}
          </div>
        </Card>
      </section>

      {/* Today's Shoots Section */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-xl text-[var(--fg)]">Today&apos;s Shoots</h2>
            <Badge tone="primary" className="tabular-nums">
              {todaysShoots.length}
            </Badge>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('bookings')}
            className="text-xs font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            All My Bookings
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {todaysShoots.length === 0 ? (
          <EmptyState
            icon={<Camera className="w-5 h-5" />}
            title="No shoots scheduled today"
            description="Tap New Booking whenever a new family books at the hospital."
            action={
              <Button onClick={() => openNewBookingModal()}>
                <Plus className="w-4 h-4" />
                New Booking
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {todaysShoots.map((booking) => renderFieldShootCard(booking, false))}
          </div>
        )}
      </section>

      {/* Upcoming Shoots */}
      {upcomingShoots.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-xl text-[var(--fg)]">Next Upcoming Shoots</h2>
            <span className="text-xs text-[var(--fg-subtle)]">
              Showing {Math.min(4, upcomingShoots.length)} of {upcomingShoots.length}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {upcomingShoots.slice(0, 4).map((booking) => renderFieldShootCard(booking, true))}
          </div>
        </section>
      )}

      {/* Balance Collector Modal */}
      <CollectBalanceModal
        booking={collectTarget}
        customerName={
          collectTarget ? customerMap.get(collectTarget.customerId)?.name : undefined
        }
        onClose={() => setCollectTarget(null)}
      />
    </div>
  );
};
