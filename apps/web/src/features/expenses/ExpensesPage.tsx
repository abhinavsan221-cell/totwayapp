import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  FileImage,
  IndianRupee,
  Plus,
  Receipt,
  Repeat,
  Search,
  Tag,
  Trash2,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  type ExpenseStatus,
  type PaymentMethod,
  type StudioExpense,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import {
  getAllExpenseCategories,
  getRecurringCandidatesForMonth,
} from '../../store/studioLogic';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Switch,
  Textarea,
} from '../../components/ui/Primitives';
import { BabyPhotoUploader } from '../../components/shared/BabyPhotoUploader';
import {
  downloadExpensesExcelReport,
  getAvailableReportYears,
  MONTH_NAMES,
} from '../../utils/exportExcel';
import {
  formatDateDisplay,
  getTodayISO,
  PAYMENT_METHOD_LABELS,
} from '../../utils/formatters';

type StatusFilter = 'all' | 'paid' | 'pending' | 'recurring';

const METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
];

export const ExpensesPage: React.FC = () => {
  const {
    state,
    notify,
    expenseSalaryPreset,
    upsertExpense,
    markExpensePaid,
    deleteExpense,
    repeatRecurringExpenses,
    addExpenseCategory,
    deleteExpenseCategory,
  } = useStudio();

  const todayISO = getTodayISO();
  const currentMonthStr = todayISO.slice(0, 7);

  const allCategories = useMemo(
    () => getAllExpenseCategories(state.settings),
    [state.settings]
  );
  const availableYears = useMemo(() => getAvailableReportYears(state), [state]);

  // Period & list filters
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Expense Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<StudioExpense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayISO);
  const [categoryId, setCategoryId] = useState('staff_salaries');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [status, setStatus] = useState<ExpenseStatus>('paid');
  const [isRecurringMonthly, setIsRecurringMonthly] = useState(false);
  const [staffId, setStaffId] = useState('');
  const [billingMonth, setBillingMonth] = useState(currentMonthStr);
  const [vendorName, setVendorName] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [receiptPhotoUrl, setReceiptPhotoUrl] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Inline quick add custom category
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatError, setQuickCatError] = useState<string | null>(null);

  // Manage Custom Categories Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatErr, setNewCatErr] = useState<string | null>(null);

  // Repeat Monthly Bills Modal
  const [repeatModalOpen, setRepeatModalOpen] = useState(false);
  const [repeatMonth, setRepeatMonth] = useState(currentMonthStr);
  const [repeatStatus, setRepeatStatus] = useState<ExpenseStatus>('pending');
  const [repeatSelection, setRepeatSelection] = useState<Record<string, boolean>>({});
  const [repeatAmounts, setRepeatAmounts] = useState<Record<string, string>>({});

  // Receipt lightbox
  const [receiptPreview, setReceiptPreview] = useState<{
    photoUrl: string;
    title: string;
    subtitle: string;
  } | null>(null);

  // Quick delete confirmation in desktop/mobile list
  const [confirmRowDeleteId, setConfirmRowDeleteId] = useState<string | null>(null);

  const lastHandledSalarySeq = useRef(0);

  const openAddModal = (presetStaffId?: string) => {
    const matchedStaff = presetStaffId
      ? state.staff.find((s) => s.id === presetStaffId)
      : undefined;
    setEditingExpense(null);
    setConfirmDelete(false);
    setCategoryId(matchedStaff ? 'staff_salaries' : 'studio_rent');
    setTitle(matchedStaff ? `${matchedStaff.name} — Monthly Salary` : '');
    setAmountRupees('');
    setExpenseDate(todayISO);
    setPaymentMethod(matchedStaff ? 'bank_transfer' : 'upi');
    setStatus('paid');
    setIsRecurringMonthly(Boolean(matchedStaff));
    setStaffId(matchedStaff?.id || '');
    setBillingMonth(currentMonthStr);
    setVendorName('');
    setReferenceNo('');
    setReceiptPhotoUrl(undefined);
    setNotes('');
    setFormError(null);
    setShowQuickCat(false);
    setQuickCatName('');
    setQuickCatError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (expenseSalaryPreset && expenseSalaryPreset.seq !== lastHandledSalarySeq.current) {
      lastHandledSalarySeq.current = expenseSalaryPreset.seq;
      openAddModal(expenseSalaryPreset.staffId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenseSalaryPreset?.seq]);

  const openEditModal = (exp: StudioExpense) => {
    setEditingExpense(exp);
    setConfirmDelete(false);
    setTitle(exp.title);
    setAmountRupees(String(paiseToRupees(exp.amountPaise)));
    setExpenseDate(exp.expenseDate);
    setCategoryId(exp.categoryId);
    setPaymentMethod(exp.paymentMethod);
    setStatus(exp.status);
    setIsRecurringMonthly(exp.isRecurringMonthly);
    setStaffId(exp.staffId || '');
    setBillingMonth(exp.billingMonth || exp.expenseDate.slice(0, 7));
    setVendorName(exp.vendorName || '');
    setReferenceNo(exp.referenceNo || '');
    setReceiptPhotoUrl(exp.receiptPhotoUrl);
    setNotes(exp.notes || '');
    setFormError(null);
    setShowQuickCat(false);
    setModalOpen(true);
  };

  // Recurring bills candidates for current month badge + modal
  const currentMonthPendingRecurringCount = useMemo(() => {
    return getRecurringCandidatesForMonth(state.expenses ?? [], currentMonthStr).filter(
      (c) => !c.alreadyLoggedInTarget
    ).length;
  }, [state.expenses, currentMonthStr]);

  const repeatCandidates = useMemo(
    () => getRecurringCandidatesForMonth(state.expenses ?? [], repeatMonth),
    [state.expenses, repeatMonth]
  );

  const openRepeatModal = () => {
    const targetM =
      selectedYear !== 'all' && selectedMonth !== 'all'
        ? `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`
        : currentMonthStr;
    setRepeatMonth(targetM);
    setRepeatStatus('pending');
    const cands = getRecurringCandidatesForMonth(state.expenses ?? [], targetM);
    const sel: Record<string, boolean> = {};
    const amts: Record<string, string> = {};
    for (const c of cands) {
      sel[c.sourceExpense.id] = !c.alreadyLoggedInTarget;
      amts[c.sourceExpense.id] = String(paiseToRupees(c.sourceExpense.amountPaise));
    }
    setRepeatSelection(sel);
    setRepeatAmounts(amts);
    setRepeatModalOpen(true);
  };

  useEffect(() => {
    if (!repeatModalOpen) return;
    const sel: Record<string, boolean> = {};
    const amts: Record<string, string> = {};
    for (const c of repeatCandidates) {
      sel[c.sourceExpense.id] = !c.alreadyLoggedInTarget;
      amts[c.sourceExpense.id] = String(paiseToRupees(c.sourceExpense.amountPaise));
    }
    setRepeatSelection(sel);
    setRepeatAmounts(amts);
  }, [repeatModalOpen, repeatCandidates]);

  // Period-filtered expenses & revenue (for Net Profit KPI!)
  const matchesPeriod = (isoDate: string) => {
    if (!isoDate || isoDate.length < 7) return false;
    const y = Number(isoDate.slice(0, 4));
    const m = Number(isoDate.slice(5, 7));
    if (selectedYear !== 'all' && y !== selectedYear) return false;
    if (selectedMonth !== 'all' && m !== selectedMonth) return false;
    return true;
  };

  const periodExpenses = useMemo(
    () => (state.expenses ?? []).filter((e) => matchesPeriod(e.expenseDate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.expenses, selectedYear, selectedMonth]
  );

  const periodMetrics = useMemo(() => {
    const paidPaise = periodExpenses
      .filter((e) => e.status === 'paid')
      .reduce((s, e) => s + e.amountPaise, 0);
    const pendingList = periodExpenses.filter((e) => e.status === 'pending');
    const pendingPaise = pendingList.reduce((s, e) => s + e.amountPaise, 0);
    const salariesList = periodExpenses.filter(
      (e) => e.categoryId === 'staff_salaries' || Boolean(e.staffId)
    );
    const salariesPaise = salariesList.reduce((s, e) => s + e.amountPaise, 0);
    const collectedRevenuePaise = state.bookings
      .filter((b) => b.status !== 'cancelled' && matchesPeriod(b.shootDate))
      .reduce((s, b) => s + b.amountPaidPaise, 0);
    const netProfitPaise = collectedRevenuePaise - paidPaise;

    return {
      paidPaise,
      paidCount: periodExpenses.filter((e) => e.status === 'paid').length,
      pendingPaise,
      pendingCount: pendingList.length,
      salariesPaise,
      salariesCount: salariesList.length,
      collectedRevenuePaise,
      netProfitPaise,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodExpenses, state.bookings, selectedYear, selectedMonth]);

  // Category breakdown for selected period
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { id: string; label: string; totalPaise: number; count: number }>();
    let grandTotal = 0;
    for (const e of periodExpenses) {
      grandTotal += e.amountPaise;
      const cur = map.get(e.categoryId) ?? {
        id: e.categoryId,
        label: e.categoryLabel,
        totalPaise: 0,
        count: 0,
      };
      cur.totalPaise += e.amountPaise;
      cur.count += 1;
      map.set(e.categoryId, cur);
    }
    return {
      grandTotal,
      items: Array.from(map.values())
        .sort((a, b) => b.totalPaise - a.totalPaise)
        .slice(0, 6),
    };
  }, [periodExpenses]);

  const statusCounts = useMemo(
    () => ({
      all: periodExpenses.length,
      paid: periodExpenses.filter((e) => e.status === 'paid').length,
      pending: periodExpenses.filter((e) => e.status === 'pending').length,
      recurring: periodExpenses.filter((e) => e.isRecurringMonthly).length,
    }),
    [periodExpenses]
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodExpenses
      .filter((e) => {
        if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) return false;
        if (statusFilter === 'paid' && e.status !== 'paid') return false;
        if (statusFilter === 'pending' && e.status !== 'pending') return false;
        if (statusFilter === 'recurring' && !e.isRecurringMonthly) return false;
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.categoryLabel.toLowerCase().includes(q) ||
          (e.staffName?.toLowerCase().includes(q) ?? false) ||
          (e.vendorName?.toLowerCase().includes(q) ?? false) ||
          (e.referenceNo?.toLowerCase().includes(q) ?? false) ||
          (e.notes?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }, [periodExpenses, categoryFilter, statusFilter, searchQuery]);

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = Number(amountRupees);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError('Please enter a valid expense amount greater than ₹0.');
      return;
    }
    const res = upsertExpense({
      id: editingExpense?.id,
      title,
      categoryId,
      amountPaise: rupeesToPaise(parsed),
      expenseDate,
      paymentMethod,
      status,
      isRecurringMonthly,
      staffId: categoryId === 'staff_salaries' ? staffId || undefined : undefined,
      billingMonth:
        categoryId === 'staff_salaries' || isRecurringMonthly
          ? billingMonth || expenseDate.slice(0, 7)
          : undefined,
      vendorName: vendorName.trim() || undefined,
      referenceNo: referenceNo.trim() || undefined,
      receiptPhotoUrl,
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not save expense.');
      return;
    }
    setModalOpen(false);
  };

  const handleQuickAddCategory = () => {
    setQuickCatError(null);
    const res = addExpenseCategory(quickCatName);
    if (!res.ok || !res.category) {
      setQuickCatError(res.error || 'Could not add category.');
      return;
    }
    setCategoryId(res.category.id);
    setQuickCatName('');
    setShowQuickCat(false);
  };

  const handleManageAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setNewCatErr(null);
    const res = addExpenseCategory(newCatLabel);
    if (!res.ok) {
      setNewCatErr(res.error || 'Could not add category.');
      return;
    }
    setNewCatLabel('');
  };

  const handleConfirmRepeat = () => {
    const itemsToLog = repeatCandidates
      .filter((c) => !c.alreadyLoggedInTarget && repeatSelection[c.sourceExpense.id])
      .map((c) => ({
        sourceExpenseId: c.sourceExpense.id,
        amountPaise: rupeesToPaise(Number(repeatAmounts[c.sourceExpense.id]) || 0),
      }))
      .filter((item) => item.amountPaise > 0);

    if (itemsToLog.length === 0) {
      setRepeatModalOpen(false);
      return;
    }
    repeatRecurringExpenses(itemsToLog, repeatMonth, repeatStatus);
    setRepeatModalOpen(false);
  };

  const handleDownloadExpensesExcel = () => {
    const { filename, expensesExported } = downloadExpensesExcelReport(state, {
      year: selectedYear,
      month: selectedMonth,
    });
    notify(
      'Expenses Excel downloaded',
      `${filename} (${expensesExported} expense${expensesExported === 1 ? '' : 's'} across 4 sheets)`
    );
  };

  const selectedRepeatCount = repeatCandidates.filter(
    (c) => !c.alreadyLoggedInTarget && repeatSelection[c.sourceExpense.id]
  ).length;

  const periodLabel =
    selectedYear === 'all' && selectedMonth === 'all'
      ? 'All Time'
      : `${selectedMonth === 'all' ? 'All Months' : MONTH_NAMES[selectedMonth - 1]} ${
          selectedYear === 'all' ? 'All Years' : selectedYear
        }`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        subtitle="Track staff salaries, studio rent, props, gear, albums & every business cost."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="md" onClick={handleDownloadExpensesExcel}>
              <Download className="w-4 h-4 text-[var(--primary)]" />
              Download Excel
            </Button>
            <Button variant="outline" size="md" onClick={openRepeatModal}>
              <Repeat className="w-4 h-4 text-[var(--primary)]" />
              Repeat Monthly
              {currentMonthPendingRecurringCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] text-[10px] font-semibold tabular-nums">
                  {currentMonthPendingRecurringCount}
                </span>
              )}
            </Button>
            <Button size="md" onClick={() => openAddModal()}>
              <Plus className="w-4 h-4" />
              Add Expense
            </Button>
          </div>
        }
      />

      {/* Year & Month Period Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Filter by year"
            value={String(selectedYear)}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedYear(v === 'all' ? 'all' : Number(v));
            }}
            className="w-36"
          >
            <option value="all">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by month"
            value={String(selectedMonth)}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedMonth(v === 'all' ? 'all' : Number(v));
            }}
            className="w-40"
          >
            <option value="all">All Months</option>
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-48"
          >
            <option value="all">All Categories</option>
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>

        <button
          type="button"
          onClick={() => setCatModalOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer px-1"
        >
          <Tag className="w-3.5 h-3.5" />
          Manage Categories
        </button>
      </div>

      {/* 4 Clean KPI Cards */}
      <section aria-label="Expense summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Paid Expenses</span>
            <Receipt className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2.5 leading-none truncate">
            {formatINR(periodMetrics.paidPaise)}
          </div>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-2">
            {periodMetrics.paidCount} paid · {periodLabel}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Staff Salaries</span>
            <User className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2.5 leading-none truncate">
            {formatINR(periodMetrics.salariesPaise)}
          </div>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-2">
            {periodMetrics.salariesCount} payroll entr{periodMetrics.salariesCount === 1 ? 'y' : 'ies'}
          </p>
        </Card>

        <Card
          className={`p-4 sm:p-5 ${
            periodMetrics.pendingPaise > 0
              ? 'border-[var(--warning)]/40 bg-[var(--warning-bg)]/40'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Pending Bills</span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${
                periodMetrics.pendingPaise > 0 ? 'text-[var(--warning)]' : 'text-[var(--success)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-xl sm:text-3xl tabular-nums mt-2.5 leading-none truncate ${
              periodMetrics.pendingPaise > 0 ? 'text-[var(--warning)]' : 'text-[var(--fg)]'
            }`}
          >
            {formatINR(periodMetrics.pendingPaise)}
          </div>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-2">
            {periodMetrics.pendingCount > 0
              ? `${periodMetrics.pendingCount} unpaid bill${
                  periodMetrics.pendingCount === 1 ? '' : 's'
                }`
              : 'All bills settled'}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Net Profit</span>
            <TrendingUp
              className={`w-4 h-4 shrink-0 ${
                periodMetrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-xl sm:text-3xl tabular-nums mt-2.5 leading-none truncate ${
              periodMetrics.netProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
            }`}
          >
            {periodMetrics.netProfitPaise < 0 ? '−' : ''}
            {formatINR(Math.abs(periodMetrics.netProfitPaise))}
          </div>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-2 truncate tabular-nums">
            Collected {formatINR(periodMetrics.collectedRevenuePaise)}
          </p>
        </Card>
      </section>

      {/* Top Spending Categories Bar Strip */}
      {categoryBreakdown.items.length > 0 && (
        <Card className="p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg text-[var(--fg)]">Spending by Category</h2>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
              >
                Clear category filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryBreakdown.items.map((item) => {
              const pct =
                categoryBreakdown.grandTotal > 0
                  ? Math.round((item.totalPaise / categoryBreakdown.grandTotal) * 100)
                  : 0;
              const isSelected = categoryFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setCategoryFilter((prev) => (prev === item.id ? 'all' : item.id))
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[var(--primary)]/10 border-[var(--primary)]'
                      : 'bg-[var(--secondary)]/45 border-[var(--border-subtle)] hover:border-[var(--primary)]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--fg)] truncate">{item.label}</span>
                    <span className="font-semibold text-[var(--fg)] tabular-nums shrink-0">
                      {formatINR(item.totalPaise)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--fg-subtle)] tabular-nums">
                    <span>
                      {item.count} item{item.count === 1 ? '' : 's'}
                    </span>
                    <span>{pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Status Pills + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {(
            [
              { key: 'all' as const, label: 'All', count: statusCounts.all },
              { key: 'paid' as const, label: 'Paid', count: statusCounts.paid },
              { key: 'pending' as const, label: 'Pending', count: statusCounts.pending },
              { key: 'recurring' as const, label: 'Recurring', count: statusCounts.recurring },
            ]
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'opacity-85' : 'text-[var(--fg-subtle)]'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expense, staff, vendor..."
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

      {/* Expense Ledger */}
      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Wallet className="w-5 h-5" />}
          title="No expenses found"
          description="Log staff salaries, studio rent, props, gear, travel, or any bill to track your true studio net profit."
          action={
            <Button onClick={() => openAddModal()}>
              <Plus className="w-4 h-4" />
              Add Expense
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden lg:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--secondary)]/45 text-[11px] font-medium uppercase tracking-wider text-[var(--fg-muted)]">
                    <th className="py-3.5 px-5">Date</th>
                    <th className="py-3.5 px-4">Expense &amp; Details</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Method</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr
                      key={exp.id}
                      className="hover:bg-[var(--secondary)]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-[var(--fg-muted)] tabular-nums">
                        {formatDateDisplay(exp.expenseDate)}
                      </td>

                      <td className="py-3.5 px-4 max-w-[300px]">
                        <div className="font-medium text-[var(--fg)] truncate">{exp.title}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-subtle)] mt-0.5">
                          {exp.staffName && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] text-[10px] font-medium">
                              <User className="w-2.5 h-2.5" />
                              {exp.staffName}
                              {exp.billingMonth ? ` · ${exp.billingMonth}` : ''}
                            </span>
                          )}
                          {!exp.staffName && exp.vendorName && (
                            <span className="truncate">{exp.vendorName}</span>
                          )}
                          {exp.isRecurringMonthly && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--secondary)] text-[10px] font-medium text-[var(--fg-muted)]">
                              <Repeat className="w-2.5 h-2.5" />
                              Monthly
                            </span>
                          )}
                          {exp.referenceNo && (
                            <span className="tabular-nums">Ref: {exp.referenceNo}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge tone="neutral">{exp.categoryLabel}</Badge>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[var(--fg-muted)]">
                        {PAYMENT_METHOD_LABELS[exp.paymentMethod]}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {exp.status === 'paid' ? (
                          <Badge tone="success">Paid</Badge>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <Badge tone="warning">Pending</Badge>
                            <button
                              type="button"
                              onClick={() => markExpensePaid(exp.id)}
                              className="px-2 py-0.5 rounded-lg bg-[var(--success-bg)] text-[var(--success)] hover:opacity-90 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Mark Paid
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-[var(--fg)] tabular-nums">
                        {formatINR(exp.amountPaise)}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {exp.receiptPhotoUrl && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="View receipt photo"
                              onClick={() =>
                                setReceiptPreview({
                                  photoUrl: exp.receiptPhotoUrl!,
                                  title: exp.title,
                                  subtitle: `${formatDateDisplay(exp.expenseDate)} · ${formatINR(exp.amountPaise)}`,
                                })
                              }
                            >
                              <FileImage className="w-3.5 h-3.5 text-[var(--primary)]" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Edit expense"
                            onClick={() => openEditModal(exp)}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                          {confirmRowDeleteId === exp.id ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                deleteExpense(exp.id);
                                setConfirmRowDeleteId(null);
                              }}
                            >
                              Delete
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Delete expense"
                              onClick={() => setConfirmRowDeleteId(exp.id)}
                              className="text-[var(--danger)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {filteredExpenses.map((exp) => (
              <Card key={exp.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-medium text-sm text-[var(--fg)]">{exp.title}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                      <span className="tabular-nums">{formatDateDisplay(exp.expenseDate)}</span>
                      <span>·</span>
                      <span>{PAYMENT_METHOD_LABELS[exp.paymentMethod]}</span>
                      {exp.isRecurringMonthly && (
                        <Badge tone="neutral" className="text-[10px]">
                          Monthly
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-base text-[var(--fg)] tabular-nums">
                      {formatINR(exp.amountPaise)}
                    </div>
                    <div className="mt-1">
                      <Badge tone={exp.status === 'paid' ? 'success' : 'warning'}>
                        {exp.status === 'paid' ? 'Paid' : 'Pending'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{exp.categoryLabel}</Badge>
                  {exp.staffName && (
                    <Badge tone="primary">
                      {exp.staffName}
                      {exp.billingMonth ? ` · ${exp.billingMonth}` : ''}
                    </Badge>
                  )}
                  {!exp.staffName && exp.vendorName && (
                    <span className="text-xs text-[var(--fg-muted)]">{exp.vendorName}</span>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {exp.status === 'pending' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => markExpensePaid(exp.id)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />
                        Mark Paid
                      </Button>
                    )}
                    {exp.receiptPhotoUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setReceiptPreview({
                            photoUrl: exp.receiptPhotoUrl!,
                            title: exp.title,
                            subtitle: `${formatDateDisplay(exp.expenseDate)} · ${formatINR(exp.amountPaise)}`,
                          })
                        }
                      >
                        <FileImage className="w-3.5 h-3.5 text-[var(--primary)]" />
                        Receipt
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => openEditModal(exp)}>
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                    {confirmRowDeleteId === exp.id ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          deleteExpense(exp.id);
                          setConfirmRowDeleteId(null);
                        }}
                      >
                        Confirm
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmRowDeleteId(exp.id)}
                        className="text-[var(--danger)]"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Studio Expense'}
        subtitle="Record salaries, rent, props, gear, printing, travel, or any custom studio cost."
        size="lg"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div>
              {editingExpense &&
                (confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteExpense(editingExpense.id);
                        setModalOpen(false);
                      }}
                    >
                      Confirm Delete
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </Button>
                ))}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="studio-expense-form">
                <Check className="w-4 h-4" />
                {editingExpense ? 'Save Changes' : 'Save Expense'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="studio-expense-form" onSubmit={handleSaveExpense} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {formError}
            </div>
          )}

          {/* Category + Quick Add Category */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium tracking-wide text-[var(--fg-muted)]">
                Expense Category <span className="text-[var(--danger)]">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowQuickCat((v) => !v);
                  setQuickCatError(null);
                }}
                className="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
              >
                {showQuickCat ? 'Cancel new category' : '+ Add custom category'}
              </button>
            </div>

            <Select
              value={categoryId}
              onChange={(e) => {
                const nextCat = e.target.value;
                setCategoryId(nextCat);
                if (nextCat === 'staff_salaries') {
                  setIsRecurringMonthly(true);
                }
              }}
            >
              {allCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </Select>

            {showQuickCat && (
              <div className="p-3 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-2">
                <div className="flex gap-2">
                  <Input
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                    placeholder="e.g. Studio Sanitation, Insurance..."
                    className="flex-1"
                  />
                  <Button type="button" size="sm" onClick={handleQuickAddCategory}>
                    Add
                  </Button>
                </div>
                {quickCatError && (
                  <p className="text-xs text-[var(--danger)]">{quickCatError}</p>
                )}
              </div>
            )}
          </div>

          {/* Staff Salary Link Fields */}
          {categoryId === 'staff_salaries' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)]">
              <Field label="Staff Member (Optional)">
                <Select
                  value={staffId}
                  onChange={(e) => {
                    const nextStaffId = e.target.value;
                    setStaffId(nextStaffId);
                    const member = state.staff.find((s) => s.id === nextStaffId);
                    if (member && !title.trim()) {
                      setTitle(`${member.name} — Monthly Salary`);
                    }
                  }}
                >
                  <option value="">General / Other Team Member</option>
                  {state.staff.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {!m.isActive ? '(Disabled)' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Salary Month">
                <Input
                  type="month"
                  value={billingMonth}
                  onChange={(e) => setBillingMonth(e.target.value)}
                />
              </Field>
            </div>
          )}

          <Field label="Expense Title / Description" required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                categoryId === 'staff_salaries'
                  ? 'e.g. Priya Nair — Monthly Salary'
                  : 'e.g. Studio Rent, Organic Wraps, Album Printing...'
              }
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Amount (₹)" required>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="number"
                  min="1"
                  step="any"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  placeholder="0"
                  className="pl-9 tabular-nums font-medium"
                  required
                />
              </div>
            </Field>

            <Field label="Expense Date" required>
              <Input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Payment Status">
              <div className="grid grid-cols-2 gap-2">
                {(['paid', 'pending'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`min-h-[42px] rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                      status === st
                        ? st === 'paid'
                          ? 'bg-[var(--success)] text-white border-[var(--success)]'
                          : 'bg-[var(--warning)] text-white border-[var(--warning)]'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)]'
                    }`}
                  >
                    {st === 'paid' ? 'Paid' : 'Pending Bill'}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Payment Method">
              <div className="grid grid-cols-4 gap-1.5">
                {METHOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaymentMethod(opt.value)}
                    className={`min-h-[42px] rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                      paymentMethod === opt.value
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--secondary)]/45 border border-[var(--border-subtle)]">
            <Switch
              checked={isRecurringMonthly}
              onChange={setIsRecurringMonthly}
              label="Recurring Monthly Expense"
              description="Tag fixed bills (Rent, Salaries, Wi-Fi, Adobe) so you can 1-tap copy them next month."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Vendor / Payee (Optional)">
              <Input
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. Canvera Prints, BESCOM..."
              />
            </Field>
            <Field label="Transaction / Bill Ref (Optional)">
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g. UPI / NEFT / Invoice No"
              />
            </Field>
          </div>

          <BabyPhotoUploader
            value={receiptPhotoUrl}
            onChange={setReceiptPhotoUrl}
            label="Receipt / Bill Photo (Optional)"
            helperText="Snap a bill photo or upload JPG/PNG — stored privately for your studio records."
            compact
          />

          <Field label="Notes (Optional)">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any details for tax or monthly review..."
            />
          </Field>
        </form>
      </Modal>

      {/* Repeat Monthly Recurring Bills Modal */}
      <Modal
        open={repeatModalOpen}
        onClose={() => setRepeatModalOpen(false)}
        title="Repeat Monthly Bills"
        subtitle="Quickly copy recurring expenses (Rent, Salaries, Subscriptions) into a month."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setRepeatModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmRepeat}
              disabled={selectedRepeatCount === 0}
            >
              <Repeat className="w-4 h-4" />
              Log {selectedRepeatCount} Monthly Bill{selectedRepeatCount === 1 ? '' : 's'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Target Month">
              <Input
                type="month"
                value={repeatMonth}
                onChange={(e) => setRepeatMonth(e.target.value)}
              />
            </Field>
            <Field label="Log New Entries As">
              <Select
                value={repeatStatus}
                onChange={(e) => setRepeatStatus(e.target.value as ExpenseStatus)}
              >
                <option value="pending">Pending (Mark Paid when settled)</option>
                <option value="paid">Already Paid</option>
              </Select>
            </Field>
          </div>

          {repeatCandidates.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--fg-muted)] rounded-2xl bg-[var(--secondary)]/45 border border-[var(--border)]">
              No recurring monthly expenses found from previous months yet. Mark rent, salaries, or
              subscriptions as <strong>Recurring Monthly</strong> when adding them.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              {repeatCandidates.map(({ sourceExpense, alreadyLoggedInTarget }) => {
                const checked = Boolean(repeatSelection[sourceExpense.id]);
                return (
                  <div
                    key={sourceExpense.id}
                    className={`p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      alreadyLoggedInTarget ? 'opacity-60 bg-[var(--secondary)]/30' : ''
                    }`}
                  >
                    <label className="flex items-start gap-3 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        disabled={alreadyLoggedInTarget}
                        checked={alreadyLoggedInTarget ? false : checked}
                        onChange={(e) =>
                          setRepeatSelection((prev) => ({
                            ...prev,
                            [sourceExpense.id]: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 rounded accent-[var(--primary)] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium text-[var(--fg)] truncate">
                            {sourceExpense.title}
                          </span>
                          {alreadyLoggedInTarget && (
                            <Badge tone="success" className="text-[10px]">
                              Already logged
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] mt-0.5">
                          {sourceExpense.categoryLabel}
                          {sourceExpense.staffName ? ` · ${sourceExpense.staffName}` : ''}
                        </div>
                      </div>
                    </label>

                    <div className="w-full sm:w-36 shrink-0">
                      <Input
                        type="number"
                        min="1"
                        step="any"
                        disabled={alreadyLoggedInTarget || !checked}
                        value={repeatAmounts[sourceExpense.id] ?? ''}
                        onChange={(e) =>
                          setRepeatAmounts((prev) => ({
                            ...prev,
                            [sourceExpense.id]: e.target.value,
                          }))
                        }
                        className="tabular-nums text-right"
                        aria-label={`Amount for ${sourceExpense.title}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Manage Custom Categories Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Expense Categories"
        subtitle="Built-in studio categories plus any custom categories you add."
        size="md"
        footer={<Button onClick={() => setCatModalOpen(false)}>Done</Button>}
      >
        <div className="space-y-4">
          <form onSubmit={handleManageAddCategory} className="space-y-2">
            <div className="flex gap-2">
              <Input
                value={newCatLabel}
                onChange={(e) => setNewCatLabel(e.target.value)}
                placeholder="Add custom category (e.g. Packaging, Tax Fees...)"
                className="flex-1"
              />
              <Button type="submit">
                <Plus className="w-4 h-4" />
                Add
              </Button>
            </div>
            {newCatErr && <p className="text-xs text-[var(--danger)]">{newCatErr}</p>}
          </form>

          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border)] bg-[var(--card)] max-h-72 overflow-y-auto">
            {allCategories.map((cat) => (
              <div
                key={cat.id}
                className="px-4 py-2.5 flex items-center justify-between gap-2 text-sm"
              >
                <span className="text-[var(--fg)]">{cat.label}</span>
                {cat.isBuiltIn ? (
                  <Badge tone="neutral" className="text-[10px]">
                    Built-in
                  </Badge>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteExpenseCategory(cat.id)}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Receipt Photo Lightbox Modal */}
      <Modal
        open={Boolean(receiptPreview)}
        onClose={() => setReceiptPreview(null)}
        title={receiptPreview?.title || 'Receipt Photo'}
        subtitle={receiptPreview?.subtitle}
        size="lg"
        footer={
          <div className="flex items-center gap-2">
            {receiptPreview?.photoUrl && (
              <a
                href={receiptPreview.photoUrl}
                download={`receipt-${Date.now()}.jpg`}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-sm font-medium bg-[var(--secondary)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors"
              >
                <Download className="w-4 h-4 text-[var(--primary)]" />
                Save Image
              </a>
            )}
            <Button onClick={() => setReceiptPreview(null)}>Close</Button>
          </div>
        }
      >
        {receiptPreview?.photoUrl && (
          <div className="rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--secondary)]/40 flex items-center justify-center max-h-[65vh]">
            <img
              src={receiptPreview.photoUrl}
              alt={receiptPreview.title}
              className="max-h-[65vh] w-auto object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
