import type {
  Booking,
  Customer,
  DeliveryReminderSchedule,
  EditingTask,
  EditingTaskStatus,
  Invoice,
  NotificationRecipientRole,
  ReminderStage,
  StudioNotification,
} from '../types/index.js';

export const DELIVERY_SLA_DAYS = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseISODateToUtcMidnight(dateOrIso: string): number {
  const clean = (dateOrIso || '').slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    const parsed = new Date(dateOrIso);
    if (!Number.isNaN(parsed.getTime())) {
      return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
    }
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  }
  return Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!);
}

function formatUtcMidnightToISODate(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes the expected photo delivery deadline date (YYYY-MM-DD) = invoiceCreatedAt + 3 days.
 */
export function computeDeliveryDeadline(
  invoiceCreatedAt: string,
  slaDays: number = DELIVERY_SLA_DAYS
): string {
  const baseMs = parseISODateToUtcMidnight(invoiceCreatedAt);
  return formatUtcMidnightToISODate(baseMs + slaDays * MS_PER_DAY);
}

/**
 * Returns integer calendar days elapsed between invoiceCreatedAt and nowISO (>= 0).
 */
export function computeElapsedDays(invoiceCreatedAt: string, nowISO: string): number {
  const startMs = parseISODateToUtcMidnight(invoiceCreatedAt);
  const currentMs = parseISODateToUtcMidnight(nowISO);
  return Math.max(0, Math.floor((currentMs - startMs) / MS_PER_DAY));
}

/**
 * Returns remaining calendar days until deliveryDeadline (negative when overdue).
 */
export function computeDaysUntilDeadline(deliveryDeadline: string, nowISO: string): number {
  const deadlineMs = parseISODateToUtcMidnight(deliveryDeadline);
  const currentMs = parseISODateToUtcMidnight(nowISO);
  return Math.floor((deadlineMs - currentMs) / MS_PER_DAY);
}

export function getDueReminderStages(elapsedDays: number): ReminderStage[] {
  const stages: ReminderStage[] = ['day_0'];
  if (elapsedDays >= 1) stages.push('day_1');
  if (elapsedDays >= 2) stages.push('day_2');
  if (elapsedDays >= 3) stages.push('day_3');
  if (elapsedDays > DELIVERY_SLA_DAYS) stages.push('overdue');
  return stages;
}

export function buildNotificationDedupeKey(
  invoiceId: string,
  stage: ReminderStage,
  recipientRole: NotificationRecipientRole
): string {
  return `${invoiceId}:${stage}:${recipientRole}`;
}

function formatShortDate(isoDate: string): string {
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!));
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getDeadlineCountdownMeta(
  deliveryDeadline: string,
  nowISO: string,
  status: EditingTaskStatus
): { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' } {
  if (status === 'delivered') {
    return { label: 'Delivered · Reminders stopped', tone: 'success' };
  }
  const daysLeft = computeDaysUntilDeadline(deliveryDeadline, nowISO);
  if (daysLeft < 0 || status === 'overdue') {
    const overdueDays = Math.max(1, Math.abs(daysLeft));
    return {
      label: `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`,
      tone: 'danger',
    };
  }
  if (daysLeft === 0) {
    return { label: 'Due today (Day 3)', tone: 'warning' };
  }
  if (daysLeft === 1) {
    return { label: '1 day left (Urgent)', tone: 'warning' };
  }
  return { label: `${daysLeft} days left`, tone: 'info' };
}

