import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  FileText,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { formatINR, type Hospital } from '@totway/shared';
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
  Switch,
  Textarea,
} from '../../components/ui/Primitives';
import {
  BOOKING_STATUS_META,
  compareTimeSlots,
  formatDateDisplay,
  formatRoomBadge,
  getTodayISO,
} from '../../utils/formatters';
import {
  canAddHospital,
  canDelete,
  canEditHospital,
  canViewBooking,
  canViewHospitalRevenue,
} from '../../utils/permissions';

export const HospitalsPage: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    state,
    hospitalAddRequestSeq,
    upsertHospital,
    deleteHospital,
    openNewBookingModal,
    openInvoicePreview,
  } = useStudio();

  const showRevenue = canViewHospitalRevenue(currentUser);
  const allowAddHospital = canAddHospital(currentUser);
  const lastHandledAddSeq = useRef(0);

  const todayISO = getTodayISO();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedHospitalId, setExpandedHospitalId] = useState<string | null>(
    state.hospitals[0]?.id ?? null
  );

  // Add / Edit Hospital Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [areaCity, setAreaCity] = useState('Bengaluru');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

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

  const hospitalStats = useMemo(() => {
    return state.hospitals
      .map((hospital) => {
        const shoots = state.bookings
          .filter((b) => b.hospitalId === hospital.id && b.status !== 'cancelled')
          .sort((a, b) => {
            if (a.shootDate !== b.shootDate) return b.shootDate.localeCompare(a.shootDate);
            return compareTimeSlots(b.shootTime, a.shootTime);
          });
        const upcomingCount = shoots.filter((b) => b.shootDate >= todayISO).length;
        const totalRevenuePaise = shoots.reduce((sum, b) => sum + b.finalAmountPaise, 0);

        return {
          hospital,
          shoots,
          totalShoots: shoots.length,
          upcomingCount,
          totalRevenuePaise,
          latestShootDate: shoots[0]?.shootDate,
        };
      })
      .sort((a, b) => b.totalShoots - a.totalShoots || b.totalRevenuePaise - a.totalRevenuePaise);
  }, [state.hospitals, state.bookings, todayISO]);

  // Clean 3-Stat Strip
  const summaryStats = useMemo(() => {
    const totalHospitals = state.hospitals.length;
    const totalShoots = hospitalStats.reduce((sum, item) => sum + item.totalShoots, 0);
    const upcomingShoots = hospitalStats.reduce((sum, item) => sum + item.upcomingCount, 0);
    return { totalHospitals, totalShoots, upcomingShoots };
  }, [state.hospitals.length, hospitalStats]);

  const filteredHospitals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return hospitalStats;
    return hospitalStats.filter(({ hospital, shoots }) => {
      return (
        hospital.name.toLowerCase().includes(q) ||
        hospital.areaCity.toLowerCase().includes(q) ||
        hospital.address.toLowerCase().includes(q) ||
        (hospital.contactPerson?.toLowerCase().includes(q) ?? false) ||
        shoots.some((s) => {
          const cust = customerMap.get(s.customerId);
          return cust?.name.toLowerCase().includes(q) ?? false;
        })
      );
    });
  }, [hospitalStats, searchQuery, customerMap]);

  const openAddModal = () => {
    if (!allowAddHospital) return;
    setEditingHospital(null);
    setConfirmDelete(false);
    setName('');
    setAddress('');
    setAreaCity('Bengaluru');
    setContactPerson('');
    setContactPhone('');
    setNotes('');
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (
      allowAddHospital &&
      hospitalAddRequestSeq > 0 &&
      hospitalAddRequestSeq !== lastHandledAddSeq.current
    ) {
      lastHandledAddSeq.current = hospitalAddRequestSeq;
      openAddModal();
    }
  }, [allowAddHospital, hospitalAddRequestSeq]);

  const openEditModal = (hospital: Hospital) => {
    if (!canEditHospital(currentUser, hospital)) return;
    setEditingHospital(hospital);
    setConfirmDelete(false);
    setName(hospital.name);
    setAddress(hospital.address);
    setAreaCity(hospital.areaCity);
    setContactPerson(hospital.contactPerson || '');
    setContactPhone(hospital.contactPhone || '');
    setNotes(hospital.notes || '');
    setIsActive(hospital.isActive);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveHospital = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Please enter the hospital name.');
      return;
    }
    if (!address.trim()) {
      setFormError('Please enter the hospital address.');
      return;
    }
    upsertHospital({
      id: editingHospital?.id,
      name: name.trim(),
      address: address.trim(),
      areaCity: areaCity.trim() || 'Bengaluru',
      contactPerson: contactPerson.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      notes: notes.trim() || undefined,
      isActive,
    });
    setModalOpen(false);
  };

  const handleDeleteCurrent = () => {
    if (!editingHospital) return;
    deleteHospital(editingHospital.id);
    if (expandedHospitalId === editingHospital.id) {
      setExpandedHospitalId(null);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Calm Page Header */}
      <PageHeader
        title="Hospitals"
        subtitle={
          isAdmin
            ? "Track which hospitals you've shot at, shoot dates, and details."
            : 'Choose from existing studio hospitals, check contacts & addresses, or schedule a shoot.'
        }
        actions={
          allowAddHospital ? (
            <Button onClick={openAddModal}>
              <Plus className="w-4 h-4" />
              Add Hospital
            </Button>
          ) : undefined
        }
      />

      {/* Clean 3-Stat Strip */}
      <section aria-label="Hospital stats" className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Total Hospitals</span>
            <Building2 className="w-4 h-4 text-[var(--primary)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {summaryStats.totalHospitals}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Total Shoots</span>
            <Calendar className="w-4 h-4 text-[var(--primary)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {summaryStats.totalShoots}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">Upcoming Shoots</span>
            <Clock className="w-4 h-4 text-[var(--primary)] hidden sm:block shrink-0" />
          </div>
          <div className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tabular-nums mt-2 leading-none">
            {summaryStats.upcomingShoots}
          </div>
        </Card>
      </section>

      {/* Simple Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search hospitals by name or area..."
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

      {/* Hospital Cards */}
      {filteredHospitals.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-5 h-5" />}
          title="No hospitals found"
          description={
            allowAddHospital
              ? 'Add maternity hospitals you visit to keep contacts, notes, and shoot dates organized.'
              : 'Ask your studio Admin to add hospitals to the list.'
          }
          action={
            allowAddHospital ? (
              <Button onClick={openAddModal}>
                <Plus className="w-4 h-4" />
                Add Hospital
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredHospitals.map(
            ({ hospital, shoots, totalShoots, totalRevenuePaise, latestShootDate }) => {
              const isExpanded = expandedHospitalId === hospital.id;

              return (
                <Card key={hospital.id} className="overflow-hidden">
                  {/* Clickable Card Header */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setExpandedHospitalId((prev) =>
                        prev === hospital.id ? null : hospital.id
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedHospitalId((prev) =>
                          prev === hospital.id ? null : hospital.id
                        );
                      }
                    }}
                    className="p-5 sm:p-6 cursor-pointer hover:bg-[var(--secondary)]/25 transition-colors space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-heading text-xl text-[var(--fg)] leading-snug">
                            {hospital.name}
                          </h2>
                          {!hospital.isActive && <Badge tone="neutral">Inactive</Badge>}
                          {isAdmin && hospital.createdByName && (
                            <Badge tone="neutral" className="text-[10px]">
                              By {hospital.createdByName}
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[var(--fg-subtle)] shrink-0" />
                            {hospital.areaCity}
                          </span>
                          {hospital.contactPerson && (
                            <span className="inline-flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-[var(--fg-subtle)] shrink-0" />
                              {hospital.contactPerson}
                            </span>
                          )}
                          {hospital.contactPhone && (
                            <a
                              href={`tel:${hospital.contactPhone.replace(/\s+/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline tabular-nums"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              {hospital.contactPhone}
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-5 shrink-0">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-5 text-xs tabular-nums">
                          <div>
                            <div className="text-[var(--fg-subtle)]">Shoots</div>
                            <div className="text-sm font-semibold text-[var(--fg)] mt-0.5">
                              {totalShoots}
                            </div>
                          </div>
                          <div>
                            <div className="text-[var(--fg-subtle)]">Latest</div>
                            <div className="text-sm font-medium text-[var(--fg)] mt-0.5">
                              {latestShootDate ? formatDateDisplay(latestShootDate) : '—'}
                            </div>
                          </div>
                          {showRevenue && (
                            <div>
                              <div className="text-[var(--fg-subtle)]">Revenue</div>
                              <div className="text-sm font-semibold text-[var(--primary)] mt-0.5">
                                {formatINR(totalRevenuePaise)}
                              </div>
                            </div>
                          )}
                        </div>

                        <span className="h-8 w-8 rounded-full bg-[var(--secondary)] text-[var(--fg-muted)] flex items-center justify-center shrink-0">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Shoot Dates, Customers & Actions */}
                  {isExpanded && (
                    <div className="px-5 sm:px-6 py-5 bg-[var(--bg)]/60 border-t border-[var(--border)] space-y-4">
                      {/* Address, Notes & Action Buttons */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-[var(--fg-muted)] space-y-0.5 min-w-0">
                          <div>
                            {hospital.address}, {hospital.areaCity}
                          </div>
                          {hospital.notes && (
                            <div className="text-[var(--fg-subtle)]">{hospital.notes}</div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {canEditHospital(currentUser, hospital) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(hospital)}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() => openNewBookingModal({ hospitalId: hospital.id })}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            New Booking Here
                          </Button>
                        </div>
                      </div>

                      {/* Chronological Shoots List (Staff sees only own/assigned shoots + studio count, never ₹ revenue) */}
                      {(() => {
                        const visibleShoots = showRevenue
                          ? shoots
                          : shoots.filter((s) => canViewBooking(currentUser, s));
                        const hiddenOtherCount = shoots.length - visibleShoots.length;

                        if (visibleShoots.length === 0) {
                          return (
                            <div className="py-6 text-center text-xs text-[var(--fg-muted)] rounded-xl bg-[var(--card)] border border-[var(--border-subtle)]">
                              {hiddenOtherCount > 0
                                ? `${hiddenOtherCount} other studio shoot${hiddenOtherCount === 1 ? '' : 's'} recorded here — none assigned to you yet.`
                                : 'No shoots recorded at this hospital yet.'}
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-2">
                            <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                              {visibleShoots.map((shoot) => {
                                const cust = customerMap.get(shoot.customerId);
                                const pkg = packageMap.get(shoot.packageId);
                                const inv = invoiceByBookingMap.get(shoot.id);
                                const stMeta = BOOKING_STATUS_META[shoot.status];
                                const roomLabel = formatRoomBadge(shoot.roomNumber);

                                return (
                                  <div
                                    key={shoot.id}
                                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                                      <span className="font-semibold text-[var(--fg)] tabular-nums">
                                        {formatDateDisplay(shoot.shootDate)}
                                      </span>
                                      <span className="text-[var(--primary)] font-medium">
                                        {shoot.shootTime}
                                      </span>
                                      {roomLabel && (
                                        <Badge tone="primary" className="text-[10px]">
                                          {roomLabel}
                                        </Badge>
                                      )}
                                      <span className="text-[var(--fg)] font-medium">
                                        {cust?.name || 'Customer'}
                                        {shoot.babyName ? ` (${shoot.babyName})` : ''}
                                      </span>
                                      <span className="text-[var(--fg-muted)]">
                                        {pkg?.name || inv?.snapshot.packageName || 'Package'}
                                      </span>
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                      {showRevenue && (
                                        <span className="font-medium text-[var(--fg)] tabular-nums">
                                          {formatINR(shoot.finalAmountPaise)}
                                        </span>
                                      )}
                                      <Badge tone={stMeta.tone}>{stMeta.label}</Badge>
                                      {inv && canViewBooking(currentUser, shoot) && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          title="View invoice"
                                          onClick={() => openInvoicePreview(inv.id)}
                                        >
                                          <FileText className="w-3.5 h-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {hiddenOtherCount > 0 && (
                              <p className="text-[11px] text-[var(--fg-subtle)] px-1">
                                Plus {hiddenOtherCount} other studio shoot
                                {hiddenOtherCount === 1 ? '' : 's'} at this hospital.
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </Card>
              );
            }
          )}
        </div>
      )}

      {/* Add / Edit Hospital Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHospital ? 'Edit Hospital' : 'Add Hospital'}
        size="lg"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div>
              {editingHospital &&
                canDelete(currentUser) &&
                (confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button variant="danger" size="sm" onClick={handleDeleteCurrent}>
                      Confirm Delete
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </Button>
                ))}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="hospital-form">
                <Check className="w-4 h-4" />
                {editingHospital ? 'Save Changes' : 'Add Hospital'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="hospital-form" onSubmit={handleSaveHospital} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {formError}
            </div>
          )}

          <Field label="Hospital Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cloudnine Hospital — Whitefield"
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Address" required>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, road, landmark"
                required
              />
            </Field>
            <Field label="Area / City" required>
              <Input
                value={areaCity}
                onChange={(e) => setAreaCity(e.target.value)}
                placeholder="Bengaluru"
                required
              />
            </Field>
            <Field label="Contact Person (Optional)">
              <Input
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Sr. Nurse Meera"
              />
            </Field>
            <Field label="Contact Phone (Optional)">
              <Input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 80 0000 0000"
              />
            </Field>
          </div>

          <Field label="Notes (Optional)">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Best daylight hours, visitor pass desk, parking notes..."
            />
          </Field>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <Switch
              checked={isActive}
              onChange={setIsActive}
              label="Show when creating bookings"
              description="Keep enabled to select this hospital in new bookings."
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
