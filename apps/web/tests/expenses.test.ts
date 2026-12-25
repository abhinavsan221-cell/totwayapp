import { describe, expect, it } from 'vitest';
import {
  createCleanTotwayState,
  createDemoTotwayState,
  DEFAULT_EXPENSE_CATEGORIES,
  paiseToRupees,
  rupeesToPaise,
  type DemoStoreState,
  type SessionUser,
} from '@totway/shared';
import { canAccessSection, canManageExpenses } from '../src/utils/permissions';
import {
  applyAddCustomExpenseCategory,
  applyDeleteCustomExpenseCategory,
  applyDeleteExpense,
  applyMarkExpensePaid,
  applyRepeatRecurringExpenses,
  applyUpsertExpense,
  computeMonthlyRevenueSeries,
  computeStaffActivity,
  getAllExpenseCategories,
  getRecurringCandidatesForMonth,
  migrateCachedStudioState,
} from '../src/store/studioLogic';
import {
  buildExpensesExcelDatasets,
  buildStudioExcelDatasets,
  computeMonthlyBreakdown,
} from '../src/utils/exportExcel';

const ADMIN_USER: SessionUser = {
  id: 'admin-1',
  email: 'admin@totwaystudios.com',
  name: 'Totway Studios Admin',
  role: 'admin',
  lastLoginAt: '2026-12-25T08:00:00Z',
};

const PRIYA_USER: SessionUser = {
  id: 'staff-priya',
  staffId: 'staff-priya',
  email: 'priya@totwaystudios.com',
  name: 'Priya Nair',
  role: 'staff',
  lastLoginAt: '2026-12-25T08:00:00Z',
};

describe('Expense Tracker RBAC (Strictly Admin-Only)', () => {
  it('blocks Staff from accessing expenses section and every expense mutation', () => {
    const demo = createDemoTotwayState();
    expect(canAccessSection(ADMIN_USER, 'expenses')).toBe(true);
    expect(canAccessSection(PRIYA_USER, 'expenses')).toBe(false);
    expect(canManageExpenses(ADMIN_USER)).toBe(true);
    expect(canManageExpenses(PRIYA_USER)).toBe(false);

    const addAttempt = applyUpsertExpense(
      demo,
      {
        title: 'Unauthorized Expense',
        categoryId: 'hospital_travel',
        amountPaise: rupeesToPaise(500),
        expenseDate: '2026-12-25',
        paymentMethod: 'cash',
        status: 'paid',
        isRecurringMonthly: false,
      },
      '2026-12-25T08:00:00Z',
      undefined,
      PRIYA_USER
    );
    expect(addAttempt.expense).toBeNull();
    expect(addAttempt.state).toBe(demo);

    const pendingExp = demo.expenses.find((e) => e.status === 'pending')!;
    expect(applyMarkExpensePaid(demo, pendingExp.id, '2026-12-25T08:00:00Z', PRIYA_USER)).toBe(
      demo
    );
    expect(applyDeleteExpense(demo, pendingExp.id, PRIYA_USER)).toBe(demo);
    expect(
      applyAddCustomExpenseCategory(demo, 'Staff Cat', PRIYA_USER).category
    ).toBeNull();
    expect(
      applyRepeatRecurringExpenses(
        demo,
        [{ sourceExpenseId: demo.expenses[0]!.id, amountPaise: 100000 }],
        '2027-01',
        'pending',
        '2026-12-25T08:00:00Z',
        undefined,
        PRIYA_USER
      ).created
    ).toEqual([]);
  });
});

