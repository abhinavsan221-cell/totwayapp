import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  IndianRupee,
  MessageCircle,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR, getDeadlineCountdownMeta, type Customer } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { computeMonthlyRevenueSeries, type MonthlyChartPoint } from '../../store/studioLogic';
import { Button, Card, PageHeader } from '../../components/ui/Primitives';
import { ExcelExportModal } from '../../components/shared/ExcelExportModal';
import { ProfilePhotoLightbox } from '../../components/shared/ProfilePhotoLightbox';
import {
  compareTimeSlots,
  formatDateDisplay,
  getInitials,
  getTodayISO,
} from '../../utils/formatters';

function getFriendlyGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayFriendly(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export const DashboardPage: React.FC = () => {
  const {
    theme,
    state,
    setActiveNav,
    openNewBookingModal,
    openEditBookingModal,
    openInvoicePreview,
    openWhatsAppComposer,
  } = useStudio();

  const [exportOpen, setExportOpen] = useState(false);
  const [chartExpanded, setChartExpanded] = useState(true);
  const [lightboxCustomer, setLightboxCustomer] = useState<{
    customer: Customer;
    hospitalName?: string;
  } | null>(null);
  const todayISO = getTodayISO();

  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const hospitalMap = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );
  const invoiceByBookingMap = useMemo(
    () => new Map(state.invoices.map((inv) => [inv.bookingId, inv])),
    [state.invoices]
  );

  // Clean 4-number studio summary
  const metrics = useMemo(() => {
    const activeBookings = state.bookings.filter((b) => b.status !== 'cancelled');
    const todayCount = activeBookings.filter((b) => b.shootDate === todayISO).length;
    const upcomingCount = activeBookings.filter((b) => b.shootDate > todayISO).length;
    const totalRevenuePaise = activeBookings.reduce((sum, b) => sum + b.amountPaidPaise, 0);
    const pendingBalancePaise = activeBookings.reduce((sum, b) => sum + b.balanceDuePaise, 0);
    const pendingBookingsCount = activeBookings.filter((b) => b.balanceDuePaise > 0).length;
    const allExpenses = state.expenses ?? [];
    const totalPaidExpensesPaise = allExpenses
      .filter((e) => e.status === 'paid')
      .reduce((sum, e) => sum + e.amountPaise, 0);
    const netProfitPaise = totalRevenuePaise - totalPaidExpensesPaise;

    const nowISO = new Date().toISOString();
    const editingTasks = (state.editingTasks ?? []).filter((t) => {
      const bk = state.bookings.find((b) => b.id === t.bookingId);
      return bk?.status !== 'cancelled' && t.status !== 'delivered';
    });
    const overdueEditingCount = editingTasks.filter((t) => t.status === 'overdue').length;
    const dueTodayEditingCount = editingTasks.filter(
      (t) =>
        t.status !== 'overdue' &&
        getDeadlineCountdownMeta(t.deliveryDeadline, nowISO, t.status).label.startsWith('Due today')
    ).length;
    const unreadAdminAlerts = (state.notifications ?? []).filter(
      (n) => n.recipientRole === 'admin' && !n.isRead
    ).length;

    return {
      todayCount,
      upcomingCount,
      totalRevenuePaise,
      pendingBalancePaise,
      pendingBookingsCount,
      totalPaidExpensesPaise,
      netProfitPaise,
      activeEditingCount: editingTasks.length,
      overdueEditingCount,
      dueTodayEditingCount,
      unreadAdminAlerts,
    };
  }, [state.bookings, state.expenses, state.editingTasks, state.notifications, todayISO]);

  const monthlyChartData = useMemo<MonthlyChartPoint[]>(
    () => computeMonthlyRevenueSeries(state.bookings, state.expenses ?? []),
    [state.bookings, state.expenses]
  );

  // Today & Upcoming Shoots (max 5)
  const upcomingShoots = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.shootDate >= todayISO)
      .sort((a, b) => {
        if (a.shootDate !== b.shootDate) return a.shootDate.localeCompare(b.shootDate);
        return compareTimeSlots(a.shootTime, b.shootTime);
      })
      .slice(0, 5);
  }, [state.bookings, todayISO]);

  // Top 4 Pending Payments
  const pendingBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.balanceDuePaise > 0)
      .sort((a, b) => b.balanceDuePaise - a.balanceDuePaise)
      .slice(0, 4);
  }, [state.bookings]);

  // Top 4 Recent Families
  const recentCustomers = useMemo(() => {
    return [...state.customers]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }, [state.customers]);

  const primaryStroke = theme === 'dark' ? '#C49A6C' : '#A87C51';
  const expenseStroke = theme === 'dark' ? '#E57373' : '#C25B4E';
  const gridStroke = theme === 'dark' ? '#2E251F' : '#EAE4DE';
  const axisTickColor = theme === 'dark' ? '#A89B92' : '#6D6059';

  return (
    <div className="space-y-6">
      {/* Calm Greeting + Primary Actions */}
      <PageHeader
        title={getFriendlyGreeting()}
        subtitle={formatTodayFriendly()}
        actions={
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setExportOpen(true)}
              className="flex-1 sm:flex-initial"
            >
              <FileSpreadsheet className="w-4 h-4 text-[var(--primary)]" />
              Excel
            </Button>
            <Button
              size="lg"
              onClick={() => openNewBookingModal()}
              className="flex-[1.5] sm:flex-initial"
            >
              <Plus className="w-4 h-4" />
              New Booking
            </Button>
          </div>
        }
      />

      {/* Compact 4-Number Summary Strip */}
      <section aria-label="Studio summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card onClick={() => setActiveNav('bookings')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Today</span>
            <Clock className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {metrics.todayCount}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">
            {metrics.upcomingCount} upcoming
          </p>
        </Card>

        <Card onClick={() => setActiveNav('invoices')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Collected</span>
            <IndianRupee className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none truncate">
            {formatINR(metrics.totalRevenuePaise)}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">Total revenue</p>
        </Card>

        <Card
          onClick={() => setActiveNav('payments')}
          className={`p-4 sm:p-5 ${
            metrics.pendingBalancePaise > 0
              ? 'border-[var(--warning)]/35 bg-[var(--warning-bg)]/35'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Pending</span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${
                metrics.pendingBalancePaise > 0 ? 'text-[var(--warning)]' : 'text-[var(--success)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-xl sm:text-3xl tabular-nums mt-2 leading-none truncate ${
              metrics.pendingBalancePaise > 0 ? 'text-[var(--warning)]' : 'text-[var(--fg)]'
            }`}
          >
            {formatINR(metrics.pendingBalancePaise)}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">
            {metrics.pendingBookingsCount > 0
              ? `${metrics.pendingBookingsCount} unpaid`
              : 'All paid'}
          </p>
        </Card>

        <Card onClick={() => setActiveNav('expenses')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Net Profit</span>
            <TrendingUp
              className={`w-4 h-4 shrink-0 ${
                metrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-xl sm:text-3xl tabular-nums mt-2 leading-none truncate ${
              metrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
            }`}
          >
            {metrics.netProfitPaise < 0 ? '−' : ''}
            {formatINR(Math.abs(metrics.netProfitPaise))}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5 truncate tabular-nums">
            Expenses {formatINR(metrics.totalPaidExpensesPaise)}
          </p>
        </Card>
      </section>

      {/* Calm Photo Delivery & Editor Reminder Strip */}
      {(metrics.overdueEditingCount > 0 ||
        metrics.dueTodayEditingCount > 0 ||
        metrics.unreadAdminAlerts > 0 ||
        metrics.activeEditingCount > 0) && (
        <Card
          onClick={() => setActiveNav('editor')}
          className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            metrics.overdueEditingCount > 0
              ? 'border-[var(--danger)]/40 bg-[var(--danger-bg)]/45'
              : metrics.dueTodayEditingCount > 0
                ? 'border-[var(--warning)]/40 bg-[var(--warning-bg)]/45'
                : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                metrics.overdueEditingCount > 0
                  ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                  : 'bg-[var(--primary)]/12 text-[var(--primary)]'
              }`}
            >
              {metrics.overdueEditingCount > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--fg)]">
                {metrics.overdueEditingCount > 0
                  ? `${metrics.overdueEditingCount} Photo Delivery Task${metrics.overdueEditingCount === 1 ? '' : 's'} Overdue`
                  : metrics.dueTodayEditingCount > 0
                    ? `${metrics.dueTodayEditingCount} Photo Delivery Due Today (Day 3)`
                    : `${metrics.activeEditingCount} Photo Editing Task${metrics.activeEditingCount === 1 ? '' : 's'} in Queue`}
              </div>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Monitor Editor progress, Google Drive uploads, and automatic 3-day delivery reminders.
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" className="shrink-0 self-start sm:self-center">
            Open Editor Tab
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Button>
        </Card>
      )}

      {/* Action-First Row: Today & Upcoming Shoots + Needs Payment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-heading text-xl text-[var(--fg)]">Today &amp; Upcoming</h2>
            <button
              type="button"
              onClick={() => setActiveNav('bookings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer"
            >
              All bookings
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingShoots.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[var(--fg-muted)]">No upcoming shoots scheduled yet.</p>
              <Button variant="secondary" size="sm" onClick={() => openNewBookingModal()}>
                <Plus className="w-3.5 h-3.5" />
                Add Shoot
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {upcomingShoots.map((booking) => {
                const customer = customerMap.get(booking.customerId);
                const hospital = hospitalMap.get(booking.hospitalId);
                const bookingInvoice = invoiceByBookingMap.get(booking.id);
                const isToday = booking.shootDate === todayISO;

                return (
                  <div
                    key={booking.id}
                    onClick={() => openEditBookingModal(booking.id)}
                    className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {booking.babyPhotoUrl || customer?.babyPhotoUrl ? (
                        <img
                          src={booking.babyPhotoUrl || customer?.babyPhotoUrl}
                          alt={booking.babyName || customer?.name || 'Baby'}
                          className="h-10 w-10 rounded-full object-cover border border-[var(--border)] shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center shrink-0">
                          {getInitials(booking.babyName || customer?.name || 'T')}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--fg)] truncate">
                          {customer?.name || 'Customer'}
                          {booking.babyName && (
                            <span className="text-[var(--primary)] font-normal">
                              {' '}
                              · {booking.babyName}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                          {hospital?.name || bookingInvoice?.snapshot.hospitalName || 'Hospital'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-xs font-medium ${
                            isToday ? 'text-[var(--primary)]' : 'text-[var(--fg)]'
                          }`}
                        >
                          {isToday ? 'Today' : formatDateDisplay(booking.shootDate)}
                        </div>
                        <div className="text-[11px] text-[var(--fg-subtle)]">
                          {booking.shootTime}
                        </div>
                      </div>

                      <button
                        type="button"
                        title="Send WhatsApp reminder"
                        aria-label={`Send WhatsApp reminder to ${customer?.name || 'customer'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openWhatsAppComposer({
                            bookingId: booking.id,
                            customerId: booking.customerId,
                            eventKey: 'shoot_reminder',
                          });
                        }}
                        className="h-9 w-9 rounded-full bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] hover:bg-[var(--whatsapp)] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Pending Payments */}
        <Card className="lg:col-span-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-heading text-xl text-[var(--fg)]">Pending Payments</h2>
            <button
              type="button"
              onClick={() => setActiveNav('payments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer"
            >
              See all
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingBookings.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--fg-muted)]">
              All customer payments are settled.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {pendingBookings.map((booking) => {
                const customer = customerMap.get(booking.customerId);
                const invoice = invoiceByBookingMap.get(booking.id);

                return (
                  <div
                    key={booking.id}
                    onClick={() =>
                      invoice ? openInvoicePreview(invoice.id) : setActiveNav('payments')
                    }
                    className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--fg)] truncate">
                        {customer?.name || 'Customer'}
                      </div>
                      <div className="text-xs text-[var(--fg-subtle)] tabular-nums mt-0.5">
                        {booking.bookingCode}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-semibold text-[var(--warning)] tabular-nums">
                        {formatINR(booking.balanceDuePaise)}
                      </span>
                      <button
                        type="button"
                        title="Send payment reminder"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWhatsAppComposer({
                            bookingId: booking.id,
                            customerId: booking.customerId,
                            eventKey: 'payment_reminder',
                          });
                        }}
                        className="h-8 px-2.5 rounded-lg bg-[var(--secondary)] text-xs font-medium text-[var(--fg)] hover:bg-[var(--muted)] cursor-pointer"
                      >
                        Remind
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Secondary Row: Collapsible Monthly Trend + Recent Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7 p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setChartExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div>
              <h2 className="font-heading text-lg sm:text-xl text-[var(--fg)]">
                Revenue vs. Expenses
              </h2>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">Last 6 months overview</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-[11px] text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryStroke }} />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: expenseStroke }} />
                  Expenses
                </span>
              </div>
              <span className="h-8 w-8 rounded-full bg-[var(--secondary)] text-[var(--fg-muted)] flex items-center justify-center">
                {chartExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </div>
          </button>

          {chartExpanded && (
            <div className="h-52 w-full min-w-0 mt-5">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyChartData}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="totwayRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={primaryStroke} stopOpacity={0.26} />
                      <stop offset="95%" stopColor={primaryStroke} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="totwayExpenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={expenseStroke} stopOpacity={0.18} />
                      <stop offset="95%" stopColor={expenseStroke} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const point = payload[0]?.payload as MonthlyChartPoint | undefined;
                      if (!point) return null;
                      return (
                        <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-lg px-3.5 py-2.5 text-xs space-y-1 tabular-nums">
                          <div className="font-medium text-[var(--fg)]">
                            {label} · {point.shoots} shoot{point.shoots === 1 ? '' : 's'}
                          </div>
                          <div className="text-[var(--primary)] font-semibold">
                            Revenue: {formatINR(point.collectedPaise)}
                          </div>
                          <div style={{ color: expenseStroke }} className="font-medium">
                            Expenses: {formatINR(point.expensesPaise)}
                          </div>
                          <div
                            className={`pt-1 border-t border-[var(--border-subtle)] font-semibold ${
                              point.netProfitPaise >= 0
                                ? 'text-[var(--success)]'
                                : 'text-[var(--danger)]'
                            }`}
                          >
                            Net: {point.netProfitPaise < 0 ? '−' : ''}
                            {formatINR(Math.abs(point.netProfitPaise))}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="collectedRupees"
                    stroke={primaryStroke}
                    strokeWidth={2.25}
                    fill="url(#totwayRevenueFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expensesRupees"
                    stroke={expenseStroke}
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    fill="url(#totwayExpenseFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Recent Customers */}
        <Card className="lg:col-span-5 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-heading text-lg sm:text-xl text-[var(--fg)]">Recent Customers</h2>
            <button
              type="button"
              onClick={() => setActiveNav('customers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer"
            >
              View all
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentCustomers.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--fg-muted)]">
              No customers added yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentCustomers.map((customer) => {
                const hospital = customer.primaryHospitalId
                  ? hospitalMap.get(customer.primaryHospitalId)
                  : undefined;

                return (
                  <div
                    key={customer.id}
                    onClick={() => setActiveNav('customers')}
                    className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxCustomer({ customer, hospitalName: hospital?.name });
                        }}
                        aria-label={`View ${customer.name} photo`}
                        className="shrink-0 rounded-full cursor-pointer"
                      >
                        {customer.babyPhotoUrl ? (
                          <img
                            src={customer.babyPhotoUrl}
                            alt={customer.babyName || customer.name}
                            className="h-9 w-9 rounded-full object-cover border border-[var(--border)]"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center">
                            {getInitials(customer.name)}
                          </div>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--fg)] truncate">
                          {customer.name}
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] truncate">
                          {customer.babyName || hospital?.name || customer.whatsappNumber}
                        </div>
                      </div>
                    </div>

                    <ArrowUpRight className="w-4 h-4 text-[var(--fg-subtle)] shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <ExcelExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <ProfilePhotoLightbox
        customer={lightboxCustomer?.customer ?? null}
        hospitalName={lightboxCustomer?.hospitalName}
        onClose={() => setLightboxCustomer(null)}
        onOpenProfile={() => setActiveNav('customers')}
        onOpenWhatsApp={(id) =>
          openWhatsAppComposer({ customerId: id, eventKey: 'booking_confirmation' })
        }
        onNewBooking={(c) => openNewBookingModal({ customerId: c.id })}
      />
    </div>
  );
};