export function buildStageNotificationsForTask(
  task: EditingTask,
  stage: ReminderStage,
  nowISO: string,
  idFactory: (prefix: string) => string
): StudioNotification[] {
  const deadlineLabel = formatShortDate(task.deliveryDeadline);
  const makeNotif = (
    recipientRole: NotificationRecipientRole,
    title: string,
    message: string
  ): StudioNotification => ({
    id: idFactory('notif'),
    dedupeKey: buildNotificationDedupeKey(task.invoiceId, stage, recipientRole),
    taskId: task.id,
    invoiceId: task.invoiceId,
    bookingId: task.bookingId,
    invoiceNumber: task.invoiceNumber,
    customerName: task.customerName,
    stage,
    recipientRole,
    title,
    message,
    deliveryDeadline: task.deliveryDeadline,
    isRead: false,
    createdAt: nowISO,
  });

  switch (stage) {
    case 'day_0':
      return [
        makeNotif(
          'editor',
          `New Editing Task · ${task.invoiceNumber}`,
          `New invoice created by ${task.createdByName} for ${task.customerName} (${task.packageName}). Expected delivery: ${deadlineLabel}.`
        ),
      ];
    case 'day_1':
      return [
        makeNotif(
          'editor',
          `Day 1 Reminder · ${task.invoiceNumber}`,
          `Pending photo editing for ${task.customerName} (${task.packageName}). Delivery deadline is ${deadlineLabel}.`
        ),
      ];
    case 'day_2':
      return [
        makeNotif(
          'editor',
          `Urgent Day 2 Reminder · ${task.invoiceNumber}`,
          `Urgent: ${task.customerName}'s photos (${task.invoiceNumber}) are due tomorrow (${deadlineLabel}). Please upload edited photos soon.`
        ),
      ];
    case 'day_3':
      return [
        makeNotif(
          'editor',
          `Delivery Deadline Today · ${task.invoiceNumber}`,
          `Today (${deadlineLabel}) is the 3-day delivery deadline for ${task.customerName} (${task.packageName}).`
        ),
        makeNotif(
          'admin',
          `Delivery Deadline Today · ${task.invoiceNumber}`,
          `${task.customerName}'s photos (${task.packageName}, ${task.invoiceNumber}) are due for customer delivery today (${deadlineLabel}).`
        ),
      ];
    case 'overdue':
      return [
        makeNotif(
          'admin',
          `Overdue Photo Delivery · ${task.invoiceNumber}`,
          `${task.customerName}'s photo delivery (${task.packageName}) passed its 3-day deadline (${deadlineLabel}) and has been marked Overdue.`
        ),
      ];
  }
}

export interface CreateEditingTaskInput {
  invoice: Invoice;
  booking: Booking;
  customer?: Customer;
  assignedEditorId?: string;
  assignedEditorName?: string;
  nowISO: string;
  idFactory: (prefix: string) => string;
}

/**
 * Creates a fresh EditingTask, its 3-day DeliveryReminderSchedule, and initial Day 0 notification.
 * Callers should guard by invoiceId so no duplicate task/reminder is ever created.
 */
export function buildEditingTaskBundle(input: CreateEditingTaskInput): {
  task: EditingTask;
  reminder: DeliveryReminderSchedule;
  notifications: StudioNotification[];
} {
  const { invoice, booking, customer, nowISO, idFactory } = input;
  const invoiceCreatedAt = invoice.issuedAt || invoice.createdAt || nowISO;
  const deliveryDeadline = computeDeliveryDeadline(invoiceCreatedAt, DELIVERY_SLA_DAYS);
  const isAlreadyDelivered = booking.status === 'delivered' || booking.status === 'completed';
  const isCancelled = booking.status === 'cancelled';

  const taskId = idFactory('edit');
  const reminderId = idFactory('rem');

  const initialStatus: EditingTaskStatus = isAlreadyDelivered ? 'delivered' : 'pending';

  const task: EditingTask = {
    id: taskId,
    invoiceId: invoice.id,
    bookingId: booking.id,
    customerId: booking.customerId,
    invoiceNumber: invoice.invoiceNumber,
    invoiceCreatedAt,
    customerName: customer?.name || invoice.snapshot.customerName,
    customerPhone: customer?.whatsappNumber || invoice.snapshot.customerPhone,
    packageName: invoice.snapshot.packageName,
    shootDate: booking.shootDate,
    shootTime: booking.shootTime,
    roomNumber: booking.roomNumber || invoice.snapshot.roomNumber,
    driveFolderUrl: booking.driveFolderUrl?.trim() || customer?.driveFolderUrl?.trim() || '',
    deliveryDeadline,
    status: initialStatus,
    assignedEditorId: input.assignedEditorId,
    assignedEditorName: input.assignedEditorName,
    completedAt: isAlreadyDelivered ? booking.updatedAt || nowISO : undefined,
    deliveredAt: isAlreadyDelivered ? booking.updatedAt || nowISO : undefined,
    createdById: booking.createdById || 'admin',
    createdByName: booking.createdByName || 'Admin',
    createdAt: invoiceCreatedAt,
    updatedAt: nowISO,
  };

  const stopped = isAlreadyDelivered || isCancelled;
  const firedStages: ReminderStage[] = isCancelled ? [] : ['day_0'];

  const reminder: DeliveryReminderSchedule = {
    id: reminderId,
    taskId: task.id,
    invoiceId: invoice.id,
    bookingId: booking.id,
    invoiceCreatedAt,
    deliveryDeadline,
    firedStages,
    stopped,
    stoppedAt: stopped ? nowISO : undefined,
    stopReason: isAlreadyDelivered ? 'delivered' : isCancelled ? 'cancelled' : undefined,
    lastEvaluatedAt: nowISO,
    createdAt: invoiceCreatedAt,
    updatedAt: nowISO,
  };

  const notifications = stopped
    ? []
    : buildStageNotificationsForTask(task, 'day_0', invoiceCreatedAt, idFactory);

  return { task, reminder, notifications };
}