describe('Expense CRUD, Custom Categories & Staff Salary Rollup', () => {
  it('creates, edits, marks paid, links staff salaries, manages custom categories, and updates Team Hub salary totals', () => {
    let state = createCleanTotwayState();
    state = {
      ...state,
      staff: createDemoTotwayState().staff,
    };

    expect(getAllExpenseCategories(state.settings)).toHaveLength(
      DEFAULT_EXPENSE_CATEGORIES.length
    );

    // Add custom category and reject duplicate
    const catRes = applyAddCustomExpenseCategory(state, 'Studio Sanitation', ADMIN_USER);
    expect(catRes.category).not.toBeNull();
    state = catRes.state;
    expect(
      applyAddCustomExpenseCategory(state, 'studio sanitation', ADMIN_USER).category
    ).toBeNull();
    expect(getAllExpenseCategories(state.settings).some((c) => c.label === 'Studio Sanitation')).toBe(
      true
    );

    // Reject zero/negative expense amounts
    expect(
      applyUpsertExpense(
        state,
        {
          title: 'Invalid',
          categoryId: 'studio_rent',
          amountPaise: 0,
          expenseDate: '2026-12-10',
          paymentMethod: 'upi',
          status: 'paid',
          isRecurringMonthly: false,
        },
        undefined,
        undefined,
        ADMIN_USER
      ).expense
    ).toBeNull();

    // Add Staff Salary linked to Priya (initially pending)
    const salRes = applyUpsertExpense(
      state,
      {
        title: 'Priya Nair — December Salary',
        categoryId: 'staff_salaries',
        amountPaise: rupeesToPaise(25000),
        expenseDate: '2026-12-05',
        paymentMethod: 'bank_transfer',
        status: 'pending',
        isRecurringMonthly: true,
        staffId: 'staff-priya',
        billingMonth: '2026-12',
        referenceNo: 'IMPS001',
      },
      '2026-12-05T10:00:00Z',
      undefined,
      ADMIN_USER
    );
    expect(salRes.expense).not.toBeNull();
    expect(salRes.expense!.staffName).toBe('Priya Nair');
    state = salRes.state;

    // Pending salary does not count as salaryPaidPaise yet
    expect(computeStaffActivity(state, 'staff-priya', '2026-12-25').salaryPaidPaise).toBe(0);

    // 1-tap Mark Paid -> updates status and Team Hub salary rollup
    state = applyMarkExpensePaid(state, salRes.expense!.id, '2026-12-06T10:00:00Z', ADMIN_USER);
    const priyaStats = computeStaffActivity(state, 'staff-priya', '2026-12-25');
    expect(priyaStats.salaryPaidPaise).toBe(rupeesToPaise(25000));
    expect(priyaStats.salaryCurrentMonthPaise).toBe(rupeesToPaise(25000));

    // Delete custom category cleanly
    state = applyDeleteCustomExpenseCategory(state, catRes.category!.id, ADMIN_USER);
    expect(getAllExpenseCategories(state.settings).some((c) => c.id === catRes.category!.id)).toBe(
      false
    );
  });

  it('detects recurring bills from previous month, skips already logged duplicates, and logs selected bills', () => {
    const demo = createDemoTotwayState();
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const candidates = getRecurringCandidatesForMonth(demo.expenses, currentMonth);
    expect(candidates.length).toBeGreaterThanOrEqual(3);

    // Studio Rent & Priya Salary are already logged in currentMonth; Karthik Salary & Wi-Fi are NOT yet logged
    const karthikCand = candidates.find((c) => c.sourceExpense.staffId === 'staff-karthik');
    const priyaCand = candidates.find((c) => c.sourceExpense.staffId === 'staff-priya');
    expect(karthikCand).toBeDefined();
    expect(karthikCand!.alreadyLoggedInTarget).toBe(false);
    expect(priyaCand).toBeDefined();
    expect(priyaCand!.alreadyLoggedInTarget).toBe(true);

    // Attempting to repeat both Priya (duplicate) and Karthik (new) only creates Karthik!
    const repeatRes = applyRepeatRecurringExpenses(
      demo,
      [
        { sourceExpenseId: priyaCand!.sourceExpense.id, amountPaise: rupeesToPaise(25000) },
        { sourceExpenseId: karthikCand!.sourceExpense.id, amountPaise: rupeesToPaise(23000) },
      ],
      currentMonth,
      'pending',
      '2026-12-25T08:30:00Z',
      undefined,
      ADMIN_USER
    );
    expect(repeatRes.created).toHaveLength(1);
    expect(repeatRes.created[0]!.staffId).toBe('staff-karthik');
    expect(repeatRes.created[0]!.amountPaise).toBe(rupeesToPaise(23000));
    expect(repeatRes.created[0]!.status).toBe('pending');
    expect(repeatRes.created[0]!.billingMonth).toBe(currentMonth);
  });
});

