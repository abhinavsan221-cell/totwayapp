import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  FileText,
  IndianRupee,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Moon,
  PanelLeftOpen,
  Phone,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { formatINR } from '@totway/shared';
import { useStudio, type NavSection, type ToastItem } from '../../store/StudioContext';
import {
  BOOKING_STATUS_META,
  EDITING_STATUS_META,
  formatDateDisplay,
  getInitials,
  PAYMENT_STATUS_META,
} from '../../utils/formatters';
import { canViewBooking, getDefaultSectionForUser } from '../../utils/permissions';
import { Badge } from '../ui/Primitives';

interface NavItemConfig {
  id: NavSection;
  label: string;
  mobileTitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Home', mobileTitle: 'Home', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', mobileTitle: 'Bookings', icon: CalendarDays },
  { id: 'customers', label: 'Customers', mobileTitle: 'Customers', icon: Users },
  { id: 'invoices', label: 'Money', mobileTitle: 'Money', icon: IndianRupee },
  { id: 'editor', label: 'Editor', mobileTitle: 'Editor', icon: Sparkles },
  { id: 'whatsapp', label: 'WhatsApp', mobileTitle: 'WhatsApp', icon: MessageCircle },
  { id: 'settings', label: 'Studio', mobileTitle: 'Studio', icon: Settings },
];

const STAFF_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Home', mobileTitle: 'Home', icon: LayoutDashboard },
  { id: 'bookings', label: 'My Bookings', mobileTitle: 'My Bookings', icon: CalendarDays },
  { id: 'invoices', label: 'Invoices', mobileTitle: 'Invoices', icon: FileText },
  { id: 'hospitals', label: 'Hospitals', mobileTitle: 'Hospitals', icon: Building2 },
  { id: 'whatsapp', label: 'WhatsApp', mobileTitle: 'WhatsApp', icon: MessageCircle },
];

const EDITOR_NAV_ITEMS: NavItemConfig[] = [
  { id: 'editor', label: 'Editor Dashboard', mobileTitle: 'Editor', icon: Sparkles },
];

const ADMIN_MOBILE_PRIMARY_TABS: NavSection[] = ['dashboard', 'bookings', 'customers', 'invoices'];

const ADMIN_MORE_SHEET_ITEMS: {
  id: NavSection;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'editor', title: 'Editor & Delivery', subtitle: 'Tasks & 3-day reminders', icon: Sparkles },
  { id: 'whatsapp', title: 'WhatsApp', subtitle: 'Send messages & connect', icon: MessageCircle },
  { id: 'settings', title: 'Studio Setup', subtitle: 'Packages, Team & Settings', icon: Settings },
];

const SIDEBAR_STORAGE_KEY = 'totway_sidebar_collapsed_v1';

function normalizeNav(nav: NavSection, isStaff: boolean, isEditor: boolean): NavSection {
  if (isEditor) return 'editor';
  if (isStaff) return nav;
  if (nav === 'galleries' || nav === 'hospitals') return 'customers';
  if (nav === 'payments' || nav === 'expenses') return 'invoices';
  if (nav === 'packages' || nav === 'offers' || nav === 'team') return 'settings';
  return nav;
}

/* -------------------------------------------------------------------------- */
/* Toast Notification Stack                                                    */
/* -------------------------------------------------------------------------- */

