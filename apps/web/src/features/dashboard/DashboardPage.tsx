import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  Clock,
  FileSpreadsheet,
  IndianRupee,
  MessageCircle,
  Plus,
  Receipt,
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
import { formatINR, type Customer } from '@totway/shared';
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

function formatTodayFriendly(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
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

  // 4 Core Studio KPIs
  const metrics = useMemo(() => {
    const activeBookings = state.bookings.filter((b) => b.status !== 'cancelled');
    const todayCount = activeBookings.filter((b) => b.shootDate === todayISO).length;
    const upcomingCount = activeBookings.filter((b) => b.shootDate > todayISO).length;
    const completedCount = activeBookings.filter((b) => b.status === 'completed').length;
    const totalRevenuePaise = activeBookings.reduce((sum, b) => sum + b.amountPaidPaise, 0);
    const pendingBalancePaise = activeBookings.reduce((sum, b) => sum + b.balanceDuePaise, 0);
    const pendingBookingsCount = activeBookings.filter((b) => b.balanceDuePaise > 0).length;
    const allExpenses = state.expenses ?? [];
    const totalPaidExpensesPaise = allExpenses
      .filter((e) => e.status === 'paid')
      .reduce((sum, e) => sum + e.amountPaise, 0);
    const pendingExpensesList = allExpenses.filter((e) => e.status === 'pending');
    const pendingExpensesPaise = pendingExpensesList.reduce((sum, e) => sum + e.amountPaise, 0);
    const netProfitPaise = totalRevenuePaise - totalPaidExpensesPaise;

    return {
      todayCount,
      upcomingCount,
      totalBookings: activeBookings.length,
      completedCount,
      totalCustomers: state.customers.length,
      totalRevenuePaise,
      pendingBalancePaise,
      pendingBookingsCount,
      totalPaidExpensesPaise,
      pendingExpensesPaise,
      pendingExpensesCount: pendingExpensesList.length,
      netProfitPaise,
    };
  }, [state.bookings, state.customers.length, state.expenses, todayISO]);

  // Last 6 Months Revenue vs. Paid Expenses Chart
  const monthlyChartData = useMemo<MonthlyChartPoint[]>(
    () => computeMonthlyRevenueSeries(state.bookings, state.expenses ?? []),
    [state.bookings, state.expenses]
  );

  // Max 4 Today & Upcoming Shoots
  const upcomingShoots = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.shootDate >= todayISO)
      .sort((a, b) => {
        if (a.shootDate !== b.shootDate) return a.shootDate.localeCompare(b.shootDate);
        return compareTimeSlots(a.shootTime, b.shootTime);
      })
      .slice(0, 4);
  }, [state.bookings, todayISO]);

  // Top 4 Unpaid Bookings
  const pendingBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.balanceDuePaise > 0)
      .sort((a, b) => b.balanceDuePaise - a.balanceDuePaise)
      .slice(0, 4);
  }, [state.bookings]);

  // Top 4 Recent Customers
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
    <div className="space-y-8">
      {/* Calm Greeting Header */}
      <PageHeader
        title="Welcome back"
        subtitle={formatTodayFriendly()}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="md" onClick={() => setExportOpen(true)}>
              <FileSpreadsheet className="w-4 h-4 text-[var(--primary)]" />
              Export Excel
            </Button>
            <Button size="lg" onClick={() => openNewBookingModal()}>
              <Plus className="w-4 h-4" />
              New Booking
            </Button>
          </div>
        }
      />

      {/* 4 Clean KPI Cards */}
      <section aria-label="Studio summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          onClick={() => setActiveNav('bookings')}
          className="p-5 flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Today&apos;s Shoots</span>
            <Clock className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-3xl text-[var(--fg)] tabular-nums mt-3 leading-none">
            {metrics.todayCount}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-2.5">
            {metrics.upcomingCount} upcoming
          </p>
        </Card>

        <Card
          onClick={() => setActiveNav('bookings')}
          className="p-5 flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Total Bookings</span>
            <Calendar className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-3xl text-[var(--fg)] tabular-nums mt-3 leading-none">
            {metrics.totalBookings}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-2.5 truncate">
            {metrics.completedCount} completed · {metrics.totalCustomers} customers
          </p>
        </Card>

        <Card
          onClick={() => setActiveNav('invoices')}
          className="p-5 flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Total Revenue</span>
            <IndianRupee className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-3 leading-none truncate">
            {formatINR(metrics.totalRevenuePaise)}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-2.5">Collected across shoots</p>
        </Card>

        <Card
          onClick={() => setActiveNav('payments')}
          className={`p-5 flex flex-col justify-between group ${
            metrics.pendingBalancePaise > 0
              ? 'border-[var(--warning)]/40 bg-[var(--warning-bg)]/45'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Pending Balance</span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${
                metrics.pendingBalancePaise > 0
                  ? 'text-[var(--warning)]'
                  : 'text-[var(--success)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-2xl sm:text-3xl tabular-nums mt-3 leading-none truncate ${
              metrics.pendingBalancePaise > 0 ? 'text-[var(--warning)]' : 'text-[var(--fg)]'
            }`}
          >
            {formatINR(metrics.pendingBalancePaise)}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-2.5">
            {metrics.pendingBookingsCount > 0
              ? `${metrics.pendingBookingsCount} booking${
                  metrics.pendingBookingsCount === 1 ? '' : 's'
                } due`
              : 'All balances settled'}
          </p>
        </Card>
      </section>

      {/* Studio Profit & Expenses Strip */}
      <section aria-label="Studio expenses and net profit" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card
          onClick={() => setActiveNav('expenses')}
          className="p-5 flex items-center justify-between gap-4 group"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)]">
              <Receipt className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Studio Expenses</span>
            </div>
            <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none truncate">
              {formatINR(metrics.totalPaidExpensesPaise)}
            </div>
            <p className="text-xs text-[var(--fg-subtle)] mt-2 tabular-nums">
              {metrics.pendingExpensesCount > 0
                ? `${formatINR(metrics.pendingExpensesPaise)} in ${metrics.pendingExpensesCount} pending bill${
                    metrics.pendingExpensesCount === 1 ? '' : 's'
                  }`
                : 'Salaries, rent, props & studio bills'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] shrink-0">
            Manage
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Card>

        <Card
          onClick={() => setActiveNav('expenses')}
          className="p-5 flex items-center justify-between gap-4 group"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)]">
              <TrendingUp
                className={`w-3.5 h-3.5 ${
                  metrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                }`}
              />
              <span>Net Profit</span>
            </div>
            <div
              className={`font-heading text-2xl sm:text-3xl tabular-nums mt-2 leading-none truncate ${
                metrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
              }`}
            >
              {metrics.netProfitPaise < 0 ? '−' : ''}
              {formatINR(Math.abs(metrics.netProfitPaise))}
            </div>
            <p className="text-xs text-[var(--fg-subtle)] mt-2">
              Collected revenue minus paid studio expenses
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] shrink-0">
            P&amp;L
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Card>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Monthly Revenue + Today & Upcoming Shoots */}
        <div className="lg:col-span-7 space-y-6">
          {/* Monthly Revenue vs Expenses Chart */}
          <Card className="p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <div>
                <h2 className="font-heading text-xl text-[var(--fg)]">Revenue vs. Expenses</h2>
                <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                  Collected payments compared with paid studio expenses (last 6 months)
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: primaryStroke }}
                  />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: expenseStroke }}
                  />
                  Expenses
                </span>
              </div>
            </div>

            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyChartData}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="totwayRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={primaryStroke} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={primaryStroke} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="totwayExpenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={expenseStroke} stopOpacity={0.2} />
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
                    strokeWidth={2.5}
                    fill="url(#totwayRevenueFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expensesRupees"
                    stroke={expenseStroke}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    fill="url(#totwayExpenseFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Today & Upcoming Shoots */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-heading text-xl text-[var(--fg)]">
                Today &amp; Upcoming Shoots
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('bookings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] transition-colors cursor-pointer"
              >
                View all
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingShoots.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[var(--fg-muted)]">No upcoming shoots scheduled yet.</p>
                <Button variant="secondary" size="sm" onClick={() => openNewBookingModal()}>
                  <Plus className="w-3.5 h-3.5" />
                  Schedule a Shoot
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
                          title="Send WhatsApp shoot reminder"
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
        </div>

        {/* Right Column: Pending Payments + Recent Customers */}
        <div className="lg:col-span-5 space-y-6">
          {/* Pending Payments */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-heading text-xl text-[var(--fg)]">Pending Payments</h2>
              <button
                type="button"
                onClick={() => setActiveNav('payments')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] transition-colors cursor-pointer"
              >
                View all
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingBookings.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--fg-muted)]">
                All customer payments are up to date.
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
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openWhatsAppComposer({
                              bookingId: booking.id,
                              customerId: booking.customerId,
                              eventKey: 'payment_reminder',
                            });
                          }}
                        >
                          Remind
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent Customers */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-heading text-xl text-[var(--fg)]">Recent Customers</h2>
              <button
                type="button"
                onClick={() => setActiveNav('customers')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] transition-colors cursor-pointer"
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
                {recentCustomers.map((cust) => {
                  const hospital = cust.primaryHospitalId
                    ? hospitalMap.get(cust.primaryHospitalId)
                    : undefined;

                  return (
                    <div
                      key={cust.id}
                      onClick={() => setActiveNav('customers')}
                      className="py-3.5 first:pt-1 last:pb-0 flex items-center gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxCustomer({
                            customer: cust,
                            hospitalName: hospital?.name,
                          });
                        }}
                        aria-label={`View ${cust.name} photo`}
                        className="rounded-full shrink-0 cursor-pointer ring-offset-2 ring-offset-[var(--card)] hover:ring-2 hover:ring-[var(--primary)] transition-all"
                      >
                        {cust.babyPhotoUrl ? (
                          <img
                            src={cust.babyPhotoUrl}
                            alt={cust.babyName || cust.name}
                            className="h-10 w-10 rounded-full object-cover border border-[var(--border)]"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center">
                            {getInitials(cust.name)}
                          </div>
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--fg)] truncate">
                          {cust.name}
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                          {hospital?.name ? `${hospital.name} · ` : ''}
                          <span className="tabular-nums">{cust.whatsappNumber}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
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
        onNewBooking={(cust) =>
          openNewBookingModal({
            customerId: cust.id,
            hospitalId: cust.primaryHospitalId,
          })
        }
      />
    </div>
  );
};