describe('Dashboard Net Profit & Year/Month Expenses Excel Exports', () => {
  it('computes Net Profit = Collected - Paid Expenses in 6-month chart series and Excel Monthly Summary', () => {
    const demo = createDemoTotwayState();
    const chart = computeMonthlyRevenueSeries(demo.bookings, demo.expenses);
    for (const pt of chart) {
      expect(pt.netProfitPaise).toBe(pt.collectedPaise - pt.expensesPaise);
    }

    const breakdown = computeMonthlyBreakdown(demo, { year: 'all', month: 'all' });
    expect(breakdown.totalPaidExpensesPaise).toBeGreaterThan(0);
    expect(breakdown.totalPendingExpensesPaise).toBeGreaterThan(0);
    expect(breakdown.totalNetProfitPaise).toBe(
      breakdown.totalCollectedPaise - breakdown.totalPaidExpensesPaise
    );

    // Combined 6-sheet Studio Excel export includes Expenses sheet & Net Profit column
    const studioExcel = buildStudioExcelDatasets(demo, { year: 'all', month: 'all' });
    expect(studioExcel.expenseRows).toHaveLength(demo.expenses.length);
    const grandTotal = studioExcel.summaryRows.find((r) => r['Year'] === 'GRAND TOTAL')!;
    expect(grandTotal['Paid Expenses (INR)']).toBe(paiseToRupees(breakdown.totalPaidExpensesPaise));
    expect(grandTotal['Pending Expenses (INR)']).toBe(
      paiseToRupees(breakdown.totalPendingExpensesPaise)
    );
    expect(grandTotal['Net Profit (INR)']).toBe(paiseToRupees(breakdown.totalNetProfitPaise));
  });

  it('builds dedicated 4-sheet Year & Month ordered Expenses Excel workbook with accurate totals', () => {
    const demo = createDemoTotwayState();
    const expExcel = buildExpensesExcelDatasets(demo, { year: 'all', month: 'all' });

    expect(expExcel.filename).toMatch(/Expenses-All-Years-All-Months\.xlsx$/);
    expect(expExcel.expensesExported).toBe(demo.expenses.length);

    // Sheet 1: Monthly Expense Summary chronological + GRAND TOTAL matches exact sums
    const monthRows = expExcel.monthlySummaryRows.filter((r) => r['Year'] !== 'GRAND TOTAL');
    const grandRow = expExcel.monthlySummaryRows.find((r) => r['Year'] === 'GRAND TOTAL')!;
    expect(monthRows.length).toBeGreaterThanOrEqual(2);
    expect(grandRow['Paid Total (INR)']).toBe(paiseToRupees(expExcel.totalPaidPaise));
    expect(grandRow['Pending Bills (INR)']).toBe(paiseToRupees(expExcel.totalPendingPaise));

    // Sheet 2: Category Breakdown sorted descending by Total (INR)
    expect(expExcel.categoryRows.length).toBeGreaterThan(0);
    for (let i = 1; i < expExcel.categoryRows.length; i++) {
      expect(Number(expExcel.categoryRows[i - 1]!['Total (INR)'])).toBeGreaterThanOrEqual(
        Number(expExcel.categoryRows[i]!['Total (INR)'])
      );
    }

    // Sheet 3: Staff Salaries contains Priya & Karthik salary entries
    expect(expExcel.salaryRows.some((r) => r['Staff Member'] === 'Priya Nair')).toBe(true);
    expect(expExcel.salaryRows.some((r) => r['Staff Member'] === 'Karthik Rao')).toBe(true);

    // Sheet 4: Expenses Ledger strictly chronological ascending
    for (let i = 1; i < expExcel.ledgerRows.length; i++) {
      const prev = String(expExcel.ledgerRows[i - 1]!['Date']);
      const cur = String(expExcel.ledgerRows[i]!['Date']);
      expect(prev <= cur).toBe(true);
    }
  });

  it('migrates legacy cached localStorage state without expenses array cleanly', () => {
    const legacy = { ...createCleanTotwayState() } as unknown as DemoStoreState;
    delete (legacy as Partial<DemoStoreState>).expenses;
    delete (legacy.settings as Partial<DemoStoreState['settings']>).expenses;

    const migrated = migrateCachedStudioState(legacy);
    expect(migrated.expenses).toEqual([]);
    expect(migrated.settings.expenses.customCategories).toEqual([]);
  });
});
