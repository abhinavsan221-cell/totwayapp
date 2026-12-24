import type {
  Booking,
  BookingStatus,
  Hospital,
  SessionUser,
  UserRole,
  WhatsAppLog,
} from '@totway/shared';

export type AppNavSection =
  | 'dashboard'
  | 'bookings'
  | 'customers'
  | 'hospitals'
  | 'packages'
  | 'offers'
  | 'invoices'
  | 'payments'
  | 'whatsapp'
  | 'galleries'
  | 'settings';

export interface ActorIdentity {
  id: string;
  name: string;
  role: UserRole;
}

export const STAFF_ALLOWED_SECTIONS: readonly AppNavSection[] = [
  'bookings',
  'hospitals',
  'whatsapp',
] as const;

export const STAFF_ALLOWED_BOOKING_STATUSES: readonly BookingStatus[] = [
  'booked',
  'shoot_done',
  'editing',
  'delivered',
  'completed',
] as const;

const STAFF_EDITABLE_BOOKING_KEYS = new Set<keyof Booking>([
  'shootDate',
  'shootTime',
  'status',
  'babyName',
  'babyPhotoUrl',
  'notes',
  'driveFolderUrl',
]);

export function getActorIdentity(user: SessionUser | null | undefined): ActorIdentity {
  if (!user || user.role === 'admin') {
    return { id: 'admin', name: 'Admin', role: 'admin' };
  }
  return {
    id: user.staffId || user.id,
    name: user.name,
    role: 'staff',
  };
}

export function isAdminUser(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function isStaffUser(user: SessionUser | null | undefined): boolean {
  return user?.role === 'staff';
}

export function canAccessSection(
  user: SessionUser | null | undefined,
  section: AppNavSection
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return STAFF_ALLOWED_SECTIONS.includes(section);
}

export function getDefaultSectionForUser(user: SessionUser | null | undefined): AppNavSection {
  return user?.role === 'staff' ? 'bookings' : 'dashboard';
}

export function canViewBooking(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById'>
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return booking.createdById === (user.staffId || user.id);
}

export function canEditBooking(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById'>
): boolean {
  return canViewBooking(user, booking);
}

export function canSetStatus(
  user: SessionUser | null | undefined,
  status: BookingStatus
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return status !== 'cancelled';
}

/**
 * Strips any fields a staff member is not allowed to alter (package, price, GST,
 * payments, createdBy, or Cancelled status). Returns null if nothing valid remains.
 */
export function allowedBookingPatch(
  user: SessionUser | null | undefined,
  patch: Partial<Booking>
): Partial<Booking> {
  if (!user) return {};
  if (user.role === 'admin') return patch;

  const filtered: Partial<Booking> = {};
  for (const key of Object.keys(patch) as Array<keyof Booking>) {
    if (!STAFF_EDITABLE_BOOKING_KEYS.has(key)) continue;
    if (key === 'status' && patch.status && !canSetStatus(user, patch.status)) {
      continue;
    }
    (filtered as Record<string, unknown>)[key] = patch[key];
  }
  return filtered;
}

export function canEditHospital(
  user: SessionUser | null | undefined,
  hospital: Pick<Hospital, 'createdById'>
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return hospital.createdById === (user.staffId || user.id);
}

export function canDelete(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canRecordLaterPayment(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canSendWhatsAppFor(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById'> | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (!booking) return false;
  return booking.createdById === (user.staffId || user.id);
}

export function canViewWhatsAppLog(
  user: SessionUser | null | undefined,
  log: Pick<WhatsAppLog, 'createdById'>
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return log.createdById === (user.staffId || user.id);
}

export function canManageWhatsAppConnection(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canManageStaff(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canExportExcel(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}
