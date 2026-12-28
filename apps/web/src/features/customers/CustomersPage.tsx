import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderClosed,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatINR, type Customer } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { computeCustomerSummary } from '../../store/studioLogic';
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
import { BabyPhotoUploader } from '../../components/shared/BabyPhotoUploader';
import { ExcelExportModal } from '../../components/shared/ExcelExportModal';
import { ProfilePhotoLightbox } from '../../components/shared/ProfilePhotoLightbox';
import {
  BOOKING_STATUS_META,
  formatDateDisplay,
  getInitials,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '../../utils/formatters';

export interface CustomersPageProps {
  initialTab?: 'customers' | 'drive';
  hideTopTabs?: boolean;
}

type MainTab = 'customers' | 'drive';
type ProfileHistoryTab = 'bookings' | 'invoices' | 'payments';
type DriveFilter = 'all' | 'linked' | 'missing';

function buildSuggestedFolderName(
  pattern: string,
  params: {
    customerName: string;
    bookingCode: string;
    babyName?: string;
    shootDate: string;
  }
): string {
  const safePattern = pattern.trim() || '{customerName} - {bookingCode}';
  return safePattern
    .replace(/\{customerName\}/gi, params.customerName)
    .replace(/\{bookingCode\}/gi, params.bookingCode)
    .replace(/\{babyName\}/gi, params.babyName || 'Baby')
    .replace(/\{shootDate\}/gi, params.shootDate);
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  initialTab = 'customers',
  hideTopTabs = false,
}) => {
  const {
    state,
    upsertCustomer,
    updateCustomerDriveLink,
    openNewBookingModal,
    openInvoicePreview,
    openWhatsAppComposer,
    notify,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<MainTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  // Customer Profile Modal
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [historyTab, setHistoryTab] = useState<ProfileHistoryTab>('bookings');
  const [editingProfile, setEditingProfile] = useState(false);
  const [driveUrlDraft, setDriveUrlDraft] = useState('');
  const [profileDriveSaved, setProfileDriveSaved] = useState(false);

  // Edit Customer Form
  const [editName, setEditName] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editBabyName, setEditBabyName] = useState('');
  const [editPrimaryHospitalId, setEditPrimaryHospitalId] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Add Customer Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('+91 ');
  const [newEmail, setNewEmail] = useState('');
  const [newBabyName, setNewBabyName] = useState('');
  const [newBabyPhoto, setNewBabyPhoto] = useState<string | undefined>(undefined);
  const [newHospitalId, setNewHospitalId] = useState('');
  const [newDriveUrl, setNewDriveUrl] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  // Inline Backup Drive Link Drafts right next to each Customer
  const [inlineCustomerDrive, setInlineCustomerDrive] = useState<Record<string, string>>({});
  const [inlineCustomerSavedId, setInlineCustomerSavedId] = useState<string | null>(null);
  const [lightboxCustomer, setLightboxCustomer] = useState<{
    customer: Customer;
    hospitalName?: string;
  } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  // Drive Folders Tab State
  const [driveFilter, setDriveFilter] = useState<DriveFilter>('all');
  const [driveSearch, setDriveSearch] = useState('');
  const [driveDrafts, setDriveDrafts] = useState<Record<string, string>>({});
  const [driveErrors, setDriveErrors] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync active tab whenever initialTab prop changes
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const hospitalMap = useMemo(
    () => new Map(state.hospitals.map((h) => [h.id, h])),
    [state.hospitals]
  );
  const customerMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );
  const packageMap = useMemo(
    () => new Map(state.packages.map((p) => [p.id, p])),
    [state.packages]
  );
  const invoiceByBookingMap = useMemo(
    () => new Map(state.invoices.map((inv) => [inv.bookingId, inv])),
    [state.invoices]
  );

  const bookingMap = useMemo(
    () => new Map(state.bookings.map((b) => [b.id, b])),
    [state.bookings]
  );

  // Customer summaries (excludes cancelled bookings from shoot count & pending balance)
  const customerSummaries = useMemo(() => {
    return state.customers.map((customer) =>
      computeCustomerSummary(customer, state.bookings, hospitalMap)
    );
  }, [state.customers, state.bookings, hospitalMap]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customerSummaries;
    return customerSummaries.filter(({ customer, bookings, primaryHospital }) => {
      return (
        customer.name.toLowerCase().includes(q) ||
        customer.whatsappNumber.toLowerCase().includes(q) ||
        (customer.babyName?.toLowerCase().includes(q) ?? false) ||
        (primaryHospital?.name.toLowerCase().includes(q) ?? false) ||
        bookings.some((b) => b.bookingCode.toLowerCase().includes(q))
      );
    });
  }, [customerSummaries, searchQuery]);

  // Selected Customer Profile Data
  const selectedSummary = useMemo(
    () =>
      selectedCustomerId
        ? customerSummaries.find((s) => s.customer.id === selectedCustomerId) ?? null
        : null,
    [customerSummaries, selectedCustomerId]
  );

  const selectedInvoices = useMemo(
    () =>
      selectedCustomerId
        ? state.invoices
            .filter((i) => i.customerId === selectedCustomerId)
            .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
        : [],
    [state.invoices, selectedCustomerId]
  );

  const selectedPayments = useMemo(
    () =>
      selectedCustomerId
        ? state.payments
            .filter((p) => p.customerId === selectedCustomerId)
            .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
        : [],
    [state.payments, selectedCustomerId]
  );

  useEffect(() => {
    if (!selectedSummary) return;
    const c = selectedSummary.customer;
    setDriveUrlDraft(c.driveFolderUrl || selectedSummary.bookings[0]?.driveFolderUrl || '');
    setProfileDriveSaved(false);
    setEditName(c.name);
    setEditWhatsapp(c.whatsappNumber);
    setEditEmail(c.email || '');
    setEditBabyName(c.babyName || '');
    setEditPrimaryHospitalId(c.primaryHospitalId || '');
    setEditNotes(c.notes || '');
    setEditingProfile(false);
    setHistoryTab('bookings');
  }, [selectedCustomerId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drive Folders Tab Data
  const namingPattern = state.settings.storage.driveFolderNamingPattern;
  const rootFolderUrl = state.settings.storage.driveRootFolderUrl;

  const activeShoots = useMemo(
    () =>
      state.bookings
        .filter((b) => b.status !== 'cancelled')
        .slice()
        .sort((a, b) => b.shootDate.localeCompare(a.shootDate)),
    [state.bookings]
  );

  const driveCounts = useMemo(() => {
    let linked = 0;
    let missing = 0;
    for (const bk of activeShoots) {
      const cust = customerMap.get(bk.customerId);
      const hasLink = Boolean(bk.driveFolderUrl?.trim() || cust?.driveFolderUrl?.trim());
      if (hasLink) linked += 1;
      else missing += 1;
    }
    return { all: activeShoots.length, linked, missing };
  }, [activeShoots, customerMap]);

  const filteredDriveShoots = useMemo(() => {
    const q = driveSearch.trim().toLowerCase();
    return activeShoots.filter((bk) => {
      const cust = customerMap.get(bk.customerId);
      const hasLink = Boolean(bk.driveFolderUrl?.trim() || cust?.driveFolderUrl?.trim());
      if (driveFilter === 'linked' && !hasLink) return false;
      if (driveFilter === 'missing' && hasLink) return false;
      if (!q) return true;
      return (
        bk.bookingCode.toLowerCase().includes(q) ||
        (cust?.name.toLowerCase().includes(q) ?? false) ||
        (bk.babyName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [activeShoots, customerMap, driveFilter, driveSearch]);

  // Handlers
  const handleQuickBabyPhotoChange = (nextPhoto: string | undefined) => {
    if (!selectedSummary) return;
    const c = selectedSummary.customer;
    upsertCustomer({
      id: c.id,
      name: c.name,
      whatsappNumber: c.whatsappNumber,
      alternatePhone: c.alternatePhone,
      email: c.email,
      babyName: c.babyName,
      babyPhotoUrl: nextPhoto,
      primaryHospitalId: c.primaryHospitalId,
      driveFolderUrl: c.driveFolderUrl,
      notes: c.notes,
    });
  };

  const handleSaveProfileEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary || !editName.trim() || !editWhatsapp.trim()) return;
    const c = selectedSummary.customer;
    upsertCustomer({
      id: c.id,
      name: editName.trim(),
      whatsappNumber: editWhatsapp.trim(),
      alternatePhone: c.alternatePhone,
      email: editEmail.trim() || undefined,
      babyName: editBabyName.trim() || undefined,
      babyPhotoUrl: c.babyPhotoUrl,
      primaryHospitalId: editPrimaryHospitalId || undefined,
      driveFolderUrl: c.driveFolderUrl,
      notes: editNotes.trim() || undefined,
    });
    setEditingProfile(false);
  };

  const handleSaveProfileDriveLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary) return;
    updateCustomerDriveLink(
      selectedSummary.customer.id,
      driveUrlDraft.trim(),
      selectedSummary.bookings[0]?.id
    );
    setProfileDriveSaved(true);
    window.setTimeout(() => setProfileDriveSaved(false), 2000);
  };

  const openAddCustomerModal = () => {
    setNewName('');
    setNewWhatsapp('+91 ');
    setNewEmail('');
    setNewBabyName('');
    setNewBabyPhoto(undefined);
    setNewHospitalId(state.hospitals[0]?.id || '');
    setNewDriveUrl('');
    setNewNotes('');
    setAddError(null);
    setAddModalOpen(true);
  };

  const handleSaveInlineCustomerDrive = (
    customerId: string,
    latestBookingId: string | undefined,
    fallbackUrl: string
  ) => {
    const val = (inlineCustomerDrive[customerId] ?? fallbackUrl).trim();
    updateCustomerDriveLink(customerId, val, latestBookingId);
    setInlineCustomerDrive((prev) => {
      const next = { ...prev };
      delete next[customerId];
      return next;
    });
    setInlineCustomerSavedId(customerId);
    window.setTimeout(() => {
      setInlineCustomerSavedId((prev) => (prev === customerId ? null : prev));
    }, 1800);
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (!newName.trim()) {
      setAddError('Please enter the customer name.');
      return;
    }
    if (newWhatsapp.replace(/\D/g, '').length < 10) {
      setAddError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    const created: Customer = upsertCustomer({
      name: newName.trim(),
      whatsappNumber: newWhatsapp.trim(),
      email: newEmail.trim() || undefined,
      babyName: newBabyName.trim() || undefined,
      babyPhotoUrl: newBabyPhoto,
      primaryHospitalId: newHospitalId || undefined,
      driveFolderUrl: newDriveUrl.trim() || undefined,
      notes: newNotes.trim() || undefined,
    });
    setAddModalOpen(false);
    setActiveTab('customers');
    setSelectedCustomerId(created.id);
  };

  const handleCopyFolderName = async (bookingId: string, folderName: string) => {
    try {
      await navigator.clipboard.writeText(folderName);
      setCopiedId(bookingId);
      notify('Folder name copied', folderName, 'info');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === bookingId ? null : prev));
      }, 2000);
    } catch {
      notify('Copy folder name', folderName, 'info');
    }
  };

  const handleSaveDriveRow = (bookingId: string, customerId: string, existingUrl: string) => {
    const nextUrl = (driveDrafts[bookingId] ?? existingUrl).trim();
    if (nextUrl && !/^https?:\/\//i.test(nextUrl)) {
      setDriveErrors((prev) => ({
        ...prev,
        [bookingId]: 'Please enter a valid link starting with https://',
      }));
      return;
    }
    setDriveErrors((prev) => {
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });
    updateCustomerDriveLink(customerId, nextUrl, bookingId);
    setDriveDrafts((prev) => {
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Switch */}
      <PageHeader
        title="Customers"
        subtitle={
          activeTab === 'customers'
            ? 'Your studio families, shoot history, and contact details.'
            : 'Keep private Google Drive folder links organized for each shoot.'
        }
        actions={
          <>
            {!hideTopTabs && (
              <div className="inline-flex rounded-xl bg-[var(--card)] border border-[var(--border)] p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('customers')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === 'customers'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  All Customers
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('drive')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === 'drive'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  Drive Folders
                </button>
              </div>
            )}

            <Button variant="secondary" size="md" onClick={() => setExportOpen(true)}>
              <FileSpreadsheet className="w-4 h-4 text-[var(--primary)]" />
              Excel
            </Button>

            <Button onClick={openAddCustomerModal}>
              <UserPlus className="w-4 h-4" />
              Add Customer
            </Button>
          </>
        }
      />

      {/* =================================================================
          TAB 1: ALL CUSTOMERS
         ================================================================= */}
      {activeTab === 'customers' && (
        <div key="tab-customers" className="space-y-4 totway-tab-enter">
          {/* Simple Search Bar */}
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, or booking ID..."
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

          {filteredCustomers.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title={searchQuery ? 'No matching customers' : 'No customers yet'}
              description={
                searchQuery
                  ? 'Try searching with a different name, phone number, or booking code.'
                  : 'Add your first customer or create a booking to see families here.'
              }
              action={
                <Button onClick={openAddCustomerModal}>
                  <Plus className="w-4 h-4" />
                  Add Customer
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Minimal List */}
              <Card className="hidden lg:block overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--secondary)]/45 text-[11px] font-medium uppercase tracking-wider text-[var(--fg-muted)]">
                        <th className="py-3.5 px-5">Customer</th>
                        <th className="py-3.5 px-4">Hospital</th>
                        <th className="py-3.5 px-4">Backup Drive Link (Private)</th>
                        <th className="py-3.5 px-4 text-center">Shoots</th>
                        <th className="py-3.5 px-5 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                      {filteredCustomers.map(
                        ({ customer, bookings, shootsCount, pendingBalancePaise, primaryHospital }) => {
                          const savedUrl =
                            customer.driveFolderUrl || bookings[0]?.driveFolderUrl || '';
                          const draftUrl =
                            inlineCustomerDrive[customer.id] !== undefined
                              ? inlineCustomerDrive[customer.id]!
                              : savedUrl;
                          const isDirty = draftUrl.trim() !== savedUrl.trim();
                          const justSaved = inlineCustomerSavedId === customer.id;
                          return (
                            <tr
                              key={customer.id}
                              onClick={() => setSelectedCustomerId(customer.id)}
                              className="hover:bg-[var(--secondary)]/40 transition-colors cursor-pointer"
                            >
                              <td className="py-4 px-5">
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLightboxCustomer({
                                        customer,
                                        hospitalName: primaryHospital?.name,
                                      });
                                    }}
                                    title="View profile photo"
                                    aria-label={`View ${customer.name} photo`}
                                    className="rounded-full shrink-0 cursor-pointer ring-offset-2 ring-offset-[var(--card)] hover:ring-2 hover:ring-[var(--primary)] transition-all active:scale-95"
                                  >
                                    {customer.babyPhotoUrl ? (
                                      <img
                                        src={customer.babyPhotoUrl}
                                        alt={customer.babyName || customer.name}
                                        className="h-10 w-10 rounded-full object-cover border border-[var(--border)]"
                                      />
                                    ) : (
                                      <div className="h-10 w-10 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center">
                                        {getInitials(customer.name)}
                                      </div>
                                    )}
                                  </button>
                                  <div className="min-w-0">
                                    <div className="font-medium text-[var(--fg)] truncate">
                                      {customer.name}
                                    </div>
                                    <div className="text-xs text-[var(--fg-muted)] tabular-nums mt-0.5 truncate">
                                      {customer.whatsappNumber}
                                      {customer.babyName ? ` · ${customer.babyName}` : ''}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-4 text-xs text-[var(--fg-muted)] max-w-[180px] truncate">
                                {primaryHospital?.name || '—'}
                              </td>
                              <td
                                className="py-3 px-4 min-w-[270px]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center gap-1.5">
                                  <Input
                                    type="url"
                                    value={draftUrl}
                                    onChange={(e) =>
                                      setInlineCustomerDrive((prev) => ({
                                        ...prev,
                                        [customer.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveInlineCustomerDrive(
                                          customer.id,
                                          bookings[0]?.id,
                                          savedUrl
                                        );
                                      }
                                    }}
                                    placeholder="Paste backup Drive link..."
                                    className="h-9 text-xs"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={isDirty ? 'primary' : 'secondary'}
                                    onClick={() =>
                                      handleSaveInlineCustomerDrive(
                                        customer.id,
                                        bookings[0]?.id,
                                        savedUrl
                                      )
                                    }
                                    className="shrink-0"
                                  >
                                    {justSaved ? (
                                      <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                                    ) : (
                                      'Save'
                                    )}
                                  </Button>
                                  {savedUrl && (
                                    <a
                                      href={savedUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open backup folder"
                                      className="h-9 w-9 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="py-4 px-4 text-center text-xs font-medium text-[var(--fg)] tabular-nums">
                                {shootsCount}
                              </td>
                              <td className="py-4 px-5 text-right whitespace-nowrap tabular-nums">
                                {shootsCount === 0 ? (
                                  <Badge tone="neutral">No Shoots</Badge>
                                ) : pendingBalancePaise > 0 ? (
                                  <Badge tone="warning">
                                    Due {formatINR(pendingBalancePaise)}
                                  </Badge>
                                ) : (
                                  <Badge tone="success">All Paid</Badge>
                                )}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile Minimal Cards with Immediate Backup Drive Link Space */}
              <div className="lg:hidden space-y-3">
                {filteredCustomers.map(
                  ({ customer, bookings, shootsCount, pendingBalancePaise, primaryHospital }) => {
                    const savedUrl =
                      customer.driveFolderUrl || bookings[0]?.driveFolderUrl || '';
                    const draftUrl =
                      inlineCustomerDrive[customer.id] !== undefined
                        ? inlineCustomerDrive[customer.id]!
                        : savedUrl;
                    const isDirty = draftUrl.trim() !== savedUrl.trim();
                    const justSaved = inlineCustomerSavedId === customer.id;
                    return (
                      <Card
                        key={customer.id}
                        onClick={() => setSelectedCustomerId(customer.id)}
                        className="p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxCustomer({
                                  customer,
                                  hospitalName: primaryHospital?.name,
                                });
                              }}
                              title="View profile photo"
                              aria-label={`View ${customer.name} photo`}
                              className="rounded-full shrink-0 cursor-pointer ring-offset-2 ring-offset-[var(--card)] hover:ring-2 hover:ring-[var(--primary)] transition-all active:scale-95"
                            >
                              {customer.babyPhotoUrl ? (
                                <img
                                  src={customer.babyPhotoUrl}
                                  alt={customer.babyName || customer.name}
                                  className="h-11 w-11 rounded-full object-cover border border-[var(--border)]"
                                />
                              ) : (
                                <div className="h-11 w-11 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-sm flex items-center justify-center">
                                  {getInitials(customer.name)}
                                </div>
                              )}
                            </button>
                            <div className="min-w-0">
                              <div className="font-medium text-sm text-[var(--fg)] truncate">
                                {customer.name}
                              </div>
                              <div className="text-xs text-[var(--fg-muted)] tabular-nums truncate">
                                {customer.whatsappNumber}
                              </div>
                            </div>
                          </div>

                          {shootsCount === 0 ? (
                            <Badge tone="neutral" className="shrink-0">
                              No Shoots
                            </Badge>
                          ) : pendingBalancePaise > 0 ? (
                            <Badge tone="warning" className="tabular-nums shrink-0">
                              Due {formatINR(pendingBalancePaise)}
                            </Badge>
                          ) : (
                            <Badge tone="success" className="shrink-0">
                              All Paid
                            </Badge>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                          <span className="truncate">
                            {primaryHospital?.name || customer.babyName || 'Studio client'}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {shootsCount} shoot{shootsCount === 1 ? '' : 's'}
                          </span>
                        </div>

                        {/* Inline External Backup Drive Link Space right on Customer Card */}
                        <div
                          className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between text-[11px] text-[var(--fg-muted)]">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Lock className="w-3 h-3 text-[var(--primary)]" />
                              Backup Drive Link (Private)
                            </span>
                            {savedUrl && (
                              <a
                                href={savedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--primary)] font-medium"
                              >
                                Open <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="url"
                              value={draftUrl}
                              onChange={(e) =>
                                setInlineCustomerDrive((prev) => ({
                                  ...prev,
                                  [customer.id]: e.target.value,
                                }))
                              }
                              placeholder="Paste Google Drive backup link..."
                              className="h-9 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant={isDirty ? 'primary' : 'secondary'}
                              onClick={() =>
                                handleSaveInlineCustomerDrive(
                                  customer.id,
                                  bookings[0]?.id,
                                  savedUrl
                                )
                              }
                              className="shrink-0"
                            >
                              {justSaved ? (
                                <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                              ) : (
                                'Save'
                              )}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  }
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================
          TAB 2: DRIVE FOLDERS (Strictly Internal Admin-Only)
         ================================================================= */}
      {activeTab === 'drive' && (
        <div key="tab-drive" className="space-y-5 totway-tab-enter">
          {/* Calm Privacy Notice */}
          <div className="p-4 rounded-2xl bg-[var(--secondary)]/70 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--primary)] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[var(--fg)]">
                    Private Google Drive Folders
                  </span>
                  <Badge tone="neutral" className="text-[10px]">
                    Admin Only — Never Shared
                  </Badge>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">
                  Visible only to you — these links never appear on customer invoices or WhatsApp
                  messages.
                </p>
              </div>
            </div>

            {rootFolderUrl && (
              <a
                href={rootFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
                Open Drive Folder
              </a>
            )}
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { key: 'all', label: 'All', count: driveCounts.all },
                  { key: 'linked', label: 'Linked', count: driveCounts.linked },
                  { key: 'missing', label: 'Missing', count: driveCounts.missing },
                ] as Array<{ key: DriveFilter; label: string; count: number }>
              ).map((pill) => {
                const active = driveFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setDriveFilter(pill.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'opacity-85' : 'text-[var(--fg-subtle)]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={driveSearch}
                onChange={(e) => setDriveSearch(e.target.value)}
                placeholder="Search customer or booking ID..."
                className="pl-10 pr-9"
              />
              {driveSearch && (
                <button
                  type="button"
                  onClick={() => setDriveSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredDriveShoots.length === 0 ? (
            <EmptyState
              icon={<FolderClosed className="w-5 h-5" />}
              title={
                driveFilter === 'missing'
                  ? 'All shoots have a Drive link'
                  : 'No shoot folders found'
              }
              description={
                activeShoots.length === 0
                  ? 'Create a booking first to organize its Google Drive folder link here.'
                  : 'Try switching filters or clearing your search.'
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredDriveShoots.map((booking) => {
                const customer = customerMap.get(booking.customerId);
                const savedUrl =
                  booking.driveFolderUrl?.trim() || customer?.driveFolderUrl?.trim() || '';
                const currentInput = driveDrafts[booking.id] ?? savedUrl;
                const isDirty =
                  driveDrafts[booking.id] !== undefined &&
                  driveDrafts[booking.id]!.trim() !== savedUrl;
                const folderName = buildSuggestedFolderName(namingPattern, {
                  customerName: customer?.name ?? 'Customer',
                  bookingCode: booking.bookingCode,
                  babyName: booking.babyName || customer?.babyName,
                  shootDate: booking.shootDate,
                });
                const isCopied = copiedId === booking.id;
                const rowError = driveErrors[booking.id];

                return (
                  <Card key={booking.id} className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-sm text-[var(--fg)]">
                            {customer?.name || 'Customer'}
                          </span>
                          <span className="text-xs text-[var(--fg-subtle)] tabular-nums">
                            {booking.bookingCode}
                          </span>
                          <span className="text-xs text-[var(--fg-subtle)]">
                            · {formatDateDisplay(booking.shootDate)}
                          </span>
                        </div>
                      </div>

                      {savedUrl ? (
                        <Badge tone="success">Linked</Badge>
                      ) : (
                        <Badge tone="warning">Missing Link</Badge>
                      )}
                    </div>

                    {/* Suggested Folder Path + Copy */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--secondary)]/60 border border-[var(--border-subtle)] text-xs">
                      <div className="flex items-center gap-2 min-w-0 text-[var(--fg-muted)]">
                        <FolderClosed className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                        <span className="truncate">
                          Customers / <strong className="text-[var(--fg)]">{folderName}</strong> /
                          Complete Photoshoot
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyFolderName(booking.id, folderName)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--card)] border border-[var(--border)] text-[var(--fg)] hover:border-[var(--primary)] transition-colors cursor-pointer shrink-0"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[var(--primary)]" />
                            Copy Folder Name
                          </>
                        )}
                      </button>
                    </div>

                    {/* Inline Paste & Save + Open in Drive */}
                    <div className="space-y-1.5">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                          type="url"
                          value={currentInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDriveDrafts((prev) => ({ ...prev, [booking.id]: val }));
                            if (driveErrors[booking.id]) {
                              setDriveErrors((prev) => {
                                const next = { ...prev };
                                delete next[booking.id];
                                return next;
                              });
                            }
                          }}
                          placeholder="Paste Google Drive folder link..."
                          className="flex-1"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant={isDirty ? 'primary' : 'secondary'}
                            size="md"
                            disabled={!isDirty && Boolean(savedUrl)}
                            onClick={() =>
                              handleSaveDriveRow(booking.id, booking.customerId, savedUrl)
                            }
                            className="flex-1 sm:flex-initial"
                          >
                            Save
                          </Button>
                          {savedUrl && (
                            <a
                              href={savedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-[10px] text-xs font-medium bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors whitespace-nowrap flex-1 sm:flex-initial"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
                              Open in Drive
                            </a>
                          )}
                        </div>
                      </div>
                      {rowError && <p className="text-xs text-[var(--danger)]">{rowError}</p>}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          CUSTOMER PROFILE MODAL
         ================================================================= */}
      <Modal
        open={Boolean(selectedSummary)}
        onClose={() => setSelectedCustomerId(null)}
        title={selectedSummary?.customer.name || 'Customer Profile'}
        subtitle={
          selectedSummary
            ? `${
                selectedSummary.customer.babyName
                  ? `${selectedSummary.customer.babyName} · `
                  : ''
              }${selectedSummary.customer.whatsappNumber}`
            : undefined
        }
        size="lg"
      >
        {selectedSummary && (
          <div className="space-y-6">
            {/* Contact Info + 1-Tap Actions */}
            <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs text-[var(--fg-muted)] min-w-0">
                  {selectedSummary.primaryHospital && (
                    <div className="inline-flex items-center gap-1.5 text-[var(--fg)] font-medium">
                      <Building2 className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                      <span className="truncate">{selectedSummary.primaryHospital.name}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="tabular-nums">{selectedSummary.customer.whatsappNumber}</span>
                    {selectedSummary.customer.email && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3" />
                        {selectedSummary.customer.email}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`tel:${selectedSummary.customer.whatsappNumber.replace(/\s+/g, '')}`}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium bg-[var(--secondary)] text-[var(--fg)] border border-[var(--border)] hover:bg-[var(--muted)] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>

                  <Button
                    variant="whatsapp"
                    size="sm"
                    onClick={() =>
                      openWhatsAppComposer({
                        customerId: selectedSummary.customer.id,
                        bookingId: selectedSummary.bookings[0]?.id,
                        eventKey: 'booking_confirmation',
                      })
                    }
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingProfile((prev) => !prev)}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {editingProfile ? 'Cancel' : 'Edit'}
                  </Button>
                </div>
              </div>

              {/* Inline Edit Fields */}
              {editingProfile && (
                <form
                  onSubmit={handleSaveProfileEdit}
                  className="pt-4 border-t border-[var(--border-subtle)] space-y-3.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Name" required>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="WhatsApp Number" required>
                      <Input
                        type="tel"
                        value={editWhatsapp}
                        onChange={(e) => setEditWhatsapp(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Baby Name">
                      <Input
                        value={editBabyName}
                        onChange={(e) => setEditBabyName(e.target.value)}
                      />
                    </Field>
                    <Field label="Email">
                      <Input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                      />
                    </Field>
                    <Field label="Hospital" className="sm:col-span-2">
                      <Select
                        value={editPrimaryHospitalId}
                        onChange={(e) => setEditPrimaryHospitalId(e.target.value)}
                      >
                        <option value="">None selected</option>
                        {state.hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Notes">
                    <Textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </Field>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm">
                      <Check className="w-3.5 h-3.5" />
                      Save Details
                    </Button>
                  </div>
                </form>
              )}

              {/* New Booking CTA */}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div className="text-xs text-[var(--fg-muted)]">
                  {selectedSummary.shootsCount} shoot{selectedSummary.shootsCount === 1 ? '' : 's'}
                  {selectedSummary.pendingBalancePaise > 0 && (
                    <span className="text-[var(--warning)] font-medium ml-2 tabular-nums">
                      · {formatINR(selectedSummary.pendingBalancePaise)} due
                    </span>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    const cId = selectedSummary.customer.id;
                    const hId = selectedSummary.customer.primaryHospitalId;
                    setSelectedCustomerId(null);
                    openNewBookingModal({ customerId: cId, hospitalId: hId });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Booking for Customer
                </Button>
              </div>
            </div>

            {/* Baby Photo */}
            <BabyPhotoUploader
              value={selectedSummary.customer.babyPhotoUrl}
              onChange={handleQuickBabyPhotoChange}
              label="Baby Photo"
              compact
            />

            {/* Private Google Drive Folder Card */}
            <form
              onSubmit={handleSaveProfileDriveLink}
              className="p-4 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg)]">
                  <Lock className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Google Drive Folder
                </div>
                <Badge tone="neutral" className="text-[10px]">
                  <Lock className="w-2.5 h-2.5" />
                  Admin Only — Never Shared
                </Badge>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="url"
                  value={driveUrlDraft}
                  onChange={(e) => setDriveUrlDraft(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="flex-1"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="submit" size="md" className="flex-1 sm:flex-initial">
                    {profileDriveSaved ? (
                      <>
                        <Check className="w-4 h-4" />
                        Saved
                      </>
                    ) : (
                      'Save'
                    )}
                  </Button>
                  {selectedSummary.customer.driveFolderUrl && (
                    <a
                      href={selectedSummary.customer.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-[10px] text-xs font-medium bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
                      Open Folder
                    </a>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[var(--fg-subtle)]">
                Private — only visible to you.
              </p>
            </form>

            {/* Clean History Tabs: Bookings / Invoices / Payments */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 border-b border-[var(--border)] pb-2 overflow-x-auto">
                {(
                  [
                    { key: 'bookings', label: `Bookings (${selectedSummary.bookings.length})` },
                    { key: 'invoices', label: `Invoices (${selectedInvoices.length})` },
                    { key: 'payments', label: `Payments (${selectedPayments.length})` },
                  ] as Array<{ key: ProfileHistoryTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setHistoryTab(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      historyTab === tab.key
                        ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                        : 'text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {historyTab === 'bookings' && (
                <div className="space-y-2">
                  {selectedSummary.bookings.length === 0 ? (
                    <p className="text-xs text-[var(--fg-muted)] py-4 text-center">
                      No bookings yet for this customer.
                    </p>
                  ) : (
                    selectedSummary.bookings.map((bk) => {
                      const pkg = packageMap.get(bk.packageId);
                      const hosp = hospitalMap.get(bk.hospitalId);
                      const inv = invoiceByBookingMap.get(bk.id);
                      const stMeta = BOOKING_STATUS_META[bk.status];
                      return (
                        <div
                          key={bk.id}
                          className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--fg)]">
                              {pkg?.name || inv?.snapshot.packageName || 'Package'} ·{' '}
                              <span className="text-[var(--fg-subtle)] tabular-nums">
                                {bk.bookingCode}
                              </span>
                            </div>
                            <div className="text-[var(--fg-muted)] mt-0.5">
                              {formatDateDisplay(bk.shootDate)} · {bk.shootTime}
                              {hosp?.name || inv?.snapshot.hospitalName
                                ? ` · ${hosp?.name || inv?.snapshot.hospitalName}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Badge tone={stMeta.tone}>{stMeta.label}</Badge>
                            {inv && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedCustomerId(null);
                                  openInvoicePreview(inv.id);
                                }}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Invoice
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {historyTab === 'invoices' && (
                <div className="space-y-2">
                  {selectedInvoices.length === 0 ? (
                    <p className="text-xs text-[var(--fg-muted)] py-4 text-center">
                      No invoices yet.
                    </p>
                  ) : (
                    selectedInvoices.map((inv) => {
                      const isCancelled = bookingMap.get(inv.bookingId)?.status === 'cancelled';
                      const payMeta = PAYMENT_STATUS_META[inv.status];
                      return (
                        <div
                          key={inv.id}
                          className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-medium text-[var(--fg)] tabular-nums">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-[var(--fg-muted)] mt-0.5">
                              {formatDateDisplay(inv.issuedAt)} ·{' '}
                              <span className={`tabular-nums ${isCancelled ? 'line-through' : ''}`}>
                                {formatINR(inv.finalAmountPaise)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {isCancelled ? (
                              <Badge tone="danger">Cancelled</Badge>
                            ) : (
                              <Badge tone={payMeta.tone}>{payMeta.label}</Badge>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedCustomerId(null);
                                openInvoicePreview(inv.id);
                              }}
                            >
                              View
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {historyTab === 'payments' && (
                <div className="space-y-2">
                  {selectedPayments.length === 0 ? (
                    <p className="text-xs text-[var(--fg-muted)] py-4 text-center">
                      No payments recorded yet.
                    </p>
                  ) : (
                    selectedPayments.map((pay) => (
                      <div
                        key={pay.id}
                        className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-medium text-[var(--fg)]">
                            {PAYMENT_METHOD_LABELS[pay.paymentMethod]}
                            {pay.referenceNo ? ` · ${pay.referenceNo}` : ''}
                          </div>
                          <div className="text-[var(--fg-muted)] mt-0.5">
                            {formatDateDisplay(pay.paidAt)}
                          </div>
                        </div>
                        <div className="font-semibold text-[var(--success)] tabular-nums">
                          +{formatINR(pay.amountPaise)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* =================================================================
          ADD CUSTOMER MODAL
         ================================================================= */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Customer"
        size="lg"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-customer-form">
              <Check className="w-4 h-4" />
              Save Customer
            </Button>
          </>
        }
      >
        <form id="add-customer-form" onSubmit={handleCreateCustomer} className="space-y-4">
          {addError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {addError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Customer Name" required>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Ananya & Rohan Sharma"
                required
              />
            </Field>
            <Field label="WhatsApp Number" required>
              <Input
                type="tel"
                value={newWhatsapp}
                onChange={(e) => setNewWhatsapp(e.target.value)}
                placeholder="+91 98450 00000"
                required
              />
            </Field>
            <Field label="Baby Name (Optional)">
              <Input
                value={newBabyName}
                onChange={(e) => setNewBabyName(e.target.value)}
                placeholder="e.g. Baby Mira"
              />
            </Field>
            <Field label="Email (Optional)">
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </Field>
          </div>

          <Field label="Hospital (Optional)">
            <Select value={newHospitalId} onChange={(e) => setNewHospitalId(e.target.value)}>
              <option value="">Select hospital</option>
              {state.hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="External Backup Drive Link (Private — Optional)"
            hint="Paste your Google Drive backup folder link here — only visible to you."
          >
            <Input
              type="url"
              value={newDriveUrl}
              onChange={(e) => setNewDriveUrl(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
            />
          </Field>

          <BabyPhotoUploader
            value={newBabyPhoto}
            onChange={setNewBabyPhoto}
            label="Baby Photo (Optional)"
            compact
          />

          <Field label="Notes (Optional)">
            <Textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Preferences or family notes..."
            />
          </Field>
        </form>
      </Modal>

      {/* WhatsApp-style Profile Photo Popup */}
      <ProfilePhotoLightbox
        customer={lightboxCustomer?.customer ?? null}
        hospitalName={lightboxCustomer?.hospitalName}
        onClose={() => setLightboxCustomer(null)}
        onOpenProfile={(id) => setSelectedCustomerId(id)}
        onOpenWhatsApp={(id) =>
          openWhatsAppComposer({ customerId: id, eventKey: 'booking_confirmation' })
        }
        onNewBooking={(cust) =>
          openNewBookingModal({
            customerId: cust.id,
            hospitalId: cust.primaryHospitalId,
          })
        }
      />
      {/* Year & Month Excel Export Modal */}
      <ExcelExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};
