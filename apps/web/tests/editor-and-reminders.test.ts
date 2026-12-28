import { describe, expect, it } from 'vitest';
import loginSource from '../src/features/auth/LoginPage.tsx?raw';
import editorDashboardSource from '../src/features/editor/EditorDashboardPage.tsx?raw';
import invoicesPageSource from '../src/features/invoices/InvoicesPage.tsx?raw';
import {
  computeDeliveryDeadline,
  createCleanTotwayState,
  createDemoTotwayState,
  rupeesToPaise,
  type DemoStoreState,
  type SessionUser,
} from '@totway/shared';
import {
  canAccessEditorDashboard,
  canAccessSection,
  canAssignEditorTask,
  canCreateInvoice,
  canManageEditors,
  canUpdateEditingTask,
  canViewBooking,
  EDITOR_ALLOWED_SECTIONS,
  getDefaultSectionForUser,
  type AppNavSection,
} from '../src/utils/permissions';
import {
  applyCreateBooking,
  applyDeleteEditor,
  applyMarkNotificationsRead,
  applyResetEditorPassword,
  applyReviseNewBooking,
  applyRunDeliveryReminders,
  applyToggleEditorActive,
  applyUpdateBookingStatus,
  applyUpdateEditingTaskProgress,
  applyUpsertEditor,
  authenticateUser,
  migrateCachedStudioState,
} from '../src/store/studioLogic';

const ADMIN_USER: SessionUser = {
  id: 'admin-1',
  email: 'admin@totwaystudios.com',
  name: 'Totway Studios Admin',
  role: 'admin',
  lastLoginAt: '2026-12-28T09:00:00Z',
};

const PRIYA_STAFF: SessionUser = {
  id: 'staff-priya',
  staffId: 'staff-priya',
  email: 'priya@totwaystudios.com',
  name: 'Priya Nair',
  role: 'staff',
  lastLoginAt: '2026-12-28T09:00:00Z',
};

const ARJUN_EDITOR: SessionUser = {
  id: 'editor-arjun',
  editorId: 'editor-arjun',
  email: 'arjun@totwaystudios.com',
  name: 'Arjun Verma',
  role: 'editor',
  lastLoginAt: '2026-12-28T09:00:00Z',
};