const TOAST_TONE_STYLES: Record<
  ToastItem['tone'],
  { icon: React.ComponentType<{ className?: string }>; iconClass: string; borderClass: string }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-[var(--success)]',
    borderClass: 'border-l-[var(--success)]',
  },
  info: {
    icon: Info,
    iconClass: 'text-[var(--primary)]',
    borderClass: 'border-l-[var(--primary)]',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-[var(--warning)]',
    borderClass: 'border-l-[var(--warning)]',
  },
  danger: {
    icon: AlertCircle,
    iconClass: 'text-[var(--danger)]',
    borderClass: 'border-l-[var(--danger)]',
  },
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useStudio();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 md:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-[110] flex flex-col gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => {
        const meta = TOAST_TONE_STYLES[toast.tone];
        const Icon = meta.icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] border-l-4 ${meta.borderClass} shadow-[var(--shadow-float)] totway-toast-enter`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.iconClass}`} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-[var(--fg)] leading-snug">{toast.title}</div>
              {toast.description && (
                <p className="text-xs text-[var(--fg-muted)] mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss"
              className="h-7 w-7 -mr-1.5 -mt-1 rounded-lg flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Role-Aware Quick Search Modal (Ctrl+K)                                      */
/* -------------------------------------------------------------------------- */

interface SearchEntry {
  key: string;
  group: 'Bookings' | 'Customers' | 'Invoices' | 'Hospitals' | 'Editing Tasks';
  title: string;
  subtitle: string;
  meta?: string;
  badgeLabel?: string;
  badgeTone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'whatsapp';
  onSelect: () => void;
  quickCallHref?: string;
  onQuickWhatsApp?: () => void;
}

const QuickSearchModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const {
    currentUser,
    isStaff,
    isEditor,
    state,
    setActiveNav,
    openEditBookingModal,
    openInvoicePreview,
    openWhatsAppComposer,
  } = useStudio();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const hospitalById = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );
  const customerById = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const bookingById = useMemo(
    () => new Map(state.bookings.map((b) => [b.id, b])),
    [state.bookings]
  );

  const visibleBookings = useMemo(
    () => state.bookings.filter((b) => canViewBooking(currentUser, b)),
    [currentUser, state.bookings]
  );

  const entries = useMemo<SearchEntry[]>(() => {
    const q = query.trim().toLowerCase();

    // Editor Quick Search strictly covers Editing Tasks (never financial / Admin records)
    if (isEditor) {
      const tasks = (state.editingTasks ?? []).filter((t) => {
        if (!q) return true;
        return `${t.customerName} ${t.customerPhone} ${t.invoiceNumber} ${t.packageName}`
          .toLowerCase()
          .includes(q);
      });
      return tasks.slice(0, 6).map((t) => {
        const em = EDITING_STATUS_META[t.status];
        return {
          key: `edit-${t.id}`,
          group: 'Editing Tasks',
          title: `${t.customerName} · ${t.invoiceNumber}`,
          subtitle: `${t.packageName} · Due ${formatDateDisplay(t.deliveryDeadline)}`,
          badgeLabel: em.label,
          badgeTone: em.tone,
          onSelect: () => {
            setActiveNav('editor');
            onClose();
          },
        };
      });
    }

    if (!q) {
      return visibleBookings.slice(0, 5).map((b) => {
        const cust = customerById.get(b.customerId);
        const hosp = hospitalById.get(b.hospitalId);
        const sm = BOOKING_STATUS_META[b.status];
        return {
          key: `recent-${b.id}`,
          group: 'Bookings',
          title: `${cust?.name ?? 'Customer'} · ${b.bookingCode}`,
          subtitle: `${formatDateDisplay(b.shootDate)} at ${b.shootTime} · ${hosp?.name ?? 'Hospital'}`,
          meta: formatINR(b.finalAmountPaise),
          badgeLabel: sm.label,
          badgeTone: sm.tone,
          onSelect: () => {
            onClose();
            openEditBookingModal(b.id);
          },
        };
      });
    }

    const bookings: SearchEntry[] = visibleBookings
      .filter((b) => {
        const cust = customerById.get(b.customerId);
        const hosp = hospitalById.get(b.hospitalId);
        return `${b.bookingCode} ${cust?.name ?? ''} ${cust?.whatsappNumber ?? ''} ${b.babyName ?? ''} ${hosp?.name ?? ''}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 5)
      .map((b) => {
        const cust = customerById.get(b.customerId);
        const hosp = hospitalById.get(b.hospitalId);
        const sm = BOOKING_STATUS_META[b.status];
        return {
          key: `bk-${b.id}`,
          group: 'Bookings',
          title: `${cust?.name ?? 'Customer'} · ${b.bookingCode}`,
          subtitle: `${formatDateDisplay(b.shootDate)} · ${b.shootTime} · ${hosp?.name ?? 'Hospital'}`,
          meta: formatINR(b.finalAmountPaise),
          badgeLabel: sm.label,
          badgeTone: sm.tone,
          onSelect: () => {
            onClose();
            openEditBookingModal(b.id);
          },
        };
      });

    const hospitals: SearchEntry[] = state.hospitals
      .filter((h) => `${h.name} ${h.areaCity}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((h) => ({
        key: `hosp-${h.id}`,
        group: 'Hospitals',
        title: h.name,
        subtitle: h.areaCity,
        onSelect: () => {
          setActiveNav('hospitals');
          onClose();
        },
      }));

    // Staff Quick Search strictly covers own bookings + hospitals (no Customers directory or Admin Invoices)
    if (isStaff) {
      return [...bookings, ...hospitals];
    }

    const customers: SearchEntry[] = state.customers
      .filter((c) =>
        `${c.name} ${c.whatsappNumber} ${c.babyName ?? ''}`.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((c) => ({
        key: `cust-${c.id}`,
        group: 'Customers',
        title: c.babyName ? `${c.name} (${c.babyName})` : c.name,
        subtitle: c.whatsappNumber,
        quickCallHref: `tel:${c.whatsappNumber.replace(/\s+/g, '')}`,
        onQuickWhatsApp: () => {
          onClose();
          openWhatsAppComposer({ customerId: c.id, eventKey: 'booking_confirmation' });
        },
        onSelect: () => {
          setActiveNav('customers');
          onClose();
        },
      }));

    const invoices: SearchEntry[] = state.invoices
      .filter((inv) =>
        `${inv.invoiceNumber} ${inv.snapshot.customerName} ${inv.snapshot.bookingCode}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4)
      .map((inv) => {
        const isCancelled = bookingById.get(inv.bookingId)?.status === 'cancelled';
        const pm = PAYMENT_STATUS_META[inv.status];
        return {
          key: `inv-${inv.id}`,
          group: 'Invoices',
          title: `${inv.invoiceNumber} · ${inv.snapshot.customerName}`,
          subtitle: inv.snapshot.packageName,
          meta: formatINR(inv.finalAmountPaise),
          badgeLabel: isCancelled ? 'Cancelled' : pm.label,
          badgeTone: isCancelled ? 'danger' : pm.tone,
          onSelect: () => {
            onClose();
            openInvoicePreview(inv.id);
          },
        };
      });

    return [...bookings, ...customers, ...invoices, ...hospitals];
  }, [
    bookingById,
    customerById,
    hospitalById,
    isStaff,
    onClose,
    openEditBookingModal,
    openInvoicePreview,
    openWhatsAppComposer,
    query,
    setActiveNav,
    state.customers,
    state.hospitals,
    state.invoices,
    visibleBookings,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const groups: SearchEntry['group'][] = isStaff
    ? ['Bookings', 'Hospitals']
    : ['Bookings', 'Customers', 'Invoices', 'Hospitals'];
  let idx = -1;

  const content = (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center p-3 sm:p-6 pt-6 sm:pt-[10vh] no-print"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((p) => (entries.length ? (p + 1) % entries.length : 0));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((p) => (entries.length ? (p - 1 + entries.length) % entries.length : 0));
        } else if (e.key === 'Enter' && entries[selectedIndex]) {
          e.preventDefault();
          entries[selectedIndex]!.onSelect();
        }
      }}
    >
      <div className="fixed inset-0 bg-[#190F0A]/50 backdrop-blur-[2px] totway-backdrop-enter" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl max-h-[80dvh] flex flex-col bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden totway-modal-enter">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] shrink-0">
          <Search className="w-4 h-4 text-[var(--primary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isStaff
                ? 'Search my bookings or hospitals...'
                : 'Search customer, phone, booking ID, or hospital...'
            }
            className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--fg-muted)]">
              No matching results found.
            </div>
          ) : (
            groups.map((g) => {
              const list = entries.filter((e) => e.group === g);
              if (list.length === 0) return null;
              return (
                <div key={g}>
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-subtle)]">
                    {g}
                  </div>
                  <div className="space-y-1">
                    {list.map((item) => {
                      idx += 1;
                      const active = idx === selectedIndex;
                      const current = idx;
                      return (
                        <div
                          key={item.key}
                          onMouseEnter={() => setSelectedIndex(current)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-colors ${
                            active ? 'bg-[var(--primary)]/10' : 'hover:bg-[var(--secondary)]/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={item.onSelect}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-sm font-medium text-[var(--fg)] truncate">
                                {item.title}
                              </span>
                              {item.badgeLabel && (
                                <Badge tone={item.badgeTone ?? 'neutral'}>{item.badgeLabel}</Badge>
                              )}
                            </div>
                            <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                              {item.subtitle}
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.meta && (
                              <span className="text-xs font-semibold tabular-nums text-[var(--fg)]">
                                {item.meta}
                              </span>
                            )}
                            {item.quickCallHref && (
                              <a
                                href={item.quickCallHref}
                                onClick={(e) => e.stopPropagation()}
                                className="h-8 w-8 rounded-lg bg-[var(--secondary)] text-[var(--fg)] flex items-center justify-center"
                              >
                                <Phone className="w-3.5 h-3.5 text-[var(--primary)]" />
                              </a>
                            )}
                            {item.onQuickWhatsApp && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  item.onQuickWhatsApp?.();
                                }}
                                className="h-8 w-8 rounded-lg bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] flex items-center justify-center cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between px-4 py-2 bg-[var(--sidebar)] border-t border-[var(--border)] text-[11px] text-[var(--fg-subtle)] shrink-0">
          <span>Use ↑↓ to browse</span>
          <span className="inline-flex items-center gap-1">
            <CornerDownLeft className="w-3 h-3" /> Enter to open
          </span>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};

/* -------------------------------------------------------------------------- */
/* Permanently Pinned Adaptive Role-Aware AppShell                             */
/* -------------------------------------------------------------------------- */

export interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    currentUser,
    isAdmin,
    isStaff,
    isEditor,
    theme,
    toggleTheme,
    activeNav,
    setActiveNav,
    state,
    openNewBookingModal,
    logout,
  } = useStudio();

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  const navItems = isEditor
    ? EDITOR_NAV_ITEMS
    : isStaff
      ? STAFF_NAV_ITEMS
      : ADMIN_NAV_ITEMS;
  const currentPrimaryNav = normalizeNav(activeNav, isStaff, isEditor);
  const homeSection = getDefaultSectionForUser(currentUser);

  const unreadRoleAlerts = useMemo(() => {
    if (!isAdmin && !isEditor) return 0;
    const role = isAdmin ? 'admin' : 'editor';
    return (state.notifications ?? []).filter((n) => n.recipientRole === role && !n.isRead).length;
  }, [isAdmin, isEditor, state.notifications]);

  const overdueTasksCount = useMemo(() => {
    if (!isAdmin && !isEditor) return 0;
    return (state.editingTasks ?? []).filter((t) => t.status === 'overdue').length;
  }, [isAdmin, isEditor, state.editingTasks]);

  const editorBadgeCount = unreadRoleAlerts > 0 ? unreadRoleAlerts : overdueTasksCount;

  const logoSrc =
    theme === 'dark' ? './assets/totway-logo-light.png' : './assets/totway-logo-dark.png';

  const currentNavItem = useMemo(
    () => navItems.find((item) => item.id === currentPrimaryNav) ?? navItems[0]!,
    [currentPrimaryNav, navItems]
  );

  const isMoreTabActive = isEditor
    ? moreSheetOpen
    : isStaff
      ? moreSheetOpen || currentPrimaryNav === 'hospitals'
      : moreSheetOpen || !ADMIN_MOBILE_PRIMARY_TABS.includes(currentPrimaryNav);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeNav]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMoreSheetOpen(false);
        setTabletDrawerOpen(false);
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMoreSheetOpen(false);
        setTabletDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavigate = (nav: NavSection) => {
    setActiveNav(nav);
    setMoreSheetOpen(false);
    setTabletDrawerOpen(false);
  };

  const renderSidebarNavList = (collapsed: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPrimaryNav === item.id;
        const showEditorCount = item.id === 'editor' && editorBadgeCount > 0;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavigate(item.id)}
            title={collapsed ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={`relative w-full flex items-center ${
              collapsed ? 'justify-center px-0 h-11' : 'gap-3 px-3.5 h-10'
            } rounded-xl text-sm transition-all duration-150 cursor-pointer ${
              isActive
                ? 'bg-[var(--primary)]/12 text-[var(--primary)] font-medium'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--sidebar-hover)]'
            }`}
          >
            <Icon className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
            {showEditorCount && !collapsed && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--danger)] text-white tabular-nums shrink-0">
                {editorBadgeCount}
              </span>
            )}
            {showEditorCount && collapsed && (
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[var(--danger)]" />
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = (collapsed: boolean) => (
    <div className="p-3 border-t border-[var(--border)] shrink-0">
      {collapsed ? (
        <div className="flex flex-col items-center gap-2">
          <div
            title={`${currentUser?.name ?? 'User'}${isStaff ? ' (Staff)' : isEditor ? ' (Editor)' : ''}`}
            className="h-9 w-9 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-semibold flex items-center justify-center"
          >
            {getInitials(currentUser?.name ?? 'User')}
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="h-8 w-8 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(currentUser?.name ?? 'User')}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[var(--fg)] truncate">
                {currentUser?.name ?? 'Studio Admin'}
              </span>
              {isStaff && (
                <Badge tone="primary" className="text-[10px] px-1.5 py-0 shrink-0">
                  Staff
                </Badge>
              )}
              {isEditor && (
                <Badge tone="info" className="text-[10px] px-1.5 py-0 shrink-0">
                  Editor
                </Badge>
              )}
            </div>
            <div className="text-[11px] text-[var(--fg-subtle)] truncate">{currentUser?.email}</div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="h-dvh w-full overflow-hidden bg-[var(--bg)] text-[var(--fg)] flex">
      {/* Desktop Permanently Pinned Sidebar (>= 1024px) */}
      <aside
        className={`hidden lg:flex flex-col h-full shrink-0 bg-[var(--sidebar)] border-r border-[var(--border)] transition-[width] duration-200 ease-out no-print ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-[var(--border)] shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate(homeSection)}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          >
            <img
              src={logoSrc}
              alt={state.settings.business.name}
              className={`object-contain shrink-0 ${sidebarCollapsed ? 'h-8 w-8' : 'h-9 w-auto'}`}
            />
            {!sidebarCollapsed && (
              <span className="font-heading text-base font-medium text-[var(--fg)] truncate">
                {state.settings.business.name}
              </span>
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--sidebar-hover)] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center pt-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="h-8 w-10 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--sidebar-hover)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderSidebarNavList(sidebarCollapsed)}
        {renderSidebarFooter(sidebarCollapsed)}
      </aside>

      {/* Tablet Permanently Pinned Icon Rail (768px - 1023px) */}
      <aside className="hidden md:flex lg:hidden flex-col h-full w-[76px] shrink-0 bg-[var(--sidebar)] border-r border-[var(--border)] no-print">
        <div className="h-16 flex items-center justify-center border-b border-[var(--border)] shrink-0">
          <button
            type="button"
            onClick={() => setTabletDrawerOpen(true)}
            aria-label="Open menu"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--sidebar-hover)] cursor-pointer"
          >
            <PanelLeftOpen className="w-5 h-5" />
          </button>
        </div>
        {renderSidebarNavList(true)}
        {renderSidebarFooter(true)}
      </aside>

      {/* Tablet Slide-Over Drawer */}
      {tabletDrawerOpen && (
        <div className="hidden md:flex lg:hidden fixed inset-0 z-50 no-print">
          <div
            className="fixed inset-0 bg-[#190F0A]/45 backdrop-blur-[2px] totway-backdrop-enter"
            onClick={() => setTabletDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[260px] h-full bg-[var(--sidebar)] border-r border-[var(--border)] shadow-2xl flex flex-col totway-drawer-enter">
            <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--border)] shrink-0">
              <div className="flex items-center gap-2.5">
                <img src={logoSrc} alt={state.settings.business.name} className="h-9 w-auto object-contain" />
                <span className="font-heading text-base text-[var(--fg)]">{state.settings.business.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setTabletDrawerOpen(false)}
                aria-label="Close menu"
                className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--sidebar-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNavList(false)}
            {renderSidebarFooter(false)}
          </aside>
        </div>
      )}

      {/* Right Column: Fixed Header + Independently Scrollable Main + Fixed Mobile Bottom Bar */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Desktop & Tablet Permanently Pinned Top Bar (>= 768px) */}
        <header className="hidden md:flex shrink-0 z-30 h-16 px-6 lg:px-8 items-center justify-between gap-4 bg-[var(--bg)] border-b border-[var(--border)] no-print">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full max-w-sm h-10 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)]/50 text-sm text-[var(--fg-subtle)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Search className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span className="truncate">
                {isEditor
                  ? 'Search editing tasks, invoice, customer...'
                  : isStaff
                    ? 'Search my bookings or hospitals...'
                    : 'Search customer, phone, booking...'}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            {isStaff && (
              <Badge tone="primary" className="hidden sm:inline-flex">
                Staff · {currentUser?.name}
              </Badge>
            )}
            {isEditor && (
              <Badge tone="info" className="hidden sm:inline-flex">
                Editor · {currentUser?.name}
              </Badge>
            )}

            {(isAdmin || isEditor) && (
              <button
                type="button"
                onClick={() => handleNavigate('editor')}
                aria-label="Delivery reminders and notifications"
                title="Editor & Delivery Alerts"
                className="relative h-10 w-10 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)]/50 text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {editorBadgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {editorBadgeCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              className="h-10 w-10 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)]/50 text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
            </button>

            {!isEditor && (
              <button
                type="button"
                onClick={() => openNewBookingModal()}
                className="h-10 px-4 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] text-sm font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.25]" />
                <span>New Booking</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Permanently Pinned Compact Top Bar (< 768px) */}
        <header className="flex md:hidden shrink-0 z-30 h-14 px-3.5 items-center justify-between gap-2 bg-[var(--bg)] border-b border-[var(--border)] no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => handleNavigate(homeSection)}
              className="shrink-0 flex items-center"
            >
              <img src={logoSrc} alt={state.settings.business.name} className="h-7 w-auto object-contain" />
            </button>
            <span className="h-4 w-px bg-[var(--border)] shrink-0" />
            <span className="font-heading text-base font-medium text-[var(--fg)] truncate">
              {currentNavItem.mobileTitle}
            </span>
            {isStaff && (
              <Badge tone="primary" className="text-[10px] px-1.5 py-0 shrink-0">
                Staff
              </Badge>
            )}
            {isEditor && (
              <Badge tone="info" className="text-[10px] px-1.5 py-0 shrink-0">
                Editor
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {(isAdmin || isEditor) && (
              <button
                type="button"
                onClick={() => handleNavigate('editor')}
                aria-label="Delivery alerts"
                className="relative min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {editorBadgeCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--danger)] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {editorBadgeCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Independently Scrollable Main Content */}
        <main
          ref={mainScrollRef}
          className="flex-1 min-w-0 overflow-y-auto overflow-x-clip overscroll-y-contain"
        >
          <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:pb-10">
            {children}
          </div>
        </main>

        {/* Mobile Permanently Pinned Bottom Taskbar (< 768px) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden shrink-0 z-40 bg-[var(--card)] border-t border-[var(--border)] px-1.5 pt-1 pb-safe no-print"
        >
          {isEditor ? (
            /* Editor 2-Tab Focused Bottom Bar */
            <div className="grid grid-cols-2 gap-1 max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => handleNavigate('editor')}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                  !moreSheetOpen ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                }`}
              >
                {!moreSheetOpen && (
                  <span className="absolute top-0.5 h-0.5 w-10 rounded-full bg-[var(--primary)]" />
                )}
                <Sparkles className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-tight">Editor Tasks</span>
              </button>

              <button
                type="button"
                onClick={() => setMoreSheetOpen((v) => !v)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                  moreSheetOpen ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                }`}
              >
                {moreSheetOpen && (
                  <span className="absolute top-0.5 h-0.5 w-10 rounded-full bg-[var(--primary)]" />
                )}
                <User className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-tight">Profile</span>
              </button>
            </div>
          ) : isStaff ? (
            /* Staff 5-Tab Hospital Field App Bottom Bar */
            <div className="grid grid-cols-5 gap-0.5 max-w-lg mx-auto">
              {(
                [
                  { id: 'dashboard' as const, label: 'Home', icon: LayoutDashboard },
                  { id: 'bookings' as const, label: 'Bookings', icon: CalendarDays },
                  { id: 'invoices' as const, label: 'Invoices', icon: FileText },
                  { id: 'whatsapp' as const, label: 'WhatsApp', icon: MessageCircle },
                ]
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = !moreSheetOpen && currentPrimaryNav === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNavigate(tab.id)}
                    className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                      isActive ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute top-0.5 h-0.5 w-7 rounded-full bg-[var(--primary)]" />
                    )}
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-medium leading-tight">{tab.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMoreSheetOpen((v) => !v)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                  isMoreTabActive ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                }`}
              >
                {isMoreTabActive && (
                  <span className="absolute top-0.5 h-0.5 w-7 rounded-full bg-[var(--primary)]" />
                )}
                <User className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-tight">More</span>
              </button>
            </div>
          ) : (
            /* Admin 5-Tab Bottom Bar */
            <div className="grid grid-cols-5 gap-0.5 max-w-lg mx-auto">
              {(
                [
                  { id: 'dashboard' as const, label: 'Home', icon: LayoutDashboard },
                  { id: 'bookings' as const, label: 'Bookings', icon: CalendarDays },
                  { id: 'customers' as const, label: 'Customers', icon: Users },
                  { id: 'invoices' as const, label: 'Money', icon: IndianRupee },
                ]
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = !moreSheetOpen && currentPrimaryNav === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNavigate(tab.id)}
                    className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                      isActive ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute top-0.5 h-0.5 w-7 rounded-full bg-[var(--primary)]" />
                    )}
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-medium leading-tight">{tab.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMoreSheetOpen((v) => !v)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer ${
                  isMoreTabActive ? 'text-[var(--primary)]' : 'text-[var(--fg-muted)]'
                }`}
              >
                {isMoreTabActive && (
                  <span className="absolute top-0.5 h-0.5 w-7 rounded-full bg-[var(--primary)]" />
                )}
                <LayoutGrid className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-tight">More</span>
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Mobile Floating "+ New Booking" Button (Admin & Staff only, hidden on Home) */}
      {!isEditor && !moreSheetOpen && !searchOpen && currentPrimaryNav !== 'dashboard' && (
        <button
          type="button"
          onClick={() => openNewBookingModal()}
          aria-label="New booking"
          className="md:hidden fixed bottom-20 right-4 z-30 min-h-[48px] px-4 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] active:scale-95 text-sm font-semibold inline-flex items-center gap-1.5 shadow-[0_10px_28px_-4px_rgba(168,124,81,0.55)] cursor-pointer no-print"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Booking</span>
        </button>
      )}

      {/* Mobile Bottom Sheet ("More" for Admin / Staff, "Profile" for Editor) */}
      {moreSheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex items-end no-print">
          <div
            className="fixed inset-0 bg-[#190F0A]/50 backdrop-blur-[2px] totway-backdrop-enter"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div className="relative z-10 w-full bg-[var(--bg)] border-t border-[var(--border)] rounded-t-3xl shadow-2xl overflow-hidden totway-modal-enter">
            <div className="pt-2.5 pb-3 px-5 bg-[var(--card)] border-b border-[var(--border)]">
              <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-xl text-[var(--fg)]">
                  {isEditor ? 'Editor Profile' : isStaff ? 'Staff Menu' : 'More'}
                </h2>
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(false)}
                  className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--fg-muted)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 pb-safe">
              {isEditor ? (
                <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] font-semibold text-sm flex items-center justify-center shrink-0">
                    {getInitials(currentUser?.name ?? 'Editor')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--fg)] truncate">
                        {currentUser?.name}
                      </span>
                      <Badge tone="info">Editor</Badge>
                    </div>
                    <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                      {currentUser?.email}
                    </div>
                  </div>
                </div>
              ) : isStaff ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('hospitals')}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                      currentPrimaryNav === 'hospitals'
                        ? 'bg-[var(--primary)]/12 border-[var(--primary)]/35'
                        : 'bg-[var(--card)] border-[var(--border)]'
                    }`}
                  >
                    <div className="h-10 w-10 rounded-xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-[var(--fg)]">Hospitals</div>
                      <div className="text-xs text-[var(--fg-muted)]">
                        View studio hospitals &amp; contacts
                      </div>
                    </div>
                  </button>

                  <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center gap-3">
                    <div className="h-11 w-11 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] font-semibold text-sm flex items-center justify-center shrink-0">
                      {getInitials(currentUser?.name ?? 'Staff')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--fg)] truncate">
                          {currentUser?.name}
                        </span>
                        <Badge tone="primary">Staff</Badge>
                      </div>
                      <div className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                        {currentUser?.email}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {ADMIN_MORE_SHEET_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentPrimaryNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        className={`p-3.5 rounded-2xl border text-left flex flex-col gap-2 cursor-pointer ${
                          isActive
                            ? 'bg-[var(--primary)]/12 border-[var(--primary)]/35'
                            : 'bg-[var(--card)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="h-9 w-9 rounded-xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center">
                            <Icon className="w-[18px] h-[18px]" />
                          </div>
                          {item.id === 'editor' && editorBadgeCount > 0 && (
                            <Badge tone="danger" className="tabular-nums text-[10px]">
                              {editorBadgeCount}
                            </Badge>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[var(--fg)]">{item.title}</div>
                          <div className="text-xs text-[var(--fg-muted)] mt-0.5">{item.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  logout();
                }}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--card)] border border-[var(--border)] text-sm font-medium text-[var(--danger)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastStack />
    </div>
  );
};
