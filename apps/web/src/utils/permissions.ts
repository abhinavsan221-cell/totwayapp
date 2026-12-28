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
  | 'expenses'
  | 'whatsapp'
  | 'galleries'
  | 'team'
  | 'settings';

export interface ActorIdentity {
  id: string;
  name: string;
  role: UserRole;
}

export const STAFF_ALLOWED_SECTIONS: readonly AppNavSection[] = [
  'dashboard',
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
  'roomNumber',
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

/**
 * Effective handler/owner of a booking: assigned staff if set, else original creator.
 */
export function getBookingOwnerId(
  booking: Pick<Booking, 'createdById' | 'assignedToId'>
): string {
  return booking.assignedToId || booking.createdById || 'admin';
}

export function getBookingOwnerName(
  booking: Pick<Booking, 'createdByName' | 'assignedToName'>
): string {
  return booking.assignedToName || booking.createdByName || 'Admin';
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

export function getDefaultSectionForUser(_user: SessionUser | null | undefined): AppNavSection {
  return 'dashboard';
}

export function canViewBooking(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById' | 'assignedToId'>
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return getBookingOwnerId(booking) === (user.staffId || user.id);
}

export function canEditBooking(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById' | 'assignedToId'>
): boolean {
  return canViewBooking(user, booking);
}

export function canAssignBooking(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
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
 * payments, createdBy, assignedTo, or Cancelled status).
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

/**
 * Only Admin can add new hospitals to the directory; Staff chooses from existing hospitals.
 */
export function canAddHospital(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canEditHospital(
  user: SessionUser | null | undefined,
  _hospital?: Pick<Hospital, 'createdById'>
): boolean {
  return user?.role === 'admin';
}

/**
 * Hospital-level revenue figures are strictly Admin-only (hidden from Staff).
 */
export function canViewHospitalRevenue(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canDelete(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

/**
 * Admin can record payments on any booking; Staff can collect/record balance payments
 * at the hospital strictly for their own/assigned non-cancelled bookings (never delete).
 */
export function canRecordPaymentFor(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById' | 'assignedToId'> | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (!booking) return false;
  return canViewBooking(user, booking);
}

export function canRecordLaterPayment(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canSendWhatsAppFor(
  user: SessionUser | null | undefined,
  booking: Pick<Booking, 'createdById' | 'assignedToId'> | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (!booking) return false;
  return canViewBooking(user, booking);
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

export function canManageExpenses(user: SessionUser | null | undefined): boolean {
  return user?.role === 'admin';
}