describe('3-Role Login & Editor RBAC Permissions', () => {
  it('scopes Editor strictly to Editor Dashboard and authenticates active Editors cleanly', () => {
    const allSections: AppNavSection[] = [
      'dashboard',
      'bookings',
      'customers',
      'hospitals',
      'packages',
      'offers',
      'invoices',
      'payments',
      'expenses',
      'editor',
      'whatsapp',
      'galleries',
      'team',
      'settings',
    ];

    expect(EDITOR_ALLOWED_SECTIONS).toEqual(['editor']);
    for (const sec of allSections) {
      expect(canAccessSection(ARJUN_EDITOR, sec)).toBe(sec === 'editor');
    }
    expect(getDefaultSectionForUser(ARJUN_EDITOR)).toBe('editor');
    expect(canAccessEditorDashboard(ADMIN_USER)).toBe(true);
    expect(canAccessEditorDashboard(ARJUN_EDITOR)).toBe(true);
    expect(canAccessEditorDashboard(PRIYA_STAFF)).toBe(false);

    expect(canUpdateEditingTask(ADMIN_USER)).toBe(true);
    expect(canUpdateEditingTask(ARJUN_EDITOR)).toBe(true);
    expect(canUpdateEditingTask(PRIYA_STAFF)).toBe(false);

    expect(canAssignEditorTask(ADMIN_USER)).toBe(true);
    expect(canAssignEditorTask(ARJUN_EDITOR)).toBe(false);
    expect(canManageEditors(ADMIN_USER)).toBe(true);
    expect(canManageEditors(ARJUN_EDITOR)).toBe(false);

    expect(canCreateInvoice(ADMIN_USER)).toBe(true);
    expect(canCreateInvoice(PRIYA_STAFF)).toBe(true);
    expect(canCreateInvoice(ARJUN_EDITOR)).toBe(false);

    expect(canViewBooking(ARJUN_EDITOR, { createdById: 'admin', assignedToId: 'admin' })).toBe(
      false
    );

    const demo = createDemoTotwayState();
    const okLogin = authenticateUser(demo, 'ARJUN@totwaystudios.com', 'arjun2026', 'editor');
    expect(okLogin.ok).toBe(true);
    if (okLogin.ok) {
      expect(okLogin.user.role).toBe('editor');
      expect(okLogin.user.editorId).toBe('editor-arjun');
    }

    const badPass = authenticateUser(demo, 'arjun@totwaystudios.com', 'wrongpass', 'editor');
    expect(badPass.ok).toBe(false);

    const disabled = applyToggleEditorActive(demo, 'editor-arjun', ADMIN_USER);
    const disabledLogin = authenticateUser(
      disabled,
      'arjun@totwaystudios.com',
      'arjun2026',
      'editor'
    );
    expect(disabledLogin.ok).toBe(false);
    if (!disabledLogin.ok) {
      expect(disabledLogin.error).toMatch(/disabled/i);
    }
  });

  it('allows Admin to manage Editor accounts (add, edit, reset password, remove) and blocks non-Admin', () => {
    const demo = createDemoTotwayState();

    // Non-Admin blocked
    const staffAttempt = applyUpsertEditor(
      demo,
      { name: 'Sneha', email: 'sneha.ed@totwaystudios.com', password: 'password123' },
      '2026-12-28T10:00:00Z',
      undefined,
      PRIYA_STAFF
    );
    expect(staffAttempt.editor).toBeNull();

    // Admin creates new editor
    const created = applyUpsertEditor(
      demo,
      { name: 'Sneha Rao', email: 'sneha.ed@totwaystudios.com', password: 'sneha2026' },
      '2026-12-28T10:00:00Z',
      undefined,
      ADMIN_USER
    );
    expect(created.editor).not.toBeNull();
    expect(created.isNew).toBe(true);

    // Password reset
    const resetRes = applyResetEditorPassword(
      created.state,
      created.editor!.id,
      'neweditor99',
      ADMIN_USER
    );
    expect(resetRes.ok).toBe(true);
    expect(
      authenticateUser(resetRes.state, 'sneha.ed@totwaystudios.com', 'neweditor99', 'editor').ok
    ).toBe(true);

    // Delete editor keeps tasks intact
    const tasksBefore = resetRes.state.editingTasks.length;
    const afterDelete = applyDeleteEditor(resetRes.state, created.editor!.id, ADMIN_USER);
    expect(afterDelete.editors.some((e) => e.id === created.editor!.id)).toBe(false);
    expect(afterDelete.editingTasks).toHaveLength(tasksBefore);
  });
});

