import type {
  BookingStatus,
  EditingTaskStatus,
  PaymentMethod,
  PaymentStatus,
  ReminderStage,
} from '@totway/shared';

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeDisplay(isoDateTime: string): string {
  if (!isoDateTime) return '—';
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; tone: 'neutral' | 'primary' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  booked: { label: 'Booked', tone: 'primary' },
  shoot_done: { label: 'Shoot Done', tone: 'info' },
  editing: { label: 'Editing', tone: 'warning' },
  delivered: { label: 'Delivered', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: 'danger' | 'warning' | 'success' }
> = {
  unpaid: { label: 'Unpaid', tone: 'danger' },
  partial: { label: 'Partial', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
};

export const EDITING_STATUS_META: Record<
  EditingTaskStatus,
  { label: string; tone: 'neutral' | 'primary' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pending: { label: 'Pending', tone: 'warning' },
  in_progress: { label: 'In Progress', tone: 'info' },
  completed: { label: 'Editing Done', tone: 'primary' },
  delivered: { label: 'Delivered', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
};

export const REMINDER_STAGE_LABELS: Record<ReminderStage, string> = {
  day_0: 'Day 0 · Sent to Editor',
  day_1: 'Day 1 · Pending Reminder',
  day_2: 'Day 2 · Urgent Reminder',
  day_3: 'Day 3 · Delivery Deadline',
  overdue: 'Overdue · Admin Alerted',
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

/**
 * Formats an optional hospital room / suite / ward label cleanly without duplicating "Room".
 * Examples: "312" -> "Room 312", "Room 312" -> "Room 312", "Suite 4B" -> "Suite 4B".
 */
export function formatRoomBadge(roomNumber?: string | null): string | null {
  const clean = roomNumber?.trim();
  if (!clean) return null;
  if (/^(room|rm|suite|ward|bed|cabin|floor)\b/i.test(clean)) {
    return clean;
  }
  return `Room ${clean}`;
}

/**
 * Parses 12-hour ("09:30 AM", "01:00 PM") or 24-hour ("13:45") time strings
 * into minutes since midnight for accurate chronological sorting.
 */
export function parseTimeSlotMinutes(timeStr: string): number {
  const clean = (timeStr || '').trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return Number.MAX_SAFE_INTEGER;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes < 0 || minutes > 59) {
    return Number.MAX_SAFE_INTEGER;
  }
  if (meridiem) {
    if (hours < 1 || hours > 12) return Number.MAX_SAFE_INTEGER;
    if (meridiem === 'AM') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (hours < 0 || hours > 23) {
    return Number.MAX_SAFE_INTEGER;
  }
  return hours * 60 + minutes;
}

export function compareTimeSlots(a: string, b: string): number {
  const minA = parseTimeSlotMinutes(a);
  const minB = parseTimeSlotMinutes(b);
  if (minA !== minB) return minA - minB;
  return (a || '').localeCompare(b || '');
}
