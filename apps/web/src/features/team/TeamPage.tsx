import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  IndianRupee,
  KeyRound,
  MessageCircle,
  Plus,
  Receipt,
  Trash2,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { formatINR, type StaffMember } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { computeStaffActivity } from '../../store/studioLogic';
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
} from '../../components/ui/Primitives';
import {
  compareTimeSlots,
  formatDateDisplay,
  getInitials,
  getTodayISO,
} from '../../utils/formatters';
import { getBookingOwnerId } from '../../utils/permissions';

export const TeamPage: React.FC = () => {
  const {
    state,
    notify,
    upsertStaff,
    toggleStaffActive,
    resetStaffPassword,
    deleteStaff,
    assignBooking,
    viewStaffBookings,
    openLogSalaryFlow,
  } = useStudio();

  const todayISO = getTodayISO();

  // Add / Edit Staff Modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPass, setShowStaffPass] = useState(false);
  const [staffActive, setStaffActive] = useState(true);
  const [staffError, setStaffError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  // Confirm Remove Staff
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const hospitalMap = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );

  const staffMetrics = useMemo(() => {
    return state.staff.map((member) => {
      const activity = computeStaffActivity(state, member.id, todayISO);
      const upcomingAssigned = state.bookings
        .filter(
          (b) =>
            b.status !== 'cancelled' &&
            b.shootDate >= todayISO &&
            getBookingOwnerId(b) === member.id
        )
        .sort((a, b) =>
          a.shootDate !== b.shootDate
            ? a.shootDate.localeCompare(b.shootDate)
            : compareTimeSlots(a.shootTime, b.shootTime)
        );
      return { member, activity, upcomingAssigned };
    });
  }, [state, todayISO]);

  const teamTotals = useMemo(() => {
    const activeCount = state.staff.filter((s) => s.isActive).length;
    const todayShoots = staffMetrics.reduce((sum, s) => sum + s.activity.todayCount, 0);
    const totalRevenuePaise = staffMetrics.reduce((sum, s) => sum + s.activity.revenuePaise, 0);
    const totalPendingPaise = staffMetrics.reduce((sum, s) => sum + s.activity.pendingPaise, 0);
    return {
      activeCount,
      totalCount: state.staff.length,
      todayShoots,
      totalRevenuePaise,
      totalPendingPaise,
    };
  }, [state.staff, staffMetrics]);

  // Dispatch board: Today + Upcoming active shoots ready to assign/reassign
  const dispatchBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.shootDate >= todayISO)
      .sort((a, b) =>
        a.shootDate !== b.shootDate
          ? a.shootDate.localeCompare(b.shootDate)
          : compareTimeSlots(a.shootTime, b.shootTime)
      )
      .slice(0, 8);
  }, [state.bookings, todayISO]);

  const openAddStaff = () => {
    setEditingStaff(null);
    setStaffName('');
    setStaffEmail('');
    setStaffPassword('');
    setShowStaffPass(false);
    setStaffActive(true);
    setStaffError(null);
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: StaffMember) => {
    setEditingStaff(member);
    setStaffName(member.name);
    setStaffEmail(member.email);
    setStaffPassword('');
    setShowStaffPass(false);
    setStaffActive(member.isActive);
    setStaffError(null);
    setStaffModalOpen(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    const res = upsertStaff({
      id: editingStaff?.id,
      name: staffName,
      email: staffEmail,
      password: staffPassword || undefined,
      isActive: staffActive,
    });
    if (!res.ok) {
      setStaffError(res.error || 'Could not save staff account.');
      return;
    }
    setStaffModalOpen(false);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    const res = resetStaffPassword(resetTarget.id, resetPassValue);
    if (!res.ok) {
      setResetError(res.error || 'Could not reset password.');
      return;
    }
    setResetTarget(null);
    setResetPassValue('');
  };

  const handleCopyStaffPortalLink = async () => {
    const base = window.location.href.replace(/[^/]*$/, '');
    const staffUrl = `${base}staff.html`;
    try {
      await navigator.clipboard.writeText(staffUrl);
      notify('Staff Portal link copied', staffUrl);
    } catch {
      notify('Share this Staff Portal link', staffUrl, 'info');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Staff"
        subtitle="Manage photographer logins, monitor shoot performance & revenue, and assign hospital shoots."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleCopyStaffPortalLink}>
              <Copy className="w-4 h-4 text-[var(--primary)]" />
              Copy Staff Portal Link
            </Button>
            <Button onClick={openAddStaff}>
              <Plus className="w-4 h-4" />
              Add Staff
            </Button>
          </div>
        }
      />

      {/* Team Summary Strip */}
      <section aria-label="Team summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Active Staff</span>
            <Users className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {teamTotals.activeCount}
            <span className="text-sm font-sans text-[var(--fg-subtle)] font-normal">
              {' '}
              / {teamTotals.totalCount}
            </span>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Staff Shoots Today</span>
            <Clock className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {teamTotals.todayShoots}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Staff Revenue</span>
            <IndianRupee className="w-4 h-4 text-[var(--primary)] shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--primary)] tabular-nums mt-2 leading-none truncate">
            {formatINR(teamTotals.totalRevenuePaise)}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Pending Balance</span>
            <Wallet className="w-4 h-4 text-[var(--warning)] shrink-0" />
          </div>
          <div className="font-heading text-xl sm:text-3xl text-[var(--warning)] tabular-nums mt-2 leading-none truncate">
            {formatINR(teamTotals.totalPendingPaise)}
          </div>
        </Card>
      </section>

      {/* Staff Performance Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-xl text-[var(--fg)]">Staff Accounts &amp; Performance</h2>
          <span className="text-xs text-[var(--fg-subtle)]">
            {state.staff.length} member{state.staff.length === 1 ? '' : 's'}
          </span>
        </div>

        {staffMetrics.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="w-5 h-5" />}
            title="No staff accounts yet"
            description="Create login accounts for your hospital photographers so they can add bookings, collect balances, and send WhatsApp updates."
            action={
              <Button onClick={openAddStaff}>
                <Plus className="w-4 h-4" />
                Add First Staff Member
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {staffMetrics.map(({ member, activity, upcomingAssigned }) => (
              <Card key={member.id} className="p-5 sm:p-6 space-y-4">
                {/* Member Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] font-semibold text-sm flex items-center justify-center shrink-0">
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-lg text-[var(--fg)] leading-snug truncate">
                          {member.name}
                        </h3>
                        <Badge tone={member.isActive ? 'success' : 'neutral'}>
                          {member.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </div>
                      <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                        {member.email}
                      </div>
                    </div>
                  </div>

                  <Switch
                    checked={member.isActive}
                    onChange={() => toggleStaffActive(member.id)}
                    aria-label={`Toggle ${member.name} active`}
                  />
                </div>

                {/* 4-Metric Performance Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-[var(--secondary)]/60 border border-[var(--border-subtle)] text-xs tabular-nums">
                  <div>
                    <div className="text-[var(--fg-subtle)]">Today</div>
                    <div className="text-base font-semibold text-[var(--fg)] mt-0.5">
                      {activity.todayCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--fg-subtle)]">Upcoming</div>
                    <div className="text-base font-semibold text-[var(--fg)] mt-0.5">
                      {activity.upcomingCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--fg-subtle)]">Completed</div>
                    <div className="text-base font-semibold text-[var(--success)] mt-0.5">
                      {activity.completedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--fg-subtle)]">Revenue</div>
                    <div className="text-sm font-semibold text-[var(--primary)] mt-1 truncate">
                      {formatINR(activity.revenuePaise)}
                    </div>
                  </div>
                </div>

                {/* Secondary Activity Badges */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--fg-muted)]">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)]">
                    <Calendar className="w-3 h-3 text-[var(--primary)]" />
                    {activity.assignedCount} active shoot{activity.assignedCount === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)]">
                    <Building2 className="w-3 h-3 text-[var(--primary)]" />
                    {activity.hospitalsCount} hospital{activity.hospitalsCount === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)]">
                    <MessageCircle className="w-3 h-3 text-[var(--whatsapp)]" />
                    {activity.whatsappSentCount} WA sent
                  </span>
                  {activity.pendingPaise > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--warning-bg)] text-[var(--warning)] font-medium tabular-nums">
                      Due {formatINR(activity.pendingPaise)}
                    </span>
                  )}
                  {activity.salaryPaidPaise > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[var(--fg)] font-medium tabular-nums">
                      <Receipt className="w-3 h-3 text-[var(--primary)]" />
                      Salary paid: {formatINR(activity.salaryPaidPaise)}
                    </span>
                  )}
                </div>

                {/* Next Assigned Shoots Preview */}
                {upcomingAssigned.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--fg-subtle)]">
                      Next assigned shoots
                    </div>
                    <div className="space-y-1.5">
                      {upcomingAssigned.slice(0, 2).map((b) => {
                        const cust = customerMap.get(b.customerId);
                        const hosp = hospitalMap.get(b.hospitalId);
                        return (
                          <div
                            key={b.id}
                            className="px-3 py-2 rounded-xl bg-[var(--bg)]/70 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-medium text-[var(--fg)]">
                                {cust?.name || 'Customer'}
                              </span>
                              <span className="text-[var(--fg-muted)]">
                                {' '}
                                · {hosp?.name || 'Hospital'}
                              </span>
                            </div>
                            <span className="text-[11px] font-medium text-[var(--primary)] shrink-0 tabular-nums">
                              {b.shootDate === todayISO ? 'Today' : formatDateDisplay(b.shootDate)} ·{' '}
                              {b.shootTime}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Member Actions */}
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => viewStaffBookings(member.id)}
                    >
                      View Their Bookings
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openLogSalaryFlow(member.id)}
                    >
                      <Receipt className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Log Salary
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => openEditStaff(member)}>
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setResetTarget(member);
                        setResetPassValue('');
                        setResetError(null);
                      }}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Reset
                    </Button>
                    {confirmRemoveId === member.id ? (
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            deleteStaff(member.id);
                            setConfirmRemoveId(null);
                          }}
                        >
                          Confirm
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          Keep
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmRemoveId(member.id)}
                        className="text-[var(--danger)]"
                        aria-label={`Remove ${member.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Quick Shoot Assignment & Dispatch Board */}
      <section className="space-y-3.5">
        <div>
          <h2 className="font-heading text-xl text-[var(--fg)]">Assign Upcoming Shoots</h2>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Assigned shoots immediately appear in that staff member&apos;s Today&apos;s Shoots &amp;
            My Bookings.
          </p>
        </div>

        {dispatchBookings.length === 0 ? (
          <Card className="p-6 text-center text-sm text-[var(--fg-muted)]">
            No upcoming shoots scheduled right now.
          </Card>
        ) : (
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {dispatchBookings.map((booking) => {
              const cust = customerMap.get(booking.customerId);
              const hosp = hospitalMap.get(booking.hospitalId);
              const currentOwnerId = getBookingOwnerId(booking);
              const isToday = booking.shootDate === todayISO;

              return (
                <div
                  key={booking.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-[var(--fg)]">
                        {cust?.name || 'Customer'}
                        {booking.babyName ? ` · ${booking.babyName}` : ''}
                      </span>
                      <span className="text-xs text-[var(--fg-subtle)] tabular-nums">
                        {booking.bookingCode}
                      </span>
                      {isToday && <Badge tone="primary">Today</Badge>}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)] truncate">
                      {isToday ? 'Today' : formatDateDisplay(booking.shootDate)} at{' '}
                      {booking.shootTime} · {hosp?.name || 'Hospital'}
                    </div>
                  </div>

                  <div className="w-full sm:w-52 shrink-0">
                    <Select
                      aria-label={`Assign ${booking.bookingCode}`}
                      value={currentOwnerId}
                      onChange={(e) => assignBooking(booking.id, e.target.value)}
                    >
                      <option value="admin">Admin (Studio Owner)</option>
                      {state.staff.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                          {!member.isActive ? ' (Disabled)' : ''}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </section>

      {/* Add / Edit Staff Modal */}
      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={editingStaff ? 'Edit Staff Account' : 'Add Staff Account'}
        subtitle="Staff sign in using the Staff tab on the login page."
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setStaffModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="team-staff-form">
              <Check className="w-4 h-4" />
              {editingStaff ? 'Save Changes' : 'Create Account'}
            </Button>
          </>
        }
      >
        <form id="team-staff-form" onSubmit={handleSaveStaff} className="space-y-4">
          {staffError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {staffError}
            </div>
          )}

          <Field label="Full Name" required>
            <Input
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Priya Nair"
              required
            />
          </Field>

          <Field label="Login Email" required>
            <Input
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="priya@totwaystudios.com"
              required
            />
          </Field>

          <Field
            label={editingStaff ? 'New Password (Optional)' : 'Password'}
            required={!editingStaff}
            hint={
              editingStaff
                ? 'Leave blank to keep their current password.'
                : 'Minimum 6 characters.'
            }
          >
            <div className="relative">
              <Input
                type={showStaffPass ? 'text' : 'password'}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder={editingStaff ? 'Leave blank to keep' : 'Set login password'}
                className="pr-11"
                required={!editingStaff}
              />
              <button
                type="button"
                onClick={() => setShowStaffPass((v) => !v)}
                aria-label={showStaffPass ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer"
              >
                {showStaffPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <Switch
              checked={staffActive}
              onChange={setStaffActive}
              label="Account active"
              description="Disabled staff are signed out and cannot log in until re-enabled."
            />
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Staff Password"
        subtitle={resetTarget ? `${resetTarget.name} (${resetTarget.email})` : undefined}
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="team-reset-pw-form">
              <KeyRound className="w-4 h-4" />
              Update Password
            </Button>
          </>
        }
      >
        <form id="team-reset-pw-form" onSubmit={handleResetPassword} className="space-y-4">
          {resetError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {resetError}
            </div>
          )}
          <Field label="New Password" required hint="Minimum 6 characters.">
            <Input
              type="text"
              value={resetPassValue}
              onChange={(e) => setResetPassValue(e.target.value)}
              placeholder="Enter new password"
              required
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
