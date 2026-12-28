import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Package,
  Phone,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  formatPhoneDisplay,
  getDeadlineCountdownMeta,
  type EditingTask,
  type EditingTaskStatus,
  type ReminderStage,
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

type TaskFilterTab = 'all' | 'pending' | 'in_progress' | 'overdue' | 'completed' | 'delivered';

const REMINDER_MILESTONES: Array<{ stage: ReminderStage; short: string }> = [
  { stage: 'day_0', short: 'Day 0' },
  { stage: 'day_1', short: 'Day 1' },
  { stage: 'day_2', short: 'Day 2' },
  { stage: 'day_3', short: 'Day 3' },
];

export const EditorDashboardPage: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isEditor,
    state,
    updateEditingTask,
    runDeliveryReminders,
    markNotificationsRead,
    openInvoicePreview,
  } = useStudio();

  const nowISO = new Date().toISOString();
  const recipientRole = isAdmin ? 'admin' : 'editor';

  const [filterTab, setFilterTab] = useState<TaskFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorFilter, setEditorFilter] = useState<string>('all');
  const [showAllReminders, setShowAllReminders] = useState(false);
  const [notificationsExpanded, setNotificationsExpanded] = useState(true);

  // Complete / Upload Edited Photos Modal
  const [completeTarget, setCompleteTarget] = useState<EditingTask | null>(null);
  const [editedDriveUrl, setEditedDriveUrl] = useState('');
  const [editedNote, setEditedNote] = useState('');

  // Attach / Edit Source Google Drive Link Modal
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

  // Exclude cancelled bookings from active editing workload
  const activeTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const bk = bookingById.get(t.bookingId);
        return bk?.status !== 'cancelled';
      }),
    [tasks, bookingById]
  );

  const roleNotifications = useMemo(() => {
    if (isAdmin && showAllReminders) {
      return allNotifications;
    }
    return allNotifications.filter((n) => n.recipientRole === recipientRole);
  }, [allNotifications, isAdmin, recipientRole, showAllReminders]);

  const unreadCount = useMemo(
    () => allNotifications.filter((n) => n.recipientRole === recipientRole && !n.isRead).length,
    [allNotifications, recipientRole]
  );

  // Clean 4-card summary counts
  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let overdueOrDueToday = 0;
    let completed = 0;
    let delivered = 0;
    let overdueOnly = 0;

    for (const t of activeTasks) {
      if (t.status === 'pending') pending += 1;
      else if (t.status === 'in_progress') inProgress += 1;
      else if (t.status === 'completed') completed += 1;
      else if (t.status === 'delivered') delivered += 1;
      else if (t.status === 'overdue') overdueOnly += 1;

      if (t.status !== 'delivered') {
        const meta = getDeadlineCountdownMeta(t.deliveryDeadline, nowISO, t.status);
        if (meta.tone === 'danger' || meta.label.startsWith('Due today')) {
          overdueOrDueToday += 1;
        }
      }
    }

    return {
      all: activeTasks.length,
      pending,
      inProgress,
      overdueOnly,
      overdueOrDueToday,
      completed,
      delivered,
    };
  }, [activeTasks, nowISO]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        if (filterTab !== 'all' && t.status !== filterTab) return false;
        if (isAdmin && editorFilter !== 'all') {
          if (editorFilter === 'unassigned' && t.assignedEditorId) return false;
          if (editorFilter !== 'unassigned' && t.assignedEditorId !== editorFilter) return false;
        }
        if (!q) return true;
        return (
          t.customerName.toLowerCase().includes(q) ||
          t.customerPhone.toLowerCase().includes(q) ||
          t.invoiceNumber.toLowerCase().includes(q) ||
          t.packageName.toLowerCase().includes(q) ||
          (t.roomNumber?.toLowerCase().includes(q) ?? false) ||
          t.createdByName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Put overdue & undelivered urgent tasks first, then newest invoices
        const rank = (s: EditingTaskStatus) => {
          if (s === 'overdue') return 0;
          if (s === 'pending') return 1;
          if (s === 'in_progress') return 2;
          if (s === 'completed') return 3;
          return 4;
        };
        const rDiff = rank(a.status) - rank(b.status);
        if (rDiff !== 0) return rDiff;
        return a.deliveryDeadline.localeCompare(b.deliveryDeadline);
      });
  }, [activeTasks, filterTab, searchQuery, isAdmin, editorFilter]);

  const openCompleteModal = (task: EditingTask) => {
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

  const filterTabs: Array<{ key: TaskFilterTab; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'in_progress', label: 'In Progress', count: counts.inProgress },
    { key: 'overdue', label: 'Overdue', count: counts.overdueOnly },
    { key: 'completed', label: 'Editing Done', count: counts.completed },
    { key: 'delivered', label: 'Delivered', count: counts.delivered },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={isEditor ? 'Editor Dashboard' : 'Editor & Delivery'}
        subtitle={
          isEditor
            ? 'New invoices arrive here automatically with a 3-day delivery reminder. Open Drive, edit photos, and mark tasks done.'
            : 'Monitor every editing task, Google Drive folder, and automated 3-day customer delivery reminder.'
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => runDeliveryReminders()}
              title="Check 3-day reminder schedule now"
            >
              <RefreshCw className="w-4 h-4 text-[var(--primary)]" />
              <span className="hidden sm:inline">Check Reminders</span>
            </Button>
            <Button
              variant={unreadCount > 0 ? 'primary' : 'secondary'}
              size="md"
              onClick={() => setNotificationsExpanded((v) => !v)}
            >
              <Bell className="w-4 h-4" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Button>
          </div>
        }
      />

      {/* 4-Card Summary Strip */}
      <section aria-label="Editing summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card onClick={() => setFilterTab('pending')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Pending</span>
            <Clock className="w-4 h-4 text-[var(--warning)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {counts.pending}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">Waiting to start</p>
        </Card>

        <Card onClick={() => setFilterTab('in_progress')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">In Progress</span>
            <Sparkles className="w-4 h-4 text-[var(--info)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {counts.inProgress}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">Currently editing</p>
        </Card>

        <Card
          onClick={() => setFilterTab(counts.overdueOnly > 0 ? 'overdue' : 'all')}
          className={`p-4 sm:p-5 ${
            counts.overdueOrDueToday > 0
              ? 'border-[var(--danger)]/35 bg-[var(--danger-bg)]/40'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Due / Overdue</span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                counts.overdueOrDueToday > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'
              }`}
            />
          </div>
          <div
            className={`font-heading text-2xl sm:text-3xl tabular-nums mt-2 leading-none ${
              counts.overdueOrDueToday > 0 ? 'text-[var(--danger)]' : 'text-[var(--fg)]'
            }`}
          >
            {counts.overdueOrDueToday}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">
            {counts.overdueOnly > 0 ? `${counts.overdueOnly} overdue` : 'On schedule'}
          </p>
        </Card>

        <Card onClick={() => setFilterTab('delivered')} className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--success)] tabular-nums mt-2 leading-none">
            {counts.completed + counts.delivered}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1.5">
            {counts.delivered} delivered · {counts.completed} ready
          </p>
        </Card>
      </section>

      {/* Live 3-Day Automated Notifications Panel */}
      {notificationsExpanded && (
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <h2 className="font-heading text-lg text-[var(--fg)] truncate">
                {isAdmin ? '3-Day Delivery Alerts & Reminders' : 'Your Editing Notifications'}
              </h2>
              {unreadCount > 0 && (
                <Badge tone="danger" className="tabular-nums">
                  {unreadCount} new
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAllReminders((v) => !v)}
                  className="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
                >
                  {showAllReminders ? 'Show Admin Alerts Only' : 'Show All Editor + Admin Alerts'}
                </button>
              )}
              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markNotificationsRead(recipientRole)}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark All Read
                </Button>
              )}
            </div>
          </div>

          {roleNotifications.length === 0 ? (
            <div className="py-5 text-center text-xs text-[var(--fg-muted)] rounded-xl bg-[var(--secondary)]/45 border border-[var(--border-subtle)]">
              No delivery alerts right now. Automatic reminders fire on Day 0, Day 1, Day 2, Day 3, and Overdue.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {roleNotifications.slice(0, 12).map((notif) => {
                const isUrgent = notif.stage === 'overdue' || notif.stage === 'day_3';
                const isDay2 = notif.stage === 'day_2';
                const tone = isUrgent ? 'danger' : isDay2 ? 'warning' : 'primary';

                return (
                  <div
                    key={notif.id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                      !notif.isRead && notif.recipientRole === recipientRole
                        ? 'bg-[var(--primary)]/7 border-[var(--primary)]/35'
                        : 'bg-[var(--secondary)]/35 border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={tone} className="text-[10px]">
                          {REMINDER_STAGE_LABELS[notif.stage]}
                        </Badge>
                        {isAdmin && showAllReminders && (
                          <Badge tone="neutral" className="text-[10px] capitalize">
                            To: {notif.recipientRole}
                          </Badge>
                        )}
                        <span className="text-xs font-semibold text-[var(--fg)]">
                          {notif.title}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                        {notif.message}
                      </p>
                      <div className="text-[11px] text-[var(--fg-subtle)]">
                        {formatDateTimeDisplay(notif.createdAt)}
                      </div>
                    </div>

                    {!notif.isRead && notif.recipientRole === recipientRole && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 self-start sm:self-center"
                        onClick={() => markNotificationsRead(recipientRole, notif.id)}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Dismiss
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {filterTabs.map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
          {isAdmin && editors.length > 0 && (
            <Select
              aria-label="Filter by editor"
              value={editorFilter}
              onChange={(e) => setEditorFilter(e.target.value)}
              className="sm:w-44"
            >
              <option value="all">Editor: All</option>
              <option value="unassigned">Unassigned</option>
              {editors.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.name}
                </option>
              ))}
            </Select>
          )}

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, invoice, phone..."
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
      </div>

      {/* Editing Task Cards */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="w-5 h-5" />}
          title="No editing tasks found"
          description={
            activeTasks.length === 0
              ? 'New tasks appear here automatically whenever Admin or Staff creates an invoice.'
              : 'Try another filter or search query.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredTasks.map((task) => {
            const statusMeta = EDITING_STATUS_META[task.status];
            const countdown = getDeadlineCountdownMeta(task.deliveryDeadline, nowISO, task.status);
            const reminder = reminderByInvoiceMap.get(task.invoiceId);
            const firedSet = new Set(reminder?.firedStages ?? ['day_0']);
            const roomLabel = formatRoomBadge(task.roomNumber);
            const sourceDrive = task.driveFolderUrl?.trim() || '';
            const editedDrive = task.editedDriveFolderUrl?.trim() || '';
            const phoneHref = task.customerPhone
              ? `tel:${task.customerPhone.replace(/\s+/g, '')}`
              : undefined;

            return (
              <Card
                key={task.id}
                className={`p-4 sm:p-5 space-y-4 ${
                  task.status === 'overdue' ? 'border-[var(--danger)]/45' : ''
                }`}
              >
                {/* Header: Customer Name, Phone, Invoice #, Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-lg text-[var(--fg)] leading-snug truncate">
                        {task.customerName}
                      </h3>
                      <Badge tone="primary" className="tabular-nums text-[10px]">
                        {task.invoiceNumber}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--fg-muted)]">
                      {phoneHref ? (
                        <a
                          href={phoneHref}
                          className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline tabular-nums font-medium"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          {formatPhoneDisplay(task.customerPhone)}
                        </a>
                      ) : (
                        <span className="tabular-nums">{task.customerPhone}</span>
                      )}
                      <span className="text-[var(--fg-subtle)] inline-flex items-center gap-1">
                        <User className="w-3 h-3" />
                        Invoice by {task.createdByName}
                      </span>
                    </div>
                  </div>

                  <Badge tone={statusMeta.tone} className="shrink-0">
                    {statusMeta.label}
                  </Badge>
                </div>

                {/* Structured Key Details Grid (All Required Fields) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[var(--secondary)]/50 border border-[var(--border-subtle)] text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--fg-subtle)]">
                      Package
                    </div>
                    <div className="font-medium text-[var(--fg)] mt-0.5 truncate inline-flex items-center gap-1 max-w-full">
                      <Package className="w-3 h-3 text-[var(--primary)] shrink-0" />
                      <span className="truncate">{task.packageName}</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--fg-subtle)]">
                      Photoshoot Date
                    </div>
                    <div className="font-medium text-[var(--fg)] mt-0.5 tabular-nums">
                      {formatDateDisplay(task.shootDate)}
                    </div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">
                      {task.shootTime}
                      {roomLabel ? ` · ${roomLabel}` : ''}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--fg-subtle)]">
                      Invoice Created
                    </div>
                    <div className="font-medium text-[var(--fg)] mt-0.5 tabular-nums">
                      {formatDateDisplay(task.invoiceCreatedAt)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--fg-subtle)]">
                      Delivery Deadline
                    </div>
                    <div className="font-semibold text-[var(--fg)] mt-0.5 tabular-nums inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[var(--primary)] shrink-0" />
                      {formatDateDisplay(task.deliveryDeadline)}
                    </div>
                    <div className="mt-1">
                      <Badge tone={countdown.tone} className="text-[10px]">
                        {countdown.label}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Google Drive Source & Completed Folders */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <FolderOpen className="w-4 h-4 text-[var(--primary)] shrink-0" />
                    {sourceDrive ? (
                      <a
                        href={sourceDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[var(--primary)] hover:underline"
                      >
                        Open Customer Google Drive Folder
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-[var(--fg-muted)]">
                        No Google Drive folder link attached yet
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {editedDrive && (
                      <a
                        href={editedDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--success-bg)] text-[var(--success)] font-medium hover:opacity-90"
                      >
                        Edited Photos
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openDriveModal(task)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer"
                    >
                      <Link2 className="w-3 h-3" />
                      {sourceDrive ? 'Edit Link' : 'Add Link'}
                    </button>
                  </div>
                </div>

                {task.editedPhotosNote && (
                  <div className="text-xs text-[var(--fg-muted)] px-1">
                    <span className="font-medium text-[var(--fg)]">Editor Note: </span>
                    {task.editedPhotosNote}
                  </div>
                )}

                {/* 3-Day Automated Reminder Timeline */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fg-subtle)]">
                    <span className="font-medium">3-Day Delivery Reminder Schedule</span>
                    {reminder?.stopped ? (
                      <span className="inline-flex items-center gap-1 text-[var(--success)] font-medium">
                        <BellOff className="w-3 h-3" />
                        Reminders stopped ({reminder.stopReason === 'delivered' ? 'Delivered' : 'Cancelled'})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[var(--primary)] font-medium">
                        <Bell className="w-3 h-3" />
                        Auto-reminders active
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {REMINDER_MILESTONES.map((m) => {
                      const fired = firedSet.has(m.stage);
                      return (
                        <span
                          key={m.stage}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            fired
                              ? m.stage === 'day_3'
                                ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/30'
                                : 'bg-[var(--primary)]/12 text-[var(--primary)] border-[var(--primary)]/30'
                              : 'bg-[var(--secondary)]/50 text-[var(--fg-subtle)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {fired && <Check className="w-2.5 h-2.5" />}
                          {m.short}
                        </span>
                      );
                    })}
                    {firedSet.has('overdue') && task.status !== 'delivered' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger)]/30">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Overdue
                      </span>
                    )}
                    {task.status === 'delivered' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success)]/30">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Delivered
                      </span>
                    )}
                  </div>
                </div>

                {/* Admin Editor Assignment Strip */}
                {canAssignEditorTask(currentUser) && editors.length > 0 && (
                  <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--fg-muted)]">Assigned Editor</span>
                    <Select
                      aria-label={`Assign editor for ${task.invoiceNumber}`}
                      value={task.assignedEditorId || ''}
                      onChange={(e) =>
                        updateEditingTask(task.id, { assignedEditorId: e.target.value })
                      }
                      className="w-44 h-9 text-xs"
                    >
                      <option value="">Any Editor (Shared Queue)</option>
                      {editors.map((ed) => (
                        <option key={ed.id} value={ed.id}>
                          {ed.name}
                          {!ed.isActive ? ' (Disabled)' : ''}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                {/* Workflow Action Buttons */}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
                  {(task.status === 'pending' || task.status === 'overdue') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateEditingTask(task.id, { status: 'in_progress' })}
                    >
                      <Play className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Start Editing
                    </Button>
                  )}

                  {task.status !== 'completed' && task.status !== 'delivered' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openCompleteModal(task)}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload &amp; Mark Completed
                    </Button>
                  )}

                  {task.status !== 'delivered' && (
                    <Button
                      variant={task.status === 'completed' ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => updateEditingTask(task.id, { status: 'delivered' })}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Delivered
                    </Button>
                  )}

                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      onClick={() => openInvoicePreview(task.invoiceId)}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Invoice
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload Completed Photos & Mark Completed Modal */}
      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title="Complete Photo Editing"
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
                Mark Editing Done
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
                <span className="text-[var(--fg-muted)]">Customer Google Drive folder</span>
                <a
                  href={completeTarget.driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline shrink-0"
                >
                  Open Drive
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            <Field
              label="Completed Photos Google Drive Link (Optional)"
              hint="Paste the edited photos subfolder link if separate, or leave blank if uploaded directly inside the customer's folder."
            >
              <Input
                type="url"
                value={editedDriveUrl}
                onChange={(e) => setEditedDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
              />
            </Field>

            <Field label="Editing / Upload Note (Optional)">
              <Textarea
                rows={3}
                value={editedNote}
                onChange={(e) => setEditedNote(e.target.value)}
                placeholder="e.g. 35 retouched photos + album selects uploaded to Drive."
              />
            </Field>

            <p className="text-[11px] text-[var(--fg-subtle)]">
              Tip: Choosing <strong>Done &amp; Delivered</strong> immediately stops all future
              3-day delivery reminders for this invoice.
            </p>
          </div>
        )}
      </Modal>

      {/* Add / Update Source Google Drive Folder Link Modal */}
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
              Save Drive Link
            </Button>
          </>
        }
      >
        <form id="editor-source-drive-form" onSubmit={handleSaveSourceDrive} className="space-y-4">
          <Field
            label="Google Drive Folder URL"
            hint="Shared between Admin and Editor for photo access — never shown on customer invoices or WhatsApp."
          >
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