describe('Automatic Editing Task Creation & 3-Day Delivery Reminder Workflow', () => {
  it('auto-creates 1:1 Editing Task + 3-Day Reminder when Staff creates an invoice and progresses Day 0 -> Day 1 -> Day 2 -> Day 3 -> Overdue with zero duplicates', () => {
    let seq = 1;
    const idGen = (p: string) => `${p}-rem-${seq++}`;
    let state = createCleanTotwayState();
    state = {
      ...state,
      editors: [
        {
          id: 'editor-arjun',
          name: 'Arjun Verma',
          email: 'arjun@totwaystudios.com',
          password: 'arjun2026',
          isActive: true,
          createdAt: '2026-12-01T08:00:00Z',
        },
      ],
      hospitals: [
        {
          id: 'hosp-1',
          name: 'Cloudnine Hospital',
          address: 'HAL Road',
          areaCity: 'Bengaluru',
          isActive: true,
          createdById: 'admin',
          createdByName: 'Admin',
          createdAt: '2026-12-01T08:00:00Z',
        },
      ],
    };

    // Day 0 (2026-12-10): Staff Priya creates a booking + invoice
    const created = applyCreateBooking(
      state,
      {
        newCustomer: {
          name: 'Kiran & Divya Sharma',
          whatsappNumber: '+91 98450 55443',
          babyName: 'Baby Advik',
        },
        hospitalId: 'hosp-1',
        packageId: state.packages[1]!.id,
        shootDate: '2026-12-10',
        shootTime: '11:00 AM',
        roomNumber: '305',
        driveFolderUrl: 'https://drive.google.com/drive/folders/1KiranAdvikRaw',
        advancePaymentPaise: rupeesToPaise(15000),
        advancePaymentMethod: 'upi',
      },
      '2026-12-10T10:00:00Z',
      idGen,
      PRIYA_STAFF
    );
    state = created.state;

    // Day 0 checks: 1 task, 1 reminder, deadline = 2026-12-13 (+3 days), Editor notified immediately
    expect(state.editingTasks).toHaveLength(1);
    expect(state.deliveryReminders).toHaveLength(1);
    const task0 = state.editingTasks[0]!;
    expect(task0.invoiceId).toBe(created.invoice.id);
    expect(task0.customerName).toBe('Kiran & Divya Sharma');
    expect(task0.customerPhone).toBe('+91 98450 55443');
    expect(task0.deliveryDeadline).toBe(computeDeliveryDeadline('2026-12-10T10:00:00Z'));
    expect(task0.deliveryDeadline).toBe('2026-12-13');
    expect(task0.driveFolderUrl).toBe('https://drive.google.com/drive/folders/1KiranAdvikRaw');
    expect(task0.status).toBe('pending');
    expect(
      state.notifications.filter((n) => n.stage === 'day_0' && n.recipientRole === 'editor')
    ).toHaveLength(1);

    // Revising booking from Step 4 Back-to-Edit updates existing task in place (zero duplicates!)
    const revised = applyReviseNewBooking(
      state,
      created.booking.id,
      {
        customerId: created.booking.customerId,
        newCustomer: {
          name: 'Kiran & Divya Menon',
          whatsappNumber: '+91 98450 55443',
          babyName: 'Baby Advik',
        },
        hospitalId: 'hosp-1',
        packageId: state.packages[1]!.id,
        shootDate: '2026-12-10',
        shootTime: '11:00 AM',
        roomNumber: '308',
        driveFolderUrl: 'https://drive.google.com/drive/folders/1KiranAdvikUpdated',
        advancePaymentPaise: rupeesToPaise(15000),
        advancePaymentMethod: 'upi',
      },
      '2026-12-10T10:05:00Z',
      idGen,
      PRIYA_STAFF
    );
    state = revised.state;
    expect(state.editingTasks).toHaveLength(1);
    expect(state.deliveryReminders).toHaveLength(1);
    expect(state.editingTasks[0]!.customerName).toBe('Kiran & Divya Menon');
    expect(state.editingTasks[0]!.roomNumber).toBe('308');
    expect(state.editingTasks[0]!.driveFolderUrl).toBe(
      'https://drive.google.com/drive/folders/1KiranAdvikUpdated'
    );

    // Day 1 (2026-12-11): Background reminder fires Day 1 pending reminder to Editor
    const day1 = applyRunDeliveryReminders(state, '2026-12-11T09:00:00Z', idGen);
    expect(day1.changed).toBe(true);
    expect(day1.newNotifications).toHaveLength(1);
    expect(day1.newNotifications[0]!.stage).toBe('day_1');
    expect(day1.newNotifications[0]!.recipientRole).toBe('editor');
    state = day1.state;

    // Running again on Day 1 is strictly idempotent -> ZERO duplicates
    const day1Repeat = applyRunDeliveryReminders(state, '2026-12-11T18:00:00Z', idGen);
    expect(day1Repeat.changed).toBe(false);
    expect(day1Repeat.newNotifications).toHaveLength(0);

    // Day 2 (2026-12-12): Urgent reminder to Editor
    const day2 = applyRunDeliveryReminders(state, '2026-12-12T09:00:00Z', idGen);
    expect(day2.changed).toBe(true);
    expect(day2.newNotifications).toHaveLength(1);
    expect(day2.newNotifications[0]!.stage).toBe('day_2');
    expect(day2.newNotifications[0]!.recipientRole).toBe('editor');
    state = day2.state;

    // Day 3 (2026-12-13): Delivery deadline -> notifies BOTH Admin AND Editor!
    const day3 = applyRunDeliveryReminders(state, '2026-12-13T09:00:00Z', idGen);
    expect(day3.changed).toBe(true);
    expect(day3.newNotifications).toHaveLength(2);
    expect(day3.newNotifications.map((n) => n.recipientRole).sort()).toEqual(['admin', 'editor']);
    expect(day3.newNotifications.every((n) => n.stage === 'day_3')).toBe(true);
    state = day3.state;

    // Day 4 (2026-12-14, after 3 days): Task marked Overdue + Admin notified!
    const day4 = applyRunDeliveryReminders(state, '2026-12-14T09:00:00Z', idGen);
    expect(day4.changed).toBe(true);
    expect(day4.newNotifications).toHaveLength(1);
    expect(day4.newNotifications[0]!.stage).toBe('overdue');
    expect(day4.newNotifications[0]!.recipientRole).toBe('admin');
    expect(day4.state.editingTasks[0]!.status).toBe('overdue');
    state = day4.state;

    // Day 5 repeat -> STILL zero duplicate overdue alerts!
    const day5Repeat = applyRunDeliveryReminders(state, '2026-12-15T09:00:00Z', idGen);
    expect(day5Repeat.changed).toBe(false);
    expect(day5Repeat.newNotifications).toHaveLength(0);

    // Mark Admin notifications read works cleanly
    const readAdmin = applyMarkNotificationsRead(state, 'admin');
    expect(
      readAdmin.notifications.filter((n) => n.recipientRole === 'admin' && !n.isRead)
    ).toHaveLength(0);
    expect(
      readAdmin.notifications.filter((n) => n.recipientRole === 'editor' && !n.isRead).length
    ).toBeGreaterThan(0);
  });

  it('stops all future 3-day reminders immediately once photos are delivered (via Editor Dashboard OR Booking Status)', () => {
    let seq = 1;
    const idGen = (p: string) => `${p}-stop-${seq++}`;
    let state = createCleanTotwayState();
    state = {
      ...state,
      hospitals: [
        {
          id: 'hosp-1',
          name: 'Motherhood Hospital',
          address: 'Indiranagar',
          areaCity: 'Bengaluru',
          isActive: true,
          createdById: 'admin',
          createdByName: 'Admin',
          createdAt: '2026-12-01T08:00:00Z',
        },
      ],
    };

    const created = applyCreateBooking(
      state,
      {
        newCustomer: {
          name: 'Ananya & Rohit Verma',
          whatsappNumber: '+91 98450 22119',
        },
        hospitalId: 'hosp-1',
        packageId: state.packages[0]!.id,
        shootDate: '2026-12-10',
        shootTime: '01:00 PM',
        advancePaymentPaise: rupeesToPaise(8000),
        advancePaymentMethod: 'upi',
      },
      '2026-12-10T11:00:00Z',
      idGen,
      ADMIN_USER
    );
    state = created.state;
    const taskId = state.editingTasks[0]!.id;

    // Editor starts editing -> uploads completed photos -> marks delivered on Day 1
    const started = applyUpdateEditingTaskProgress(
      state,
      taskId,
      { status: 'in_progress' },
      '2026-12-10T14:00:00Z',
      ARJUN_EDITOR
    );
    expect(started.task?.status).toBe('in_progress');
    expect(started.state.bookings[0]!.status).toBe('editing');

    const completed = applyUpdateEditingTaskProgress(
      started.state,
      taskId,
      {
        status: 'completed',
        editedDriveFolderUrl: 'https://drive.google.com/drive/folders/1AnanyaEditedFinal',
        editedPhotosNote: '25 portraits retouched & uploaded',
      },
      '2026-12-11T10:00:00Z',
      ARJUN_EDITOR
    );
    expect(completed.task?.status).toBe('completed');
    expect(completed.task?.editedDriveFolderUrl).toContain('1AnanyaEditedFinal');
    expect(completed.state.deliveryReminders[0]!.stopped).toBe(false);

    const delivered = applyUpdateEditingTaskProgress(
      completed.state,
      taskId,
      { status: 'delivered' },
      '2026-12-11T12:00:00Z',
      ARJUN_EDITOR
    );
    expect(delivered.task?.status).toBe('delivered');
    expect(delivered.state.bookings[0]!.status).toBe('delivered');
    expect(delivered.state.deliveryReminders[0]!.stopped).toBe(true);
    expect(delivered.state.deliveryReminders[0]!.stopReason).toBe('delivered');

    // Fast-forward 6 days -> ZERO reminders fire and task stays Delivered!
    const after6Days = applyRunDeliveryReminders(
      delivered.state,
      '2026-12-16T12:00:00Z',
      idGen
    );
    expect(after6Days.changed).toBe(false);
    expect(after6Days.newNotifications).toHaveLength(0);
    expect(after6Days.state.editingTasks[0]!.status).toBe('delivered');

    // Also verify stopping reminder when Admin marks a booking cancelled or completed directly
    const second = applyCreateBooking(
      after6Days.state,
      {
        customerId: created.booking.customerId,
        hospitalId: 'hosp-1',
        packageId: state.packages[0]!.id,
        shootDate: '2026-12-12',
        shootTime: '03:00 PM',
        advancePaymentPaise: 0,
        advancePaymentMethod: 'cash',
      },
      '2026-12-12T09:00:00Z',
      idGen,
      ADMIN_USER
    );
    const cancelledState = applyUpdateBookingStatus(
      second.state,
      second.booking.id,
      'cancelled',
      '2026-12-12T10:00:00Z',
      ADMIN_USER
    );
    const secondRem = cancelledState.deliveryReminders.find(
      (r) => r.bookingId === second.booking.id
    )!;
    expect(secondRem.stopped).toBe(true);
    expect(secondRem.stopReason).toBe('cancelled');
  });

  it('migrates legacy cached state with default editors & 1:1 editing tasks and keeps UI fields intact', () => {
    const demo = createDemoTotwayState();
    const legacy = { ...demo } as Partial<DemoStoreState>;
    delete legacy.editors;
    delete legacy.editingTasks;
    delete legacy.deliveryReminders;
    delete legacy.notifications;

    const migrated = migrateCachedStudioState(legacy as DemoStoreState);
    expect(migrated.editors.length).toBeGreaterThan(0);
    expect(migrated.editingTasks.length).toBe(migrated.invoices.length);
    expect(migrated.deliveryReminders.length).toBe(migrated.invoices.length);

    // Source invariants for 3-role Login, Editor Dashboard 9 fields, and Staff Invoice creation
    expect(loginSource).toContain("handleSelectRole('editor')");
    expect(loginSource).toContain('Sign In as Editor');

    expect(editorDashboardSource).toContain('detailTask.customerName');
    expect(editorDashboardSource).toContain('detailTask.customerPhone');
    expect(editorDashboardSource).toContain('detailTask.invoiceNumber');
    expect(editorDashboardSource).toContain('detailTask.invoiceCreatedAt');
    expect(editorDashboardSource).toContain('detailTask.packageName');
    expect(editorDashboardSource).toContain('detailTask.shootDate');
    expect(editorDashboardSource).toContain('detailTask.driveFolderUrl');
    expect(editorDashboardSource).toContain('detailTask.deliveryDeadline');
    expect(editorDashboardSource).toContain('detailTask.status');
    // Simplified Editor tab invariants: 3 clean tabs (To Do / Completed / All), no extra Start Editing / Check Reminders clutter
    expect(editorDashboardSource).toContain("label: 'To Do'");
    expect(editorDashboardSource).toContain("label: 'Completed'");
    expect(editorDashboardSource).not.toContain('Start Editing');
    expect(editorDashboardSource).not.toContain('Check Reminders');

    expect(invoicesPageSource).toContain('Create Invoice');
    expect(invoicesPageSource).toContain('roleScopedInvoices');
  });
});
