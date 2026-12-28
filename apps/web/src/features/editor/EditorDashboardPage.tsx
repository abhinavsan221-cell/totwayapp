import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Phone,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  formatPhoneDisplay,
  getDeadlineCountdownMeta,
  type EditingTask,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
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
  Textarea,
} from '../../components/ui/Primitives';
import {
  EDITING_STATUS_META,
  formatDateDisplay,
  formatDateTimeDisplay,
  formatRoomBadge,
  REMINDER_STAGE_LABELS,
} from '../../utils/formatters';
import { canAssignEditorTask } from '../../utils/permissions';

type SimpleFilterTab = 'todo' | 'completed' | 'all';

export const EditorDashboardPage: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    state,
    updateEditingTask,
    markNotificationsRead,
    openInvoicePreview,
  } = useStudio();

  const nowISO = new Date().toISOString();
  const recipientRole = isAdmin ? 'admin' : 'editor';

  const [filterTab, setFilterTab] = useState<SimpleFilterTab>('todo');
  const [searchQuery, setSearchQuery] = useState('');

  // Calm popups — hidden by default so the main screen stays super clean
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<EditingTask | null>(null);
  const [editedDriveUrl, setEditedDriveUrl] = useState('');
  const [editedNote, setEditedNote] = useState('');

  const [driveTarget, setDriveTarget] = useState<EditingTask | null>(null);
  const [sourceDriveDraft, setSourceDriveDraft] = useState('');

  const tasks = state.editingTasks ?? [];
  const reminders = state.deliveryReminders ?? [];
  const allNotifications = state.notifications ?? [];
  const editors = state.editors ?? [];

  const reminderByInvoiceMap = useMemo(
    () => new Map(reminders.map((r) => [r.invoiceId, r])),
    [reminders]
  );

  const bookingById = useMemo(
    () => new Map(state.bookings.map((b) => [b.id, b])),
    [state.bookings]
  );

  const activeTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const bk = bookingById.get(t.bookingId);
        return bk?.status !== 'cancelled';
      }),
    [tasks, bookingById]
  );

  const detailTask = useMemo(
    () => (detailTaskId ? activeTasks.find((t) => t.id === detailTaskId) ?? null : null),
    [detailTaskId, activeTasks]
  );

  const roleNotifications = useMemo(
    () => allNotifications.filter((n) => n.recipientRole === recipientRole),
    [allNotifications, recipientRole]
  );

  const unreadCount = useMemo(
    () => roleNotifications.filter((n) => !n.isRead).length,
    [roleNotifications]
  );

  const tabCounts = useMemo(() => {
    let todo = 0;
    let completed = 0;
    for (const t of activeTasks) {
      if (t.status === 'completed' || t.status === 'delivered') {
        completed += 1;
      } else {
        todo += 1;
      }
    }
    return { todo, completed, all: activeTasks.length };
  }, [activeTasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        if (filterTab === 'todo') {
          if (t.status === 'completed' || t.status === 'delivered') return false;
        } else if (filterTab === 'completed') {
          if (t.status !== 'completed' && t.status !== 'delivered') return false;
        }
        if (!q) return true;
        return (
          t.customerName.toLowerCase().includes(q) ||
          t.customerPhone.toLowerCase().includes(q) ||
          t.invoiceNumber.toLowerCase().includes(q) ||
          t.packageName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Most urgent / earliest deadline first for To Do; newest completed first for Completed
        if (filterTab === 'completed') {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        const aDone = a.status === 'delivered' ? 2 : a.status === 'completed' ? 1 : 0;
        const bDone = b.status === 'delivered' ? 2 : b.status === 'completed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return a.deliveryDeadline.localeCompare(b.deliveryDeadline);
      });
  }, [activeTasks, filterTab, searchQuery]);

  const openCompleteModal = (task: EditingTask) => {
    setDetailTaskId(null);
    setCompleteTarget(task);
    setEditedDriveUrl(task.editedDriveFolderUrl || '');
    setEditedNote(task.editedPhotosNote || '');
  };

  const handleSaveCompleted = (markDeliveredToo: boolean) => {
    if (!completeTarget) return;
    updateEditingTask(completeTarget.id, {
      status: markDeliveredToo ? 'delivered' : 'completed',
      editedDriveFolderUrl: editedDriveUrl.trim(),
      editedPhotosNote: editedNote.trim(),
    });
    setCompleteTarget(null);
  };

  const openDriveModal = (task: EditingTask) => {
    setDriveTarget(task);
    setSourceDriveDraft(task.driveFolderUrl || '');
  };

  const handleSaveSourceDrive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveTarget) return;
    updateEditingTask(driveTarget.id, {
      driveFolderUrl: sourceDriveDraft.trim(),
    });
    setDriveTarget(null);
  };

  const tabs: Array<{ key: SimpleFilterTab; label: string; count: number }> = [
    { key: 'todo', label: 'To Do', count: tabCounts.todo },
    { key: 'completed', label: 'Completed', count: tabCounts.completed },
    { key: 'all', label: 'All', count: tabCounts.all },
  ];

  const getCardStatusBadge = (task: EditingTask) => {
    if (task.status === 'delivered') {
      return { label: 'Delivered', tone: 'success' as const };
    }
    if (task.status === 'completed') {
      return { label: 'Editing Done', tone: 'primary' as const };
    }
    const countdown = getDeadlineCountdownMeta(task.deliveryDeadline, nowISO, task.status);
    if (task.status === 'overdue' || countdown.tone === 'danger') {
      return { label: countdown.label, tone: 'danger' as const };
    }
    if (countdown.label.startsWith('Due today')) {
      return { label: 'Due Today', tone: 'warning' as const };
    }
    return {
      label: `Due ${formatDateDisplay(task.deliveryDeadline)}`,
      tone: countdown.tone === 'warning' ? ('warning' as const) : ('neutral' as const),
    };
  };

  return (
    <div className="space-y-5">
      {/* Ultra-Clean Header: Title + 1 Alerts Popup Button */}
      <PageHeader
        title="Editor"
        subtitle="Open Google Drive, upload edited photos, and deliver within 3 days."
        actions={
          <Button
            variant={unreadCount > 0 ? 'primary' : 'outline'}
            size="md"
            onClick={() => setAlertsOpen(true)}
          >
            <Bell className="w-4 h-4" />
            <span>Alerts</span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-white/25 tabular-nums">
                {unreadCount}
              </span>
            )}
          </Button>
        }
      />

      {/* Simple 3-Tab Switcher + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5">
          {tabs.map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'opacity-85' : 'text-[var(--fg-subtle)]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer or invoice..."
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

      {/* Simple, Airy 3-Line Task Cards */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="w-5 h-5" />}
          title={filterTab === 'todo' ? 'All caught up!' : 'No editing tasks found'}
          description={
            filterTab === 'todo'
              ? 'No pending photo edits right now. New tasks appear automatically when an invoice is created.'
              : 'Try switching tabs or clearing your search.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredTasks.map((task) => {
            const pill = getCardStatusBadge(task);
            const driveUrl = task.driveFolderUrl?.trim() || '';
            const editedUrl = task.editedDriveFolderUrl?.trim() || '';

            return (
              <Card
                key={task.id}
                onClick={() => setDetailTaskId(task.id)}
                className={`p-4 sm:p-5 space-y-3.5 ${
                  task.status === 'overdue' ? 'border-[var(--danger)]/45' : ''
                }`}
              >
                {/* Line 1: Customer Name + 1 Clear Status / Due Badge */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h3 className="font-heading text-lg text-[var(--fg)] leading-snug truncate">
                      {task.customerName}
                    </h3>
                    {/* Line 2: Package · Invoice # · Shoot Date */}
                    <p className="text-xs text-[var(--fg-muted)] truncate mt-0.5 tabular-nums">
                      {task.packageName} · {task.invoiceNumber} ·{' '}
                      {formatDateDisplay(task.shootDate)}
                    </p>
                  </div>
                  <Badge tone={pill.tone} className="shrink-0">
                    {pill.label}
                  </Badge>
                </div>

                {/* Line 3: Two Clean Buttons Only — Open Drive + 1 Main Action */}
                <div
                  className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {driveUrl ? (
                    <a
                      href={driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3.5 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Open Drive
                      <ExternalLink className="w-3 h-3 text-[var(--fg-subtle)]" />
                    </a>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDriveModal(task)}
                    >
                      <Link2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Add Drive Link
                    </Button>
                  )}

                  {task.status === 'delivered' ? (
                    editedUrl ? (
                      <a
                        href={editedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3.5 rounded-xl bg-[var(--success-bg)] text-[var(--success)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        Edited Folder
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDetailTaskId(task.id)}
                        className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--primary)] cursor-pointer"
                      >
                        Details
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )
                  ) : task.status === 'completed' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => updateEditingTask(task.id, { status: 'delivered' })}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Delivered
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openCompleteModal(task)}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Mark Completed
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Alerts & 3-Day Delivery Reminders Popup (Only opens when user taps Alerts) */}
      <Modal
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Delivery Alerts & Reminders"
        subtitle="Automatic 3-day reminders run in the background for every invoice."
        size="md"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            {unreadCount > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => markNotificationsRead(recipientRole)}
              >
                <CheckCheck className="w-4 h-4" />
                Mark All Read
              </Button>
            ) : (
              <span />
            )}
            <Button variant="primary" onClick={() => setAlertsOpen(false)}>
              Done
            </Button>
          </div>
        }
      >
        {roleNotifications.length === 0 ? (
          <div className="py-8 text-center text-sm text-[var(--fg-muted)]">
            No alerts right now. Reminders fire automatically on Day 0, Day 1, Day 2, Day 3, and Overdue.
          </div>
        ) : (
          <div className="space-y-2.5">
            {roleNotifications.slice(0, 20).map((notif) => {
              const isUrgent = notif.stage === 'overdue' || notif.stage === 'day_3';
              const tone = isUrgent ? 'danger' : notif.stage === 'day_2' ? 'warning' : 'primary';

              return (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (!notif.isRead) markNotificationsRead(recipientRole, notif.id);
                    setAlertsOpen(false);
                    setDetailTaskId(notif.taskId);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    !notif.isRead
                      ? 'bg-[var(--primary)]/8 border-[var(--primary)]/35'
                      : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={tone} className="text-[10px]">
                      {REMINDER_STAGE_LABELS[notif.stage]}
                    </Badge>
                    <span className="text-[11px] text-[var(--fg-subtle)]">
                      {formatDateTimeDisplay(notif.createdAt)}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[var(--fg)]">{notif.customerName}</div>
                  <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{notif.message}</p>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Clean Task Details Sheet (Shows all 9 fields when tapping any card) */}
      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTaskId(null)}
        title={detailTask?.customerName || 'Task Details'}
        subtitle={
          detailTask
            ? `${detailTask.invoiceNumber} · ${detailTask.packageName}`
            : undefined
        }
        size="md"
        footer={
          detailTask && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <Button variant="outline" onClick={() => setDetailTaskId(null)}>
                Close
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {detailTask.status !== 'completed' && detailTask.status !== 'delivered' && (
                  <Button variant="primary" onClick={() => openCompleteModal(detailTask)}>
                    <Upload className="w-4 h-4" />
                    Mark Completed
                  </Button>
                )}
                {detailTask.status !== 'delivered' && (
                  <Button
                    variant={detailTask.status === 'completed' ? 'primary' : 'secondary'}
                    onClick={() => {
                      updateEditingTask(detailTask.id, { status: 'delivered' });
                      setDetailTaskId(null);
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark Delivered
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {detailTask &&
          (() => {
            const statusMeta = EDITING_STATUS_META[detailTask.status];
            const countdown = getDeadlineCountdownMeta(
              detailTask.deliveryDeadline,
              nowISO,
              detailTask.status
            );
            const reminder = reminderByInvoiceMap.get(detailTask.invoiceId);
            const roomLabel = formatRoomBadge(detailTask.roomNumber);
            const sourceDrive = detailTask.driveFolderUrl?.trim() || '';
            const editedDrive = detailTask.editedDriveFolderUrl?.trim() || '';

            return (
              <div className="space-y-4">
                {/* Status & Delivery Deadline Strip */}
                <div className="p-3.5 rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    <Badge tone={countdown.tone}>{countdown.label}</Badge>
                  </div>
                  <div className="text-[11px] text-[var(--fg-muted)] inline-flex items-center gap-1">
                    {reminder?.stopped ? (
                      <>
                        <BellOff className="w-3.5 h-3.5 text-[var(--success)]" />
                        <span>Reminders stopped</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5 text-[var(--primary)]" />
                        <span>3-day reminder active</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Clean 2-Column Info Grid (All Required Fields) */}
                <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xs">
                  <div>
                    <div className="text-[var(--fg-subtle)]">Customer</div>
                    <div className="font-semibold text-[var(--fg)] mt-0.5">
                      {detailTask.customerName}
                    </div>
                  </div>

                  <div>
                    <div className="text-[var(--fg-subtle)]">Phone</div>
                    <a
                      href={`tel:${detailTask.customerPhone.replace(/\s+/g, '')}`}
                      className="font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 mt-0.5 tabular-nums"
                    >
                      <Phone className="w-3 h-3" />
                      {formatPhoneDisplay(detailTask.customerPhone)}
                    </a>
                  </div>

                  <div>
                    <div className="text-[var(--fg-subtle)]">Invoice Number</div>
                    <div className="font-semibold text-[var(--fg)] mt-0.5 tabular-nums">
                      {detailTask.invoiceNumber}
                    </div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">
                      By {detailTask.createdByName}
                    </div>
                  </div>

                  <div>
                    <div className="text-[var(--fg-subtle)]">Invoice Date</div>
                    <div className="font-medium text-[var(--fg)] mt-0.5 tabular-nums">
                      {formatDateDisplay(detailTask.invoiceCreatedAt)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[var(--fg-subtle)]">Package</div>
                    <div className="font-medium text-[var(--fg)] mt-0.5">
                      {detailTask.packageName}
                    </div>
                  </div>

                  <div>
                    <div className="text-[var(--fg-subtle)]">Photoshoot Date</div>
                    <div className="font-medium text-[var(--fg)] mt-0.5 tabular-nums">
                      {formatDateDisplay(detailTask.shootDate)} · {detailTask.shootTime}
                    </div>
                    {roomLabel && (
                      <div className="text-[11px] text-[var(--primary)]">{roomLabel}</div>
                    )}
                  </div>

                  <div className="col-span-2 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-[var(--fg-subtle)]">Expected Delivery Deadline</span>
                    <span className="font-semibold text-[var(--fg)] tabular-nums">
                      {formatDateDisplay(detailTask.deliveryDeadline)}
                    </span>
                  </div>
                </div>

                {/* Google Drive Links */}
                <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--fg)]">Google Drive Folder</span>
                    <button
                      type="button"
                      onClick={() => openDriveModal(detailTask)}
                      className="text-[var(--primary)] hover:underline font-medium cursor-pointer"
                    >
                      {sourceDrive ? 'Edit Link' : 'Add Link'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {sourceDrive ? (
                      <a
                        href={sourceDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3.5 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] font-medium inline-flex items-center gap-1.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[var(--primary)]" />
                        Open Customer Folder
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[var(--fg-muted)]">No folder link added yet.</span>
                    )}

                    {editedDrive && (
                      <a
                        href={editedDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3.5 rounded-xl bg-[var(--success-bg)] text-[var(--success)] font-medium inline-flex items-center gap-1.5"
                      >
                        Open Edited Photos
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {detailTask.editedPhotosNote && (
                    <p className="text-[var(--fg-muted)] pt-1">
                      <span className="font-medium text-[var(--fg)]">Note: </span>
                      {detailTask.editedPhotosNote}
                    </p>
                  )}
                </div>

                {/* Admin-Only Controls (Quietly Tucked Inside Details) */}
                {isAdmin && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {canAssignEditorTask(currentUser) && editors.length > 0 && (
                      <Select
                        aria-label="Assign editor"
                        value={detailTask.assignedEditorId || ''}
                        onChange={(e) =>
                          updateEditingTask(detailTask.id, { assignedEditorId: e.target.value })
                        }
                        className="w-48 h-9 text-xs"
                      >
                        <option value="">Any Editor</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.name}
                          </option>
                        ))}
                      </Select>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openInvoicePreview(detailTask.invoiceId)}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Invoice PDF
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
      </Modal>

      {/* Mark Completed / Upload Edited Photos Modal */}
      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title="Mark Editing Completed"
        subtitle={
          completeTarget
            ? `${completeTarget.customerName} · ${completeTarget.invoiceNumber}`
            : undefined
        }
        size="md"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" type="button" onClick={() => setCompleteTarget(null)}>
              Cancel
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleSaveCompleted(false)}
              >
                <Check className="w-4 h-4" />
                Editing Done
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => handleSaveCompleted(true)}
              >
                <CheckCircle2 className="w-4 h-4" />
                Done &amp; Delivered
              </Button>
            </div>
          </div>
        }
      >
        {completeTarget && (
          <div className="space-y-4">
            {completeTarget.driveFolderUrl?.trim() && (
              <div className="p-3.5 rounded-xl bg-[var(--secondary)]/60 border border-[var(--border)] flex items-center justify-between gap-2 text-xs">
                <span className="text-[var(--fg-muted)]">Customer Drive folder</span>
                <a
                  href={completeTarget.driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                >
                  Open Drive
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            <Field
              label="Edited Photos Drive Link (Optional)"
              hint="Leave blank if uploaded inside the same customer folder."
            >
              <Input
                type="url"
                value={editedDriveUrl}
                onChange={(e) => setEditedDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
              />
            </Field>

            <Field label="Note (Optional)">
              <Textarea
                rows={2}
                value={editedNote}
                onChange={(e) => setEditedNote(e.target.value)}
                placeholder="e.g. 30 retouched portraits uploaded to Drive."
              />
            </Field>
          </div>
        )}
      </Modal>

      {/* Add / Edit Source Google Drive Link Modal */}
      <Modal
        open={Boolean(driveTarget)}
        onClose={() => setDriveTarget(null)}
        title="Customer Google Drive Link"
        subtitle={
          driveTarget ? `${driveTarget.customerName} · ${driveTarget.invoiceNumber}` : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setDriveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="editor-source-drive-form">
              <Check className="w-4 h-4" />
              Save Link
            </Button>
          </>
        }
      >
        <form id="editor-source-drive-form" onSubmit={handleSaveSourceDrive} className="space-y-4">
          <Field label="Google Drive Folder URL">
            <Input
              type="url"
              value={sourceDriveDraft}
              onChange={(e) => setSourceDriveDraft(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
