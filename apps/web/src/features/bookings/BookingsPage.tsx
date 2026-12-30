import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  List,
  MessageCircle,
  Phone,
  Plus,
  Search,
  User,
  X,
} from 'lucide-react';
import { formatINR, type Booking } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import {
  canEditBooking,
  canRecordPaymentFor,
  canViewBooking,
  getBookingOwnerId,
  getBookingOwnerName,
} from '../../utils/permissions';
import { CollectBalanceModal } from '../../components/shared/CollectBalanceModal';
import { QuickBabyPhotoButton } from '../../components/shared/QuickBabyPhotoButton';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from '../../components/ui/Primitives';
import {
  BOOKING_STATUS_META,
  compareTimeSlots,
  formatDateDisplay,
  formatRoomBadge,
  getTodayISO,
} from '../../utils/formatters';

type BookingFilterTab = 'all' | 'today' | 'upcoming' | 'completed' | 'pending';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function toISODate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const BookingsPage: React.FC = () => {
  const {
    state,
    currentUser,
    isAdmin,
    isStaff,
    bookingsStaffFilter,
    setBookingsStaffFilter,
    openNewBookingModal,
    openEditBookingModal,
    openWhatsAppComposer,
    updateBooking,
  } = useStudio();

  const todayISO = getTodayISO();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [filterTab, setFilterTab] = useState<BookingFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collectTarget, setCollectTarget] = useState<Booking | null>(null);

  // Calendar state
  const todayDate = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayISO);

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

  // Role-scoped bookings: Admin sees all; Staff sees only their own bookings
  const roleScopedBookings = useMemo(
    () => state.bookings.filter((b) => canViewBooking(currentUser, b)),
    [state.bookings, currentUser]
  );

  // Admin creator filter options (Admin + active/disabled staff + any removed historical creators)
  const creatorFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    map.set('admin', 'Admin');
    for (const s of state.staff) {
      map.set(s.id, s.name);
    }
    for (const b of state.bookings) {
      const id = b.createdById || 'admin';
      if (!map.has(id)) {
        map.set(id, b.createdByName || 'Former Staff');
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [state.staff, state.bookings]);

  const visibleBookings = useMemo(() => {
    if (!isAdmin || bookingsStaffFilter === 'all') return roleScopedBookings;
    return roleScopedBookings.filter(
      (b) =>
        (b.createdById || 'admin') === bookingsStaffFilter ||
        getBookingOwnerId(b) === bookingsStaffFilter
    );
  }, [roleScopedBookings, isAdmin, bookingsStaffFilter]);

  // Counts for the 5 clean filter pills
  const tabCounts = useMemo(() => {
    const all = visibleBookings.length;
    const today = visibleBookings.filter(
      (b) => b.status !== 'cancelled' && b.shootDate === todayISO
    ).length;
    const upcoming = visibleBookings.filter(
      (b) => b.status !== 'cancelled' && b.shootDate > todayISO
    ).length;
    const completed = visibleBookings.filter((b) => b.status === 'completed').length;
    const pending = visibleBookings.filter(
      (b) => b.status !== 'cancelled' && b.balanceDuePaise > 0
    ).length;
    return { all, today, upcoming, completed, pending };
  }, [visibleBookings, todayISO]);

  // Filtered bookings for list view
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleBookings
      .filter((b) => {
        if (filterTab === 'today') {
          if (b.status === 'cancelled' || b.shootDate !== todayISO) return false;
        } else if (filterTab === 'upcoming') {
          if (b.status === 'cancelled' || b.shootDate <= todayISO) return false;
        } else if (filterTab === 'completed') {
          if (b.status !== 'completed') return false;
        } else if (filterTab === 'pending') {
          if (b.status === 'cancelled' || b.balanceDuePaise <= 0) return false;
        }

        if (!q) return true;
        const cust = customerMap.get(b.customerId);
        const hosp = hospitalMap.get(b.hospitalId);
        const pkg = packageMap.get(b.packageId);
        return (
          b.bookingCode.toLowerCase().includes(q) ||
          (b.roomNumber?.toLowerCase().includes(q) ?? false) ||
          (cust?.name.toLowerCase().includes(q) ?? false) ||
          (cust?.whatsappNumber.toLowerCase().includes(q) ?? false) ||
          (b.babyName?.toLowerCase().includes(q) ?? false) ||
          (hosp?.name.toLowerCase().includes(q) ?? false) ||
          (pkg?.name.toLowerCase().includes(q) ?? false) ||
          (isAdmin && (b.createdByName?.toLowerCase().includes(q) ?? false))
        );
      })
      .sort((a, b) => {
        if (a.shootDate !== b.shootDate) return b.shootDate.localeCompare(a.shootDate);
        return compareTimeSlots(a.shootTime, b.shootTime);
      });
  }, [
    visibleBookings,
    filterTab,
    todayISO,
    searchQuery,
    customerMap,
    hospitalMap,
    packageMap,
    isAdmin,
  ]);

  // Calendar bookings map
  const bookingsByDate = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of visibleBookings) {
      if (b.status === 'cancelled') continue;
      const list = map.get(b.shootDate) ?? [];
      list.push(b);
      map.set(b.shootDate, list);
    }
    for (const [key, list] of map.entries()) {
      map.set(
        key,
        list.sort((a, b) => compareTimeSlots(a.shootTime, b.shootTime))
      );
    }
    return map;
  }, [visibleBookings]);

  const calendarDays = useMemo(() => {
    const firstDayWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toISODate(calYear, calMonth, d), day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, day: null });
    }
    return cells;
  }, [calYear, calMonth]);

  const selectedDayBookings = useMemo(
    () => bookingsByDate.get(selectedDate) ?? [],
    [bookingsByDate, selectedDate]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const now = new Date();
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth());
    setSelectedDate(todayISO);
  };

  const tabs: Array<{ key: BookingFilterTab; label: string; count: number }> = [
    { key: 'all', label: 'All', count: tabCounts.all },
    { key: 'today', label: 'Today', count: tabCounts.today },
    { key: 'upcoming', label: 'Upcoming', count: tabCounts.upcoming },
    { key: 'completed', label: 'Completed', count: tabCounts.completed },
    { key: 'pending', label: 'Pending', count: tabCounts.pending },
  ];

  return (
    <div className="space-y-6">
      {/* Clean Page Header */}
      <PageHeader
        title={isStaff ? 'My Bookings' : 'Bookings'}
        subtitle={
          isStaff
            ? 'Your shoots — create bookings, view invoices, and send WhatsApp updates.'
            : 'Click any booking to view details, send WhatsApp updates, or open its invoice.'
        }
        actions={
          <>
            <div className="inline-flex rounded-xl bg-[var(--card)] border border-[var(--border)] p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                Calendar
              </button>
            </div>
            <Button onClick={() => openNewBookingModal()}>
              <Plus className="w-4 h-4" />
              New Booking
            </Button>
          </>
        }
      />

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div key="bookings-list-view" className="space-y-6 totway-tab-enter">
          {/* Filter Pills + Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              {tabs.map((tab) => {
                const active = filterTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'opacity-85' : 'text-[var(--fg-subtle)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
              {isAdmin && (
                <Select
                  aria-label="Filter by team member"
                  value={bookingsStaffFilter}
                  onChange={(e) => setBookingsStaffFilter(e.target.value)}
                  className="sm:w-48"
                >
                  <option value="all">Team: All</option>
                  {creatorFilterOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </Select>
              )}

              <div className="relative w-full sm:w-64 md:w-64 shrink-0">
                <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bookings..."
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
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="w-5 h-5" />}
              title="No bookings found"
              description="Try another filter or create a new shoot booking."
              action={
                <Button onClick={() => openNewBookingModal()}>
                  <Plus className="w-4 h-4" />
                  New Booking
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Minimal Table */}
              <Card className="hidden lg:block overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--secondary)]/45 text-[11px] font-medium uppercase tracking-wider text-[var(--fg-muted)]">
                        <th className="py-3.5 px-5">Customer &amp; Baby</th>
                        <th className="py-3.5 px-4">Hospital</th>
                        <th className="py-3.5 px-4">Date &amp; Time</th>
                        <th className="py-3.5 px-4">Package</th>
                        <th className="py-3.5 px-4 text-right">Payment</th>
                        <th className="py-3.5 px-5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                      {filteredBookings.map((booking) => {
                        const customer = customerMap.get(booking.customerId);
                        const hospital = hospitalMap.get(booking.hospitalId);
                        const pkg = packageMap.get(booking.packageId);
                        const inv = invoiceByBookingMap.get(booking.id);
                        const statusMeta = BOOKING_STATUS_META[booking.status];
                        const roomLabel = formatRoomBadge(booking.roomNumber);
                        const isToday = booking.shootDate === todayISO;
                        const isCancelled = booking.status === 'cancelled';

                        return (
                          <tr
                            key={booking.id}
                            onClick={() => openEditBookingModal(booking.id)}
                            className={`hover:bg-[var(--secondary)]/40 transition-colors cursor-pointer ${
                              isCancelled ? 'opacity-70' : ''
                            }`}
                          >
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                <QuickBabyPhotoButton
                                  photoUrl={booking.babyPhotoUrl || customer?.babyPhotoUrl}
                                  label={booking.babyName || customer?.name || 'Baby'}
                                  canEdit={canEditBooking(currentUser, booking)}
                                  onUploaded={(dataUrl) =>
                                    updateBooking(booking.id, { babyPhotoUrl: dataUrl })
                                  }
                                />
                                <div className="min-w-0">
                                  <div className="font-medium text-[var(--fg)] truncate">
                                    {customer?.name || 'Customer'}
                                    {booking.babyName && (
                                      <span className="text-[var(--primary)] font-normal">
                                        {' '}
                                        · {booking.babyName}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-subtle)] tabular-nums mt-0.5">
                                    <span>{booking.bookingCode}</span>
                                    {isAdmin && booking.createdByName && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--secondary)] text-[10px] font-medium text-[var(--fg-muted)]">
                                        <User className="w-2.5 h-2.5 text-[var(--primary)]" />
                                        {getBookingOwnerId(booking) !== booking.createdById
                                          ? `Assigned: ${getBookingOwnerName(booking)}`
                                          : `By ${booking.createdByName}`}
                                      </span>
                                    )}
                                    {isStaff &&
                                      booking.createdById === 'admin' &&
                                      getBookingOwnerId(booking) ===
                                        (currentUser?.staffId || currentUser?.id) && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--info-bg)] text-[10px] font-medium text-[var(--info)]">
                                          Assigned by Admin
                                        </span>
                                      )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-4 text-xs text-[var(--fg-muted)] max-w-[230px]">
                              <div className="truncate">
                                {hospital?.name || inv?.snapshot.hospitalName || 'Hospital'}
                              </div>
                              {roomLabel && (
                                <div className="text-[11px] font-medium text-[var(--primary)] mt-0.5">
                                  {roomLabel}
                                </div>
                              )}
                            </td>

                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className="text-xs font-medium text-[var(--fg)]">
                                {isToday ? (
                                  <span className="text-[var(--primary)]">Today</span>
                                ) : (
                                  formatDateDisplay(booking.shootDate)
                                )}
                              </div>
                              <div className="text-xs text-[var(--fg-subtle)] mt-0.5">
                                {booking.shootTime}
                              </div>
                            </td>

                            <td className="py-4 px-4 text-xs text-[var(--fg)] max-w-[190px] truncate">
                              {pkg?.name || inv?.snapshot.packageName || 'Package'}
                            </td>

                            <td className="py-4 px-4 text-right whitespace-nowrap tabular-nums">
                              {isCancelled ? (
                                <Badge tone="neutral">Cancelled</Badge>
                              ) : booking.balanceDuePaise > 0 ? (
                                <Badge tone="warning">
                                  Due {formatINR(booking.balanceDuePaise)}
                                </Badge>
                              ) : (
                                <Badge tone="success">Paid</Badge>
                              )}
                            </td>

                            <td className="py-4 px-5 text-right whitespace-nowrap">
                              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile Minimal Cards */}
              <div className="lg:hidden space-y-3">
                {filteredBookings.map((booking) => {
                  const customer = customerMap.get(booking.customerId);
                  const hospital = hospitalMap.get(booking.hospitalId);
                  const pkg = packageMap.get(booking.packageId);
                  const inv = invoiceByBookingMap.get(booking.id);
                  const statusMeta = BOOKING_STATUS_META[booking.status];
                  const roomLabel = formatRoomBadge(booking.roomNumber);
                  const isToday = booking.shootDate === todayISO;
                  const isCancelled = booking.status === 'cancelled';

                  return (
                    <Card
                      key={booking.id}
                      onClick={() => openEditBookingModal(booking.id)}
                      className={`p-4 space-y-3 ${isCancelled ? 'opacity-75' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <QuickBabyPhotoButton
                            photoUrl={booking.babyPhotoUrl || customer?.babyPhotoUrl}
                            label={booking.babyName || customer?.name || 'Baby'}
                            canEdit={canEditBooking(currentUser, booking)}
                            onUploaded={(dataUrl) =>
                              updateBooking(booking.id, { babyPhotoUrl: dataUrl })
                            }
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-sm text-[var(--fg)] truncate">
                              {customer?.name || 'Customer'}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                              <span className="truncate">
                                {booking.babyName ? `${booking.babyName} · ` : ''}
                                <span className="tabular-nums">{booking.bookingCode}</span>
                              </span>
                              {isAdmin && booking.createdByName && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--secondary)] text-[10px] font-medium text-[var(--fg-muted)]">
                                  {getBookingOwnerId(booking) !== booking.createdById
                                    ? `Assigned: ${getBookingOwnerName(booking)}`
                                    : `By ${booking.createdByName}`}
                                </span>
                              )}
                              {isStaff &&
                                booking.createdById === 'admin' &&
                                getBookingOwnerId(booking) ===
                                  (currentUser?.staffId || currentUser?.id) && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--info-bg)] text-[10px] font-medium text-[var(--info)]">
                                    Assigned by Admin
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>

                      <div className="space-y-1 text-xs text-[var(--fg-muted)]">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="truncate">
                            {hospital?.name || inv?.snapshot.hospitalName || 'Hospital'}
                          </span>
                          {roomLabel && (
                            <Badge tone="primary" className="text-[10px]">
                              {roomLabel}
                            </Badge>
                          )}
                        </div>
                        <div className="truncate text-[var(--fg)]">
                          {pkg?.name || inv?.snapshot.packageName || 'Package'}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[var(--fg)]">
                          {isToday ? 'Today' : formatDateDisplay(booking.shootDate)} ·{' '}
                          {booking.shootTime}
                        </span>
                        {isCancelled ? (
                          <Badge tone="neutral">Cancelled</Badge>
                        ) : booking.balanceDuePaise > 0 ? (
                          <Badge tone="warning" className="tabular-nums">
                            Due {formatINR(booking.balanceDuePaise)}
                          </Badge>
                        ) : (
                          <Badge tone="success">Paid</Badge>
                        )}
                      </div>

                      {/* 1-Tap Field Quick Actions (Call, WhatsApp, Collect Balance) */}
                      {!isCancelled && (
                        <div
                          className="flex flex-wrap items-center gap-2 pt-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {customer?.whatsappNumber && (
                            <a
                              href={`tel:${customer.whatsappNumber.replace(/\s+/g, '')}`}
                              className="min-h-[38px] px-3 rounded-xl bg-[var(--secondary)] text-[var(--fg)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5"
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
                                eventKey: 'booking_confirmation',
                              })
                            }
                            className="min-h-[38px] px-3 rounded-xl bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] border border-[var(--whatsapp)]/25 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                          {booking.balanceDuePaise > 0 &&
                            canRecordPaymentFor(currentUser, booking) && (
                              <button
                                type="button"
                                onClick={() => setCollectTarget(booking)}
                                className="min-h-[38px] px-3 rounded-xl bg-[var(--primary)] text-[var(--primary-fg)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ml-auto tabular-nums"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                Collect
                              </button>
                            )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* CALENDAR VIEW */}
      {viewMode === 'calendar' && (
        <div
          key="bookings-calendar-view"
          className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start totway-tab-enter"
        >
          <Card className="xl:col-span-8 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-5">
              <h2 className="font-heading text-xl text-[var(--fg)]">
                {formatMonthYear(calYear, calMonth)}
              </h2>
              <div className="flex items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={jumpToToday}>
                  Today
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() => shiftMonth(-1)}
                  className="h-9 w-9"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next month"
                  onClick={() => shiftMonth(1)}
                  className="h-9 w-9"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-2">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-medium uppercase tracking-wider text-[var(--fg-subtle)] py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || cell.day == null) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[54px] sm:min-h-[78px] rounded-xl bg-[var(--secondary)]/20"
                    />
                  );
                }

                const dayShoots = bookingsByDate.get(cell.iso) ?? [];
                const isToday = cell.iso === todayISO;
                const isSelected = cell.iso === selectedDate;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`min-h-[54px] sm:min-h-[78px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer overflow-hidden ${
                      isSelected
                        ? 'bg-[var(--primary)]/12 border-[var(--primary)] ring-1 ring-[var(--primary)]/40'
                        : isToday
                          ? 'bg-[var(--secondary)]/75 border-[var(--primary)]/45'
                          : 'bg-[var(--bg)]/55 border-[var(--border-subtle)] hover:border-[var(--primary)]/40'
                    }`}
                  >
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        isToday
                          ? 'text-[var(--primary)] font-semibold'
                          : isSelected
                            ? 'text-[var(--fg)] font-semibold'
                            : 'text-[var(--fg-muted)]'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {dayShoots.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        <span className="sm:hidden h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
                        <span className="sm:hidden text-[10px] font-semibold text-[var(--primary)] tabular-nums">
                          {dayShoots.length}
                        </span>
                        <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md bg-[var(--primary)]/15 text-[var(--primary)] text-[10px] font-medium truncate max-w-full">
                          {dayShoots.length} shoot{dayShoots.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Selected Day Schedule */}
          <Card className="xl:col-span-4 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-lg text-[var(--fg)]">
                  {formatDateDisplay(selectedDate)}
                </h3>
                <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                  {selectedDayBookings.length} shoot{selectedDayBookings.length === 1 ? '' : 's'}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => openNewBookingModal({ shootDate: selectedDate })}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Booking
              </Button>
            </div>

            {selectedDayBookings.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--fg-muted)]">
                No shoots scheduled on this day.
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedDayBookings.map((booking) => {
                  const customer = customerMap.get(booking.customerId);
                  const hospital = hospitalMap.get(booking.hospitalId);
                  const inv = invoiceByBookingMap.get(booking.id);
                  const statusMeta = BOOKING_STATUS_META[booking.status];
                  const roomLabel = formatRoomBadge(booking.roomNumber);

                  return (
                    <button
                      key={booking.id}
                      type="button"
                      onClick={() => openEditBookingModal(booking.id)}
                      className="w-full p-3.5 rounded-xl bg-[var(--secondary)]/55 hover:bg-[var(--secondary)] border border-[var(--border-subtle)] text-left transition-colors cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--primary)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {booking.shootTime}
                        </span>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>
                      <div className="text-sm font-medium text-[var(--fg)] truncate">
                        {customer?.name || 'Customer'}
                        {booking.babyName ? ` · ${booking.babyName}` : ''}
                      </div>
                      <div className="text-xs text-[var(--fg-muted)] truncate">
                        {hospital?.name || inv?.snapshot.hospitalName || 'Hospital'}
                        {roomLabel ? ` · ${roomLabel}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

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
