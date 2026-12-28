import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { formatINR, type EditorMember, type StaffMember } from '@totway/shared';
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
    upsertStaff,
    toggleStaffActive,
    resetStaffPassword,
    deleteStaff,
    upsertEditor,
    toggleEditorActive,
    resetEditorPassword,
    deleteEditor,
    assignBooking,
    viewStaffBookings,
    openLogSalaryFlow,
  } = useStudio();

  const todayISO = getTodayISO();

  // Detail modal when tapping any staff card
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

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

  // Add / Edit Editor Modal
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [editingEditor, setEditingEditor] = useState<EditorMember | null>(null);
  const [editorName, setEditorName] = useState('');
  const [editorEmail, setEditorEmail] = useState('');
  const [editorPassword, setEditorPassword] = useState('');
  const [showEditorPass, setShowEditorPass] = useState(false);
  const [editorActive, setEditorActive] = useState(true);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Reset Editor Password & Remove Confirm
  const [resetEditorTarget, setResetEditorTarget] = useState<EditorMember | null>(null);
  const [resetEditorPassValue, setResetEditorPassValue] = useState('');
  const [resetEditorError, setResetEditorError] = useState<string | null>(null);
  const [confirmRemoveEditorId, setConfirmRemoveEditorId] = useState<string | null>(null);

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

  const selectedDetail = useMemo(
    () =>
      selectedStaffId
        ? staffMetrics.find((item) => item.member.id === selectedStaffId) ?? null
        : null,
    [selectedStaffId, staffMetrics]
  );

  // Compact dispatch list: Today + Upcoming shoots
  const dispatchBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.status !== 'cancelled' && b.shootDate >= todayISO)
      .sort((a, b) =>
        a.shootDate !== b.shootDate
          ? a.shootDate.localeCompare(b.shootDate)
          : compareTimeSlots(a.shootTime, b.shootTime)
      )
      .slice(0, 6);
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
    setSelectedStaffId(null);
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

  const openAddEditor = () => {
    setEditingEditor(null);
    setEditorName('');
    setEditorEmail('');
    setEditorPassword('');
    setShowEditorPass(false);
    setEditorActive(true);
    setEditorError(null);
    setEditorModalOpen(true);
  };

  const openEditEditor = (ed: EditorMember) => {
    setEditingEditor(ed);
    setEditorName(ed.name);
    setEditorEmail(ed.email);
    setEditorPassword('');
    setShowEditorPass(false);
    setEditorActive(ed.isActive);
    setEditorError(null);
    setEditorModalOpen(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);
    const res = upsertEditor({
      id: editingEditor?.id,
      name: editorName,
      email: editorEmail,
      password: editorPassword || undefined,
      isActive: editorActive,
    });
    if (!res.ok) {
      setEditorError(res.error || 'Could not save editor account.');
      return;
    }
    setEditorModalOpen(false);
  };

  const handleResetEditorPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEditorTarget) return;
    setResetEditorError(null);
    const res = resetEditorPassword(resetEditorTarget.id, resetEditorPassValue);
    if (!res.ok) {
      setResetEditorError(res.error || 'Could not update password.');
      return;
    }
    setResetEditorTarget(null);
    setResetEditorPassValue('');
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Staff"
        subtitle="Tap any photographer to view full stats, log salary, or edit their account."
        actions={
          <Button onClick={openAddStaff}>
            <Plus className="w-4 h-4" />
            Add Staff
          </Button>
        }
      />

      {/* Airy Staff Cards (3 essentials on surface; tap card for full details & actions) */}
      {staffMetrics.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-5 h-5" />}
          title="No staff accounts yet"
          description="Add login accounts for your photographers so they can book shoots and message families."
          action={
            <Button onClick={openAddStaff}>
              <Plus className="w-4 h-4" />
              Add First Staff
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {staffMetrics.map(({ member, activity }) => (
            <Card
              key={member.id}
              onClick={() => setSelectedStaffId(member.id)}
              className="p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-full bg-[var(--primary)]/14 text-[var(--primary)] font-semibold text-sm flex items-center justify-center shrink-0">
                    {getInitials(member.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading text-lg text-[var(--fg)] leading-snug truncate">
                        {member.name}
                      </h3>
                      {!member.isActive && <Badge tone="neutral">Paused</Badge>}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)] truncate">{member.email}</div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-1.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Switch
                    checked={member.isActive}
                    onChange={() => toggleStaffActive(member.id)}
                    aria-label={`Toggle ${member.name} active`}
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--fg-muted)] tabular-nums">
                  <span className="font-medium text-[var(--fg)]">
                    {activity.assignedCount} shoot{activity.assignedCount === 1 ? '' : 's'}
                  </span>
                  {activity.todayCount > 0 && (
                    <span className="text-[var(--primary)] font-medium">
                      · {activity.todayCount} today
                    </span>
                  )}
                  <span>· {formatINR(activity.revenuePaise)}</span>
                </div>

                <span className="inline-flex items-center gap-0.5 text-[var(--primary)] font-medium shrink-0">
                  Details
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Photo Editors Management Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg sm:text-xl text-[var(--fg)]">Photo Editors</h2>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              Editors sign in via the Editor tab, receive automatic tasks for every invoice, and manage 3-day delivery deadlines.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={openAddEditor}>
            <Plus className="w-4 h-4" />
            Add Editor
          </Button>
        </div>

        {(state.editors ?? []).length === 0 ? (
          <Card className="p-6 text-center space-y-2.5">
            <p className="text-sm text-[var(--fg-muted)]">No editor accounts added yet.</p>
            <Button size="sm" onClick={openAddEditor}>
              <Plus className="w-4 h-4" />
              Add Photo Editor
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(state.editors ?? []).map((editor) => {
              const allTasks = state.editingTasks ?? [];
              const activeCount = allTasks.filter(
                (t) =>
                  t.assignedEditorId === editor.id &&
                  t.status !== 'delivered' &&
                  t.status !== 'completed'
              ).length;
              const completedCount = allTasks.filter(
                (t) =>
                  t.assignedEditorId === editor.id &&
                  (t.status === 'completed' || t.status === 'delivered')
              ).length;

              return (
                <Card key={editor.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-[var(--info-bg)] text-[var(--info)] font-semibold text-xs flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-heading text-base sm:text-lg text-[var(--fg)] truncate">
                            {editor.name}
                          </h3>
                          {!editor.isActive && <Badge tone="neutral">Paused</Badge>}
                        </div>
                        <div className="text-xs text-[var(--fg-muted)] truncate">{editor.email}</div>
                      </div>
                    </div>

                    <Switch
                      checked={editor.isActive}
                      onChange={() => toggleEditorActive(editor.id)}
                      aria-label={`Toggle ${editor.name} active`}
                    />
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[var(--fg-muted)] tabular-nums">
                      <span className="font-medium text-[var(--fg)]">{activeCount} active</span>
                      {' · '}
                      <span>{completedCount} completed</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => openEditEditor(editor)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setResetEditorTarget(editor);
                          setResetEditorPassValue('');
                          setResetEditorError(null);
                        }}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Password
                      </Button>
                      {confirmRemoveEditorId === editor.id ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            deleteEditor(editor.id);
                            setConfirmRemoveEditorId(null);
                          }}
                        >
                          Confirm
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${editor.name}`}
                          onClick={() => setConfirmRemoveEditorId(editor.id)}
                          className="text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Compact Assign Upcoming Shoots List */}
      <section className="space-y-3">
        <div>
          <h2 className="font-heading text-lg sm:text-xl text-[var(--fg)]">
            Assign Upcoming Shoots
          </h2>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Assigned shoots appear directly in that photographer&apos;s app.
          </p>
        </div>

        {dispatchBookings.length === 0 ? (
          <Card className="p-6 text-center text-sm text-[var(--fg-muted)]">
            No upcoming shoots to assign right now.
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
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--fg)] truncate">
                      {cust?.name || 'Customer'}
                      {booking.babyName ? ` · ${booking.babyName}` : ''}
                    </div>
                    <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                      <span className={isToday ? 'text-[var(--primary)] font-medium' : ''}>
                        {isToday ? 'Today' : formatDateDisplay(booking.shootDate)} ·{' '}
                        {booking.shootTime}
                      </span>
                      {' · '}
                      {hosp?.name || 'Hospital'}
                    </div>
                  </div>

                  <div className="w-full sm:w-48 shrink-0">
                    <Select
                      aria-label={`Assign ${booking.bookingCode}`}
                      value={currentOwnerId}
                      onChange={(e) => assignBooking(booking.id, e.target.value)}
                    >
                      <option value="admin">Admin</option>
                      {state.staff.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                          {!member.isActive ? ' (Paused)' : ''}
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

      {/* Staff Detail & Actions Sheet (tapping any staff card) */}
      <Modal
        open={Boolean(selectedDetail)}
        onClose={() => {
          setSelectedStaffId(null);
          setConfirmRemoveId(null);
        }}
        title={selectedDetail?.member.name || 'Staff Details'}
        subtitle={selectedDetail?.member.email}
        size="md"
        footer={
          selectedDetail && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div>
                {confirmRemoveId === selectedDetail.member.id ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteStaff(selectedDetail.member.id);
                        setConfirmRemoveId(null);
                        setSelectedStaffId(null);
                      }}
                    >
                      Confirm Remove
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmRemoveId(null)}>
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmRemoveId(selectedDetail.member.id)}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = selectedDetail.member;
                    setSelectedStaffId(null);
                    setResetTarget(target);
                    setResetPassValue('');
                    setResetError(null);
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Reset Password
                </Button>
                <Button size="sm" onClick={() => openEditStaff(selectedDetail.member)}>
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedDetail && (
          <div className="space-y-5">
            {/* Clean 4-stat summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-[var(--secondary)]/60 border border-[var(--border-subtle)] text-xs tabular-nums">
              <div>
                <div className="text-[var(--fg-subtle)]">Today</div>
                <div className="text-base font-semibold text-[var(--fg)] mt-0.5">
                  {selectedDetail.activity.todayCount}
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)]">Upcoming</div>
                <div className="text-base font-semibold text-[var(--fg)] mt-0.5">
                  {selectedDetail.activity.upcomingCount}
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)]">Completed</div>
                <div className="text-base font-semibold text-[var(--success)] mt-0.5">
                  {selectedDetail.activity.completedCount}
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)]">Revenue</div>
                <div className="text-sm font-semibold text-[var(--primary)] mt-1 truncate">
                  {formatINR(selectedDetail.activity.revenuePaise)}
                </div>
              </div>
            </div>

            {/* Extra activity line */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)]">
                <Building2 className="w-3 h-3 text-[var(--primary)]" />
                {selectedDetail.activity.hospitalsCount} hospitals added
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)]">
                <MessageCircle className="w-3 h-3 text-[var(--whatsapp)]" />
                {selectedDetail.activity.whatsappSentCount} WA sent
              </span>
              {selectedDetail.activity.salaryPaidPaise > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] tabular-nums">
                  <Receipt className="w-3 h-3 text-[var(--primary)]" />
                  Salary paid: {formatINR(selectedDetail.activity.salaryPaidPaise)}
                </span>
              )}
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  const id = selectedDetail.member.id;
                  setSelectedStaffId(null);
                  viewStaffBookings(id);
                }}
              >
                <Calendar className="w-4 h-4 text-[var(--primary)]" />
                View Bookings
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  const id = selectedDetail.member.id;
                  setSelectedStaffId(null);
                  openLogSalaryFlow(id);
                }}
              >
                <Receipt className="w-4 h-4 text-[var(--primary)]" />
                Log Monthly Salary
              </Button>
            </div>

            {/* Next Assigned Shoots */}
            {selectedDetail.upcomingAssigned.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--fg-muted)]">Upcoming Shoots</div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                  {selectedDetail.upcomingAssigned.slice(0, 3).map((b) => {
                    const cust = customerMap.get(b.customerId);
                    const hosp = hospitalMap.get(b.hospitalId);
                    return (
                      <div
                        key={b.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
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
          </div>
        )}
      </Modal>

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

      {/* Add / Edit Editor Account Modal */}
      <Modal
        open={editorModalOpen}
        onClose={() => setEditorModalOpen(false)}
        title={editingEditor ? 'Edit Editor Account' : 'Add Editor Account'}
        subtitle="Editors sign in using the Editor tab on the login page."
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setEditorModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="team-editor-form">
              <Check className="w-4 h-4" />
              {editingEditor ? 'Save Changes' : 'Create Editor Account'}
            </Button>
          </>
        }
      >
        <form id="team-editor-form" onSubmit={handleSaveEditor} className="space-y-4">
          {editorError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {editorError}
            </div>
          )}

          <Field label="Full Name" required>
            <Input
              value={editorName}
              onChange={(e) => setEditorName(e.target.value)}
              placeholder="e.g. Arjun Verma"
              required
            />
          </Field>

          <Field label="Login Email" required>
            <Input
              type="email"
              value={editorEmail}
              onChange={(e) => setEditorEmail(e.target.value)}
              placeholder="arjun@totwaystudios.com"
              required
            />
          </Field>

          <Field
            label={editingEditor ? 'New Password (Optional)' : 'Password'}
            required={!editingEditor}
            hint={
              editingEditor
                ? 'Leave blank to keep their current password.'
                : 'Minimum 6 characters.'
            }
          >
            <div className="relative">
              <Input
                type={showEditorPass ? 'text' : 'password'}
                value={editorPassword}
                onChange={(e) => setEditorPassword(e.target.value)}
                placeholder={editingEditor ? 'Leave blank to keep' : 'Set login password'}
                className="pr-11"
                required={!editingEditor}
              />
              <button
                type="button"
                onClick={() => setShowEditorPass((v) => !v)}
                aria-label={showEditorPass ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer"
              >
                {showEditorPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <Switch
              checked={editorActive}
              onChange={setEditorActive}
              label="Account active"
              description="Disabled editors are signed out and cannot log in until re-enabled."
            />
          </div>
        </form>
      </Modal>

      {/* Reset Editor Password Modal */}
      <Modal
        open={Boolean(resetEditorTarget)}
        onClose={() => setResetEditorTarget(null)}
        title="Reset Editor Password"
        subtitle={
          resetEditorTarget ? `${resetEditorTarget.name} (${resetEditorTarget.email})` : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setResetEditorTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="team-reset-editor-pw-form">
              <KeyRound className="w-4 h-4" />
              Update Password
            </Button>
          </>
        }
      >
        <form
          id="team-reset-editor-pw-form"
          onSubmit={handleResetEditorPassword}
          className="space-y-4"
        >
          {resetEditorError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {resetEditorError}
            </div>
          )}
          <Field label="New Password" required hint="Minimum 6 characters.">
            <Input
              type="text"
              value={resetEditorPassValue}
              onChange={(e) => setResetEditorPassValue(e.target.value)}
              placeholder="Enter new password"
              required
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