export interface EvaluateRemindersInput {
  invoices: Invoice[];
  bookings: Booking[];
  customers: Customer[];
  editingTasks: EditingTask[];
  deliveryReminders: DeliveryReminderSchedule[];
  notifications: StudioNotification[];
  defaultEditor?: { id: string; name: string } | null;
  nowISO: string;
  idFactory: (prefix: string) => string;
}

export interface EvaluateRemindersResult {
  changed: boolean;
  editingTasks: EditingTask[];
  deliveryReminders: DeliveryReminderSchedule[];
  notifications: StudioNotification[];
  newNotifications: StudioNotification[];
}

/**
 * Pure, deterministic, 100% idempotent background 3-day delivery reminder engine.
 * - Guarantees every non-cancelled invoice has exactly one EditingTask and one DeliveryReminderSchedule.
 * - Fires Day 0 -> Day 1 -> Day 2 -> Day 3 (Admin + Editor) -> Overdue (after 3 days, marks task overdue + notifies Admin).
 * - Automatically stops all future reminders once photos are delivered (or booking cancelled).
 * - Zero duplicate tasks, zero duplicate reminders, zero duplicate notifications even on repeated calls.
 */
export function evaluateDeliveryReminders(
  input: EvaluateRemindersInput
): EvaluateRemindersResult {
  const { invoices, bookings, customers, defaultEditor, nowISO, idFactory } = input;
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  let changed = false;

  // Deduplicate existing tasks & reminders by invoiceId defensively
  const taskByInvoiceId = new Map<string, EditingTask>();
  for (const t of input.editingTasks) {
    if (!taskByInvoiceId.has(t.invoiceId)) {
      taskByInvoiceId.set(t.invoiceId, t);
    } else {
      changed = true;
    }
  }

  const reminderByInvoiceId = new Map<string, DeliveryReminderSchedule>();
  for (const r of input.deliveryReminders) {
    if (!reminderByInvoiceId.has(r.invoiceId)) {
      reminderByInvoiceId.set(r.invoiceId, r);
    } else {
      changed = true;
    }
  }

  const existingNotifKeys = new Set<string>();
  const dedupedNotifications: StudioNotification[] = [];
  for (const n of input.notifications) {
    if (!existingNotifKeys.has(n.dedupeKey)) {
      existingNotifKeys.add(n.dedupeKey);
      dedupedNotifications.push(n);
    } else {
      changed = true;
    }
  }

  const newNotifications: StudioNotification[] = [];

  // Step 1: Ensure every invoice has 1 task & 1 reminder schedule (no duplicates)
  for (const invoice of invoices) {
    const booking = bookingMap.get(invoice.bookingId);
    if (!booking) continue;
    const customer = customerMap.get(booking.customerId);

    if (!taskByInvoiceId.has(invoice.id)) {
      const bundle = buildEditingTaskBundle({
        invoice,
        booking,
        customer,
        assignedEditorId: defaultEditor?.id,
        assignedEditorName: defaultEditor?.name,
        nowISO,
        idFactory,
      });
      taskByInvoiceId.set(invoice.id, bundle.task);
      if (!reminderByInvoiceId.has(invoice.id)) {
        reminderByInvoiceId.set(invoice.id, bundle.reminder);
      }
      for (const n of bundle.notifications) {
        if (!existingNotifKeys.has(n.dedupeKey)) {
          existingNotifKeys.add(n.dedupeKey);
          dedupedNotifications.unshift(n);
          newNotifications.push(n);
        }
      }
      changed = true;
    } else if (!reminderByInvoiceId.has(invoice.id)) {
      const existingTask = taskByInvoiceId.get(invoice.id)!;
      const isStopped =
        existingTask.status === 'delivered' || booking.status === 'cancelled';
      reminderByInvoiceId.set(invoice.id, {
        id: idFactory('rem'),
        taskId: existingTask.id,
        invoiceId: invoice.id,
        bookingId: booking.id,
        invoiceCreatedAt: existingTask.invoiceCreatedAt,
        deliveryDeadline: existingTask.deliveryDeadline,
        firedStages: ['day_0'],
        stopped: isStopped,
        stoppedAt: isStopped ? nowISO : undefined,
        stopReason:
          existingTask.status === 'delivered'
            ? 'delivered'
            : booking.status === 'cancelled'
              ? 'cancelled'
              : undefined,
        lastEvaluatedAt: nowISO,
        createdAt: existingTask.invoiceCreatedAt,
        updatedAt: nowISO,
      });
      changed = true;
    }
  }

  // Step 2: Evaluate each reminder schedule against nowISO
  for (const [invoiceId, reminder] of reminderByInvoiceId.entries()) {
    const task = taskByInvoiceId.get(invoiceId);
    if (!task) continue;
    const booking = bookingMap.get(task.bookingId);

    // Sync booking delivered/completed/cancelled state onto task & reminder
    const isBookingCancelled = booking?.status === 'cancelled';
    const isBookingDelivered =
      booking?.status === 'delivered' || booking?.status === 'completed';

    if (isBookingCancelled) {
      if (!reminder.stopped) {
        reminderByInvoiceId.set(invoiceId, {
          ...reminder,
          stopped: true,
          stoppedAt: nowISO,
          stopReason: 'cancelled',
          lastEvaluatedAt: nowISO,
          updatedAt: nowISO,
        });
        changed = true;
      }
      continue;
    }

    if (task.status === 'delivered' || isBookingDelivered) {
      if (task.status !== 'delivered') {
        taskByInvoiceId.set(invoiceId, {
          ...task,
          status: 'delivered',
          completedAt: task.completedAt || nowISO,
          deliveredAt: task.deliveredAt || nowISO,
          updatedAt: nowISO,
        });
        changed = true;
      }
      if (!reminder.stopped) {
        reminderByInvoiceId.set(invoiceId, {
          ...reminder,
          stopped: true,
          stoppedAt: nowISO,
          stopReason: 'delivered',
          lastEvaluatedAt: nowISO,
          updatedAt: nowISO,
        });
        changed = true;
      }
      continue;
    }

    if (reminder.stopped) continue;

    const elapsedDays = computeElapsedDays(reminder.invoiceCreatedAt, nowISO);
    const dueStages = getDueReminderStages(elapsedDays);
    const firedSet = new Set<ReminderStage>(reminder.firedStages);
    let updatedTask = task;
    let reminderMutated = false;

    for (const stage of dueStages) {
      if (firedSet.has(stage)) continue;

      // If Editor already completed editing, skip pending-editing nudges (day_1 & day_2),
      // while still firing day_3 deadline alert & overdue alert until delivered to customer!
      if (
        updatedTask.status === 'completed' &&
        (stage === 'day_1' || stage === 'day_2')
      ) {
        firedSet.add(stage);
        reminderMutated = true;
        continue;
      }

      if (stage === 'overdue' && updatedTask.status !== 'overdue') {
        updatedTask = {
          ...updatedTask,
          status: 'overdue',
          updatedAt: nowISO,
        };
        taskByInvoiceId.set(invoiceId, updatedTask);
        changed = true;
      }

      const stageNotifs = buildStageNotificationsForTask(
        updatedTask,
        stage,
        nowISO,
        idFactory
      );
      for (const n of stageNotifs) {
        if (!existingNotifKeys.has(n.dedupeKey)) {
          existingNotifKeys.add(n.dedupeKey);
          dedupedNotifications.unshift(n);
          newNotifications.push(n);
          changed = true;
        }
      }

      firedSet.add(stage);
      reminderMutated = true;
    }

    if (reminderMutated) {
      reminderByInvoiceId.set(invoiceId, {
        ...reminder,
        firedStages: Array.from(firedSet),
        lastEvaluatedAt: nowISO,
        updatedAt: nowISO,
      });
      changed = true;
    }
  }

  // Sort tasks newest invoice first, notifications newest first
  const finalTasks = Array.from(taskByInvoiceId.values()).sort((a, b) =>
    b.invoiceCreatedAt.localeCompare(a.invoiceCreatedAt)
  );
  const finalReminders = Array.from(reminderByInvoiceId.values());
  const finalNotifications = dedupedNotifications.sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return {
    changed,
    editingTasks: finalTasks,
    deliveryReminders: finalReminders,
    notifications: finalNotifications,
    newNotifications,
  };
}
