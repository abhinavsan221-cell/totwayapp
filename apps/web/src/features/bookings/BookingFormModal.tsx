import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Edit3,
  ExternalLink,
  FileText,
  Lock,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Tag,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  calculateBookingPricing,
  computeDeliveryDeadline,
  formatINR,
  rupeesToPaise,
  validateOfferForBooking,
  type Booking,
  type BookingStatus,
  type Invoice,
  type PaymentMethod,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import { BabyPhotoUploader } from '../../components/shared/BabyPhotoUploader';
import {
  BOOKING_STATUS_META,
  formatDateDisplay,
  formatRoomBadge,
  getInitials,
  getTodayISO,
} from '../../utils/formatters';
import {
  canAddHospital,
  canAssignBooking,
  canRecordPaymentFor,
  getBookingOwnerId,
  STAFF_ALLOWED_BOOKING_STATUSES,
} from '../../utils/permissions';

interface CreatedBookingSuccess {
  booking: Booking;
  invoice: Invoice;
  customerName: string;
  hospitalName: string;
  packageName: string;
}

type WizardStep = 1 | 2 | 3 | 4;

const ALL_BOOKING_STATUSES: BookingStatus[] = [
  'booked',
  'shoot_done',
  'editing',
  'delivered',
  'completed',
  'cancelled',
];

const SHORT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  bank_transfer: 'Bank',
  card: 'Card',
};

export const BookingFormModal: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isStaff,
    state,
    bookingModalOpen,
    editingBookingId,
    bookingModalPreset,
    closeBookingModal,
    setActiveNav,
    createBooking,
    reviseBooking,
    setBookingPaidStatus,
    updateBooking,
    updateBookingStatus,
    assignBooking,
    updateCustomerDriveLink,
    findSlotConflicts,
    openInvoicePreview,
    openWhatsAppComposer,
  } = useStudio();

  const { settings, customers, hospitals, packages, offers, bookings } = state;
  const allowAddHospital = canAddHospital(currentUser);

  const activePackages = useMemo(
    () => [...packages].filter((p) => p.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [packages]
  );
  const activeHospitals = useMemo(() => hospitals.filter((h) => h.isActive), [hospitals]);
  const hospitalMap = useMemo(() => new Map(hospitals.map((h) => [h.id, h])), [hospitals]);

  const editingBooking = useMemo(
    () => (editingBookingId ? bookings.find((b) => b.id === editingBookingId) ?? null : null),
    [bookings, editingBookingId]
  );

  // Wizard step & feedback
  const [step, setStep] = useState<WizardStep>(1);
  const [createdResult, setCreatedResult] = useState<CreatedBookingSuccess | null>(null);
  const [createdCustomerId, setCreatedCustomerId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Step 1: Room Number (Optional, first) & Customer
  const [roomNumber, setRoomNumber] = useState('');
  const [customerMode, setCustomerMode] = useState<'new' | 'existing'>('new');
  const [customerId, setCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustWhatsapp, setNewCustWhatsapp] = useState('+91 ');
  const [newCustBabyName, setNewCustBabyName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustDriveUrl, setNewCustDriveUrl] = useState('');
  const [babyPhotoUrl, setBabyPhotoUrl] = useState<string | undefined>(undefined);

  // Step 2: Hospital, Date & Time
  const [addingNewHospital, setAddingNewHospital] = useState(false);
  const [hospitalId, setHospitalId] = useState('');
  const [newHospName, setNewHospName] = useState('');
  const [newHospAddress, setNewHospAddress] = useState('');
  const [newHospAreaCity, setNewHospAreaCity] = useState('Bengaluru');
  const [shootDate, setShootDate] = useState(getTodayISO());
  const [shootTime, setShootTime] = useState('11:00 AM');
  const [customTimeOverride, setCustomTimeOverride] = useState('');
  const [assignedToId, setAssignedToId] = useState<string>('admin');
  const [notes, setNotes] = useState('');

  // Step 3: Package, Offer & Paid / Not Paid Status (defaults to Paid)
  const [packageId, setPackageId] = useState('');
  const [showCustomerExtras, setShowCustomerExtras] = useState(false);
  const [showPricingExtras, setShowPricingExtras] = useState(false);
  const [offerId, setOfferId] = useState('');
  const [customOverrideRupees, setCustomOverrideRupees] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'paid' | 'unpaid'>('paid');
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>('upi');

  // Step 4: Optional Private Drive Link
  const [postSaveDriveUrl, setPostSaveDriveUrl] = useState('');
  const [postSaveDriveSaved, setPostSaveDriveSaved] = useState(false);

  // Edit-only fields (for the single unified Booking Details & Inline Edit popup)
  const [editDetailsExpanded, setEditDetailsExpanded] = useState(false);
  const [editBabyName, setEditBabyName] = useState('');
  const [editDriveUrl, setEditDriveUrl] = useState('');
  const [editDriveSavedFlash, setEditDriveSavedFlash] = useState(false);

  // Initialize form whenever modal opens
  useEffect(() => {
    if (!bookingModalOpen) return;

    setStep(1);
    setCreatedResult(null);
    setCreatedCustomerId(null);
    setFormError(null);
    setShowCustomerExtras(false);
    setShowPricingExtras(false);
    setEditDetailsExpanded(false);
    setEditDriveSavedFlash(false);
    setPostSaveDriveUrl('');
    setPostSaveDriveSaved(false);
    setCustomerSearch('');

    if (editingBooking) {
      const editCust = customers.find((c) => c.id === editingBooking.customerId);
      setRoomNumber(editingBooking.roomNumber || '');
      setShootDate(editingBooking.shootDate);
      const isPreset = settings.booking.timeSlots.includes(editingBooking.shootTime);
      setShootTime(
        isPreset ? editingBooking.shootTime : settings.booking.timeSlots[0] || '11:00 AM'
      );
      setCustomTimeOverride(isPreset ? '' : editingBooking.shootTime);
      setEditBabyName(editingBooking.babyName || '');
      setBabyPhotoUrl(editingBooking.babyPhotoUrl);
      setEditDriveUrl(editingBooking.driveFolderUrl || editCust?.driveFolderUrl || '');
      setAdvanceMethod(settings.payments.acceptedMethods[0] || 'upi');
      setAssignedToId(getBookingOwnerId(editingBooking));
      setNotes(editingBooking.notes || '');
      return;
    }

    setRoomNumber('');

    // Create mode: default to New Customer unless preset customerId is provided
    const presetCustomer = bookingModalPreset?.customerId
      ? customers.find((c) => c.id === bookingModalPreset.customerId)
      : undefined;

    if (presetCustomer) {
      setCustomerMode('existing');
      setCustomerId(presetCustomer.id);
      setBabyPhotoUrl(presetCustomer.babyPhotoUrl);
    } else {
      setCustomerMode('new');
      setCustomerId(customers[0]?.id || '');
      setBabyPhotoUrl(undefined);
    }

    setNewCustName('');
    setNewCustWhatsapp('+91 ');
    setNewCustBabyName('');
    setNewCustEmail('');
    setNewCustDriveUrl('');

    const hasHospitals = activeHospitals.length > 0;
    const isValidActiveHospital = (id?: string) =>
      Boolean(id && activeHospitals.some((h) => h.id === id));
    const preferredHospitalId =
      (isValidActiveHospital(bookingModalPreset?.hospitalId)
        ? bookingModalPreset!.hospitalId!
        : isValidActiveHospital(presetCustomer?.primaryHospitalId)
          ? presetCustomer!.primaryHospitalId!
          : activeHospitals[0]?.id) || '';
    setAddingNewHospital(allowAddHospital && !hasHospitals);
    setHospitalId(preferredHospitalId);
    setNewHospName('');
    setNewHospAddress('');
    setNewHospAreaCity('Bengaluru');

    setShootDate(bookingModalPreset?.shootDate || getTodayISO());
    setShootTime(settings.booking.timeSlots[1] || settings.booking.timeSlots[0] || '11:00 AM');
    setCustomTimeOverride('');
    setAssignedToId('admin');
    setNotes('');

    setPackageId(activePackages[0]?.id || packages[0]?.id || '');
    setOfferId('');
    setCustomOverrideRupees('');
    setPaymentChoice('paid');
    setAdvanceMethod(settings.payments.acceptedMethods[0] || 'upi');
    // Only initialize when the modal opens or target booking/preset changes,
    // never when saving a booking mutates customers/hospitals/settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingModalOpen, editingBookingId, bookingModalPreset]);

  const effectiveShootTime = customTimeOverride.trim() || shootTime;

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === packageId) ?? activePackages[0] ?? null,
    [packages, packageId, activePackages]
  );

  const slotConflicts = useMemo(() => {
    if (!shootDate || !effectiveShootTime) return [];
    return findSlotConflicts(shootDate, effectiveShootTime, editingBooking?.id);
  }, [findSlotConflicts, shootDate, effectiveShootTime, editingBooking?.id]);

  // Eligible offers for selected package & date
  const eligibleOffers = useMemo(() => {
    if (!selectedPackage) return [];
    return offers.filter(
      (o) => validateOfferForBooking(o, selectedPackage.id, shootDate).valid
    );
  }, [offers, selectedPackage, shootDate]);

  // Clear offerId immediately if switching packages or dates invalidates the selected offer
  useEffect(() => {
    if (offerId && !eligibleOffers.some((o) => o.id === offerId)) {
      setOfferId('');
    }
  }, [offerId, eligibleOffers]);

  const selectedOfferObj = useMemo(() => {
    if (!offerId) return null;
    return eligibleOffers.find((o) => o.id === offerId) ?? null;
  }, [offerId, eligibleOffers]);

  const customOverridePaise = useMemo(() => {
    const trimmed = customOverrideRupees.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return rupeesToPaise(parsed);
  }, [customOverrideRupees]);

  const livePricing = useMemo(() => {
    if (!selectedPackage) return null;
    const gstRate = selectedPackage.gstRateOverride ?? settings.gst.defaultRate;
    const base = calculateBookingPricing({
      originalPricePaise: selectedPackage.originalPricePaise,
      packageOfferPricePaise: selectedPackage.offerPricePaise,
      customPriceOverridePaise: customOverridePaise,
      offer: selectedOfferObj,
      gstEnabled: settings.gst.enabled,
      gstRate,
      gstMode: settings.gst.mode,
      gstType: settings.gst.type,
      amountPaidPaise: 0,
    });
    const paidPaise = paymentChoice === 'paid' ? base.finalAmountPaise : 0;
    return {
      ...base,
      amountPaidPaise: paidPaise,
      balanceDuePaise: paymentChoice === 'paid' ? 0 : base.finalAmountPaise,
      paymentStatus: paymentChoice === 'paid' ? ('paid' as const) : ('unpaid' as const),
    };
  }, [
    selectedPackage,
    customOverridePaise,
    selectedOfferObj,
    settings.gst.enabled,
    settings.gst.defaultRate,
    settings.gst.mode,
    settings.gst.type,
    paymentChoice,
  ]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.whatsappNumber.toLowerCase().includes(q) ||
        (c.babyName?.toLowerCase().includes(q) ?? false)
    );
  }, [customers, customerSearch]);

  const handleSelectExistingCustomer = (nextId: string) => {
    setCustomerId(nextId);
    const chosen = customers.find((c) => c.id === nextId);
    if (chosen) {
      setBabyPhotoUrl(chosen.babyPhotoUrl);
      if (
        chosen.primaryHospitalId &&
        activeHospitals.some((h) => h.id === chosen.primaryHospitalId)
      ) {
        setAddingNewHospital(false);
        setHospitalId(chosen.primaryHospitalId);
      }
    }
  };

  const validateStep1 = (): boolean => {
    setFormError(null);
    if (customerMode === 'new') {
      if (!newCustName.trim()) {
        setFormError('Please enter the customer name.');
        return false;
      }
      if (newCustWhatsapp.replace(/\D/g, '').length < 10) {
        setFormError('Please enter a valid 10-digit WhatsApp number.');
        return false;
      }
    } else if (!customerId) {
      setFormError('Please select a customer to continue.');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setFormError(null);
    if (allowAddHospital && addingNewHospital) {
      if (!newHospName.trim()) {
        setFormError('Please enter the hospital name.');
        return false;
      }
    } else if (!hospitalId) {
      setFormError('Please select a hospital from the list.');
      return false;
    }
    if (!shootDate) {
      setFormError('Please choose a shoot date.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    }
  };

  const handleBack = () => {
    setFormError(null);
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    else if (step === 4) {
      // Sync paymentChoice with latest live booking state before stepping back to edit
      if (createdResult) {
        const latest = bookings.find((b) => b.id === createdResult.booking.id);
        if (latest) {
          setPaymentChoice(latest.paymentStatus === 'paid' ? 'paid' : 'unpaid');
        }
      }
      setStep(3);
    }
  };

  const handleCompleteBooking = () => {
    setFormError(null);
    if (!selectedPackage || !livePricing) {
      setFormError('Please select a photography package.');
      return;
    }
    if (customOverrideRupees.trim() !== '') {
      const parsedOverride = Number(customOverrideRupees);
      if (!Number.isFinite(parsedOverride) || parsedOverride < 0) {
        setFormError('Custom price cannot be negative.');
        return;
      }
    }

    const useNewHospital = allowAddHospital && addingNewHospital;
    const paidAmountPaise = paymentChoice === 'paid' ? livePricing.finalAmountPaise : 0;

    try {
      const existingCust =
        customerMode === 'existing' ? customers.find((c) => c.id === customerId) : undefined;

      const basePayload = {
        customerId:
          customerMode === 'existing'
            ? customerId
            : createdResult && createdCustomerId
              ? createdCustomerId
              : undefined,
        newCustomer:
          customerMode === 'new'
            ? {
                name: newCustName.trim(),
                whatsappNumber: newCustWhatsapp.trim(),
                email: newCustEmail.trim() || undefined,
                babyName: newCustBabyName.trim() || undefined,
              }
            : undefined,
        hospitalId: !useNewHospital ? hospitalId : undefined,
        newHospital: useNewHospital
          ? {
              name: newHospName.trim(),
              address: newHospAddress.trim() || 'Maternity Wing',
              areaCity: newHospAreaCity.trim() || 'Bengaluru',
            }
          : undefined,
        packageId: selectedPackage.id,
        offerId: selectedOfferObj?.id ?? null,
        customPriceOverridePaise: customOverridePaise,
        shootDate,
        shootTime: effectiveShootTime,
        roomNumber: roomNumber.trim() || undefined,
        babyName:
          customerMode === 'new'
            ? newCustBabyName.trim() || undefined
            : existingCust?.babyName || undefined,
        babyPhotoUrl,
        driveFolderUrl:
          customerMode === 'new'
            ? newCustDriveUrl.trim() || undefined
            : existingCust?.driveFolderUrl || undefined,
        advancePaymentPaise: paidAmountPaise,
        advancePaymentMethod: advanceMethod,
        assignedToId: isAdmin ? assignedToId : undefined,
        notes: notes.trim() || undefined,
      };

      const { booking, invoice } = createdResult
        ? reviseBooking(createdResult.booking.id, basePayload)
        : createBooking(basePayload);

      if (customerMode === 'new') {
        setCreatedCustomerId(booking.customerId);
      }
      if (useNewHospital) {
        setAddingNewHospital(false);
        setHospitalId(booking.hospitalId);
      }

      const resolvedCustomerName =
        customerMode === 'new' ? newCustName.trim() : existingCust?.name || 'Customer';
      const resolvedHospitalName = useNewHospital
        ? newHospName.trim()
        : hospitalMap.get(booking.hospitalId)?.name || invoice.snapshot.hospitalName || 'Hospital';

      setCreatedResult({
        booking,
        invoice,
        customerName: resolvedCustomerName,
        hospitalName: resolvedHospitalName,
        packageName: selectedPackage.name,
      });
      setPostSaveDriveUrl(booking.driveFolderUrl || '');
      setStep(4);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save booking.');
    }
  };

  const handleSavePostDriveLink = () => {
    if (!createdResult) return;
    updateCustomerDriveLink(
      createdResult.booking.customerId,
      postSaveDriveUrl.trim(),
      createdResult.booking.id
    );
    setPostSaveDriveSaved(true);
  };

  const handleSaveEditBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    setFormError(null);
    if (!shootDate) {
      setFormError('Please select a shoot date.');
      return;
    }
    updateBooking(editingBooking.id, {
      roomNumber: roomNumber.trim() || undefined,
      shootDate,
      shootTime: effectiveShootTime,
      babyName: editBabyName.trim() || undefined,
      babyPhotoUrl,
      notes: notes.trim() || undefined,
    });
    setEditDetailsExpanded(false);
  };

  const handleSaveEditDriveLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    updateCustomerDriveLink(editingBooking.customerId, editDriveUrl.trim(), editingBooking.id);
    setEditDriveSavedFlash(true);
    window.setTimeout(() => setEditDriveSavedFlash(false), 2000);
  };

  const acceptedMethods: PaymentMethod[] =
    settings.payments.acceptedMethods.length > 0
      ? settings.payments.acceptedMethods
      : ['upi', 'cash', 'bank_transfer', 'card'];

  // =========================================================================
  // UNIFIED BOOKING DETAILS & INLINE EDIT (Single popup — never opens twice!)
  // =========================================================================
  if (bookingModalOpen && editingBooking) {
    const editCustomer = customers.find((c) => c.id === editingBooking.customerId);
    const editHospital = hospitalMap.get(editingBooking.hospitalId);
    const editPkg = packages.find((p) => p.id === editingBooking.packageId);
    const editInvoice = state.invoices.find((inv) => inv.bookingId === editingBooking.id);
    const editHospitalName = editHospital?.name || editInvoice?.snapshot.hospitalName || 'Hospital';
    const editPkgName = editPkg?.name || editInvoice?.snapshot.packageName || 'Package';
    const editRoomLabel = formatRoomBadge(editingBooking.roomNumber);
    const savedDriveUrl =
      editingBooking.driveFolderUrl?.trim() || editCustomer?.driveFolderUrl?.trim() || '';

    return (
      <Modal
        open={bookingModalOpen}
        onClose={closeBookingModal}
        title={editCustomer?.name || 'Booking Details'}
        subtitle={`${editingBooking.bookingCode}${
          editingBooking.babyName ? ` · ${editingBooking.babyName}` : ''
        }${isAdmin && editingBooking.createdByName ? ` · By ${editingBooking.createdByName}` : ''}`}
        size="lg"
        footer={
          <Button variant="primary" type="button" onClick={closeBookingModal}>
            Done
          </Button>
        }
      >
        <div className="space-y-5">
          {/* Top Summary & Instant Controls Card (Status, Paid/Not Paid, Photographer) */}
          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-semibold text-[var(--fg)]">{editPkgName}</div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--fg-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
                    {editHospitalName}
                  </span>
                  {editRoomLabel && (
                    <Badge tone="primary" className="text-[10px]">
                      {editRoomLabel}
                    </Badge>
                  )}
                  <span>·</span>
                  <span>
                    {formatDateDisplay(editingBooking.shootDate)} at {editingBooking.shootTime}
                  </span>
                </div>
              </div>

              {/* Live Status Selector */}
              <div className="w-full sm:w-44 shrink-0">
                {isStaff && editingBooking.status === 'cancelled' ? (
                  <div className="flex sm:justify-end">
                    <Badge tone="neutral">Cancelled</Badge>
                  </div>
                ) : (
                  <Select
                    aria-label="Booking status"
                    value={editingBooking.status}
                    onChange={(e) =>
                      updateBookingStatus(editingBooking.id, e.target.value as BookingStatus)
                    }
                  >
                    {(isStaff ? STAFF_ALLOWED_BOOKING_STATUSES : ALL_BOOKING_STATUSES).map((st) => (
                      <option key={st} value={st}>
                        {BOOKING_STATUS_META[st].label}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            </div>

            {/* Billing Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border-subtle)] tabular-nums text-xs">
              <div>
                <div className="text-[var(--fg-subtle)]">Total</div>
                <div className="text-sm font-semibold text-[var(--fg)] mt-0.5">
                  {formatINR(editingBooking.finalAmountPaise)}
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)]">Paid</div>
                <div className="text-sm font-semibold text-[var(--success)] mt-0.5">
                  {formatINR(editingBooking.amountPaidPaise)}
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)]">Balance Due</div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    editingBooking.status === 'cancelled'
                      ? 'text-[var(--fg-subtle)]'
                      : editingBooking.balanceDuePaise > 0
                        ? 'text-[var(--warning)]'
                        : 'text-[var(--success)]'
                  }`}
                >
                  {editingBooking.status === 'cancelled'
                    ? '—'
                    : formatINR(editingBooking.balanceDuePaise)}
                </div>
              </div>
            </div>

            {/* Single Paid / Not Paid Switch */}
            {editingBooking.status !== 'cancelled' &&
              canRecordPaymentFor(currentUser, editingBooking) && (
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--fg-muted)]">
                    Invoice Payment Status
                  </span>
                  <div className="inline-flex items-center rounded-xl bg-[var(--secondary)] border border-[var(--border)] p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setBookingPaidStatus(editingBooking.id, 'paid', advanceMethod)
                      }
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                        editingBooking.paymentStatus === 'paid'
                          ? 'bg-[var(--success)] text-white shadow-xs'
                          : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {editingBooking.paymentStatus === 'paid' && <Check className="w-3.5 h-3.5" />}
                      Paid
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBookingPaidStatus(editingBooking.id, 'unpaid', advanceMethod)
                      }
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                        editingBooking.paymentStatus !== 'paid'
                          ? 'bg-[var(--warning)] text-white shadow-xs'
                          : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      Not Paid
                    </button>
                  </div>
                </div>
              )}

            {/* Single Admin-Only Assigned Photographer Control */}
            {canAssignBooking(currentUser) && state.staff.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                  <UserCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Assigned Photographer</span>
                </div>
                <div className="w-full sm:w-52">
                  <Select
                    aria-label="Assign photographer"
                    value={getBookingOwnerId(editingBooking)}
                    onChange={(e) => assignBooking(editingBooking.id, e.target.value)}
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
            )}
          </div>

          {/* Primary Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {editInvoice && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => openInvoicePreview(editInvoice.id)}
              >
                <FileText className="w-4 h-4" />
                View Invoice
              </Button>
            )}

            {editCustomer?.whatsappNumber && (
              <a
                href={`tel:${editCustomer.whatsappNumber.replace(/\s+/g, '')}`}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[12px] text-sm font-medium bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors w-full"
              >
                <Phone className="w-4 h-4 text-[var(--primary)]" />
                Call Customer
              </a>
            )}

            {isAdmin && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  closeBookingModal();
                  setActiveNav('payments');
                }}
              >
                <CreditCard className="w-4 h-4" />
                Go to Payments
              </Button>
            )}
          </div>

          {/* Quick WhatsApp Actions */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--fg-muted)]">Send on WhatsApp</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Button
                variant="whatsapp"
                size="sm"
                className="w-full h-10"
                onClick={() =>
                  openWhatsAppComposer({
                    bookingId: editingBooking.id,
                    customerId: editingBooking.customerId,
                    eventKey: 'invoice_delivery',
                  })
                }
              >
                <MessageCircle className="w-4 h-4" />
                Send Invoice
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full h-10"
                onClick={() =>
                  openWhatsAppComposer({
                    bookingId: editingBooking.id,
                    customerId: editingBooking.customerId,
                    eventKey: 'shoot_reminder',
                  })
                }
              >
                <MessageCircle className="w-4 h-4 text-[var(--whatsapp)]" />
                Reminder
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full h-10"
                onClick={() =>
                  openWhatsAppComposer({
                    bookingId: editingBooking.id,
                    customerId: editingBooking.customerId,
                    eventKey: 'gallery_ready',
                  })
                }
              >
                <MessageCircle className="w-4 h-4 text-[var(--whatsapp)]" />
                Gallery Ready
              </Button>
            </div>
          </div>

          {/* Collapsible Inline "Edit Shoot Details" (Starts Collapsed — Zero Duplicate Fields!) */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
            <button
              type="button"
              onClick={() => setEditDetailsExpanded((prev) => !prev)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--secondary)]/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--fg)]">Edit Shoot Details</div>
                  <div className="text-xs text-[var(--fg-muted)] truncate">
                    Room number, date, time, baby name, photo &amp; notes
                  </div>
                </div>
              </div>
              {editDetailsExpanded ? (
                <ChevronUp className="w-4 h-4 text-[var(--fg-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--fg-muted)] shrink-0" />
              )}
            </button>

            {editDetailsExpanded && (
              <form
                onSubmit={handleSaveEditBooking}
                className="px-4 pb-4 pt-3 border-t border-[var(--border-subtle)] space-y-4 totway-tab-enter"
              >
                {formError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Field label="Room Number (Optional)">
                    <Input
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="e.g. Room 312, Suite 4B"
                    />
                  </Field>
                  <Field label="Shoot Date" required>
                    <Input
                      type="date"
                      value={shootDate}
                      onChange={(e) => setShootDate(e.target.value)}
                      required
                    />
                  </Field>
                </div>

                <Field label="Time Slot">
                  <div className="flex flex-wrap gap-2 mb-2">
                    {settings.booking.timeSlots.map((slot) => {
                      const selected = !customTimeOverride.trim() && shootTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setShootTime(slot);
                            setCustomTimeOverride('');
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                              : 'bg-[var(--bg)] text-[var(--fg-muted)] border-[var(--border)] hover:border-[var(--primary)]/50'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                  <Input
                    value={customTimeOverride}
                    onChange={(e) => setCustomTimeOverride(e.target.value)}
                    placeholder="Or type a custom time (e.g. 10:15 AM)"
                  />
                </Field>

                {settings.booking.softOverlapWarning && slotConflicts.length > 0 && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning)]/30 text-xs text-[var(--warning)]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Note: Another shoot is scheduled at this time — you can still save if needed.
                    </span>
                  </div>
                )}

                <Field label="Baby Name">
                  <Input
                    value={editBabyName}
                    onChange={(e) => setEditBabyName(e.target.value)}
                    placeholder="e.g. Baby Aarav"
                  />
                </Field>

                <BabyPhotoUploader
                  value={babyPhotoUrl}
                  onChange={setBabyPhotoUrl}
                  label="Baby Photo"
                  compact
                />

                <Field label="Notes">
                  <Textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Wrap preference, discharge timing..."
                  />
                </Field>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditDetailsExpanded(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    <Check className="w-4 h-4" />
                    Save Shoot Details
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Single Private Google Drive Folder Link Box */}
          <form
            onSubmit={handleSaveEditDriveLink}
            className="p-4 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg)]">
                <Lock className="w-3.5 h-3.5 text-[var(--primary)]" />
                Google Drive Folder Link
              </div>
              <Badge tone="neutral" className="text-[10px]">
                <Lock className="w-2.5 h-2.5" />
                Studio Only — Never Shared
              </Badge>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="url"
                value={editDriveUrl}
                onChange={(e) => {
                  setEditDriveUrl(e.target.value);
                  setEditDriveSavedFlash(false);
                }}
                placeholder="https://drive.google.com/drive/folders/..."
                className="flex-1"
              />
              <div className="flex items-center gap-2 shrink-0">
                <Button type="submit" variant="primary" size="md" className="flex-1 sm:flex-initial">
                  {editDriveSavedFlash ? (
                    <>
                      <Check className="w-4 h-4" />
                      Saved
                    </>
                  ) : (
                    'Save'
                  )}
                </Button>
                {savedDriveUrl && (
                  <a
                    href={savedDriveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-[10px] text-xs font-medium bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Open
                  </a>
                )}
              </div>
            </div>
          </form>

          {editingBooking.notes && !editDetailsExpanded && (
            <div className="text-xs text-[var(--fg-muted)] px-1">
              <span className="font-medium text-[var(--fg)]">Notes: </span>
              {editingBooking.notes}
            </div>
          )}
        </div>
      </Modal>
    );
  }

  // =========================================================================
  // STEP 4: BOOKING SAVED! (With Back-to-Edit & Live Paid / Not Paid Switch)
  // =========================================================================
  if (bookingModalOpen && step === 4 && createdResult) {
    const liveBooking =
      bookings.find((b) => b.id === createdResult.booking.id) ?? createdResult.booking;
    const liveInvoice =
      state.invoices.find((inv) => inv.bookingId === liveBooking.id) ?? createdResult.invoice;
    const { customerName, hospitalName, packageName } = createdResult;
    const isPaid = liveBooking.paymentStatus === 'paid';
    const roomLabel = formatRoomBadge(liveBooking.roomNumber);
    const linkedTask = (state.editingTasks ?? []).find((t) => t.invoiceId === liveInvoice.id);
    const expectedDeliveryDate =
      linkedTask?.deliveryDeadline || computeDeliveryDeadline(liveInvoice.issuedAt);

    return (
      <Modal
        open={bookingModalOpen}
        onClose={closeBookingModal}
        title="Booking Saved!"
        size="lg"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <Button variant="outline" type="button" onClick={handleBack}>
              <ArrowLeft className="w-4 h-4" />
              Back to Edit
            </Button>
            <Button variant="primary" onClick={closeBookingModal}>
              Done
            </Button>
          </div>
        }
      >
        <div className="py-2 space-y-6 totway-page-enter">
          {/* Warm Confirmation Header */}
          <div className="text-center space-y-2.5">
            <div className="mx-auto h-14 w-14 rounded-full bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-heading text-2xl text-[var(--fg)]">{customerName}</h3>
              <p className="text-sm text-[var(--fg-muted)] mt-0.5">
                {packageName} · {hospitalName}
                {roomLabel ? ` · ${roomLabel}` : ''}
              </p>
              <p className="text-xs text-[var(--fg-subtle)] mt-1">
                {formatDateDisplay(liveBooking.shootDate)} at {liveBooking.shootTime}
              </p>
            </div>
          </div>

          {/* Booking & Invoice Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <div className="text-[11px] text-[var(--fg-subtle)]">Booking Code</div>
              <div className="text-sm font-semibold text-[var(--fg)] tabular-nums mt-0.5">
                {liveBooking.bookingCode}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <div className="text-[11px] text-[var(--fg-subtle)]">Invoice</div>
              <div className="text-sm font-semibold text-[var(--primary)] tabular-nums mt-0.5 truncate">
                {liveInvoice.invoiceNumber}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <div className="text-[11px] text-[var(--fg-subtle)]">Total</div>
              <div className="text-sm font-semibold text-[var(--fg)] tabular-nums mt-0.5">
                {formatINR(liveBooking.finalAmountPaise)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <div className="text-[11px] text-[var(--fg-subtle)]">Invoice Status</div>
              <div
                className={`text-sm font-semibold mt-0.5 ${
                  isPaid ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                }`}
              >
                {isPaid ? 'Paid' : 'Not Paid'}
              </div>
            </div>
          </div>

          {/* Automatic Editor & 3-Day Delivery Reminder Confirmation */}
          <div className="px-4 py-3 rounded-2xl bg-[var(--primary)]/8 border border-[var(--primary)]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--fg)]">
              Automatically sent to <span className="text-[var(--primary)] font-semibold">Editor Dashboard</span>
            </span>
            <Badge tone="primary" className="tabular-nums">
              Delivery due {formatDateDisplay(expectedDeliveryDate)} (3-day reminder active)
            </Badge>
          </div>

          {/* 1-Tap Paid / Not Paid Switch before Sending Invoice */}
          {canRecordPaymentFor(currentUser, liveBooking) && (
            <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[var(--fg)]">Invoice Payment Status</div>
                <div className="text-[11px] text-[var(--fg-muted)]">
                  Confirm Paid or Not Paid before sending on WhatsApp.
                </div>
              </div>
              <div
                role="group"
                aria-label="Toggle invoice paid status"
                className="inline-flex items-center rounded-xl bg-[var(--secondary)] border border-[var(--border)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChoice('paid');
                    setBookingPaidStatus(liveBooking.id, 'paid', advanceMethod);
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                    isPaid
                      ? 'bg-[var(--success)] text-white shadow-xs'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {isPaid && <Check className="w-3.5 h-3.5" />}
                  Paid
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChoice('unpaid');
                    setBookingPaidStatus(liveBooking.id, 'unpaid', advanceMethod);
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                    !isPaid
                      ? 'bg-[var(--warning)] text-white shadow-xs'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  Not Paid
                </button>
              </div>
            </div>
          )}

          {/* Primary Next Actions (keeps Step 4 open underneath so Back returns right here) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="whatsapp"
              size="lg"
              className="w-full"
              onClick={() => {
                openWhatsAppComposer({
                  bookingId: liveBooking.id,
                  customerId: liveBooking.customerId,
                  eventKey: 'invoice_delivery',
                });
              }}
            >
              <MessageCircle className="w-4 h-4" />
              Send Invoice on WhatsApp
            </Button>

            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => {
                openInvoicePreview(liveInvoice.id);
              }}
            >
              <FileText className="w-4 h-4" />
              View Invoice
            </Button>
          </div>

          {/* Quiet Optional Private Drive Link Box */}
          <div className="p-4 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--fg)] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[var(--primary)]" />
                Google Drive Folder Link (Private — Optional)
              </span>
              <Badge tone="neutral" className="text-[10px]">
                Admin Only — Never Shared
              </Badge>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="url"
                value={postSaveDriveUrl}
                onChange={(e) => {
                  setPostSaveDriveUrl(e.target.value);
                  setPostSaveDriveSaved(false);
                }}
                placeholder="Paste Drive folder link now or add it later..."
                className="flex-1"
              />
              <Button
                type="button"
                variant={postSaveDriveSaved ? 'secondary' : 'outline'}
                size="md"
                disabled={!postSaveDriveUrl.trim()}
                onClick={handleSavePostDriveLink}
              >
                {postSaveDriveSaved ? (
                  <>
                    <Check className="w-4 h-4 text-[var(--success)]" />
                    Saved
                  </>
                ) : (
                  'Save Link'
                )}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  // =========================================================================
  // NEW BOOKING: 3-STEP WIZARD
  // =========================================================================
  const wizardSteps: Array<{ num: 1 | 2 | 3; label: string; shortLabel: string }> = [
    { num: 1, label: 'Room & Customer', shortLabel: 'Customer' },
    { num: 2, label: 'Shoot Details', shortLabel: 'Details' },
    { num: 3, label: 'Package & Payment', shortLabel: 'Package' },
  ];

  const isRevising = Boolean(createdResult);

  const wizardFooter = (
    <div className="w-full flex items-center justify-between gap-2">
      {step === 1 ? (
        isRevising ? (
          <Button variant="outline" type="button" onClick={() => setStep(4)} className="shrink-0">
            <ArrowLeft className="w-4 h-4" />
            Summary
          </Button>
        ) : (
          <Button variant="outline" type="button" onClick={closeBookingModal} className="shrink-0">
            Cancel
          </Button>
        )
      ) : (
        <Button variant="outline" type="button" onClick={handleBack} className="shrink-0">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
      )}

      {step === 1 && (
        <Button type="button" onClick={handleNext} className="shrink-0">
          <span className="sm:hidden">Next: Details</span>
          <span className="hidden sm:inline">Next: Shoot Details</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      )}
      {step === 2 && (
        <Button type="button" onClick={handleNext} className="shrink-0">
          <span className="sm:hidden">Next: Package</span>
          <span className="hidden sm:inline">Next: Package &amp; Payment</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      )}
      {step === 3 && (
        <Button type="button" onClick={handleCompleteBooking} className="shrink-0 px-3.5 sm:px-4">
          <Check className="w-4 h-4" />
          <span className="sm:hidden">{isRevising ? 'Update Invoice' : 'Save & Invoice'}</span>
          <span className="hidden sm:inline">
            {isRevising ? 'Update Booking & Invoice' : 'Save Booking & Create Invoice'}
          </span>
        </Button>
      )}
    </div>
  );

  return (
    <Modal
      open={bookingModalOpen}
      onClose={closeBookingModal}
      title={isRevising ? `Edit Booking · ${createdResult?.booking.bookingCode}` : 'New Booking'}
      size="lg"
      footer={wizardFooter}
    >
      <div className="space-y-6">
        {/* Clean Step Progress Bar (tap any completed step — or any step while revising — to go back) */}
        <nav aria-label="Booking steps" className="grid grid-cols-3 gap-2">
          {wizardSteps.map((s) => {
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            const canJump = !isCurrent && (isDone || isRevising);
            return (
              <button
                key={s.num}
                type="button"
                disabled={!canJump}
                onClick={() => {
                  if (canJump) {
                    setFormError(null);
                    setStep(s.num);
                  }
                }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all min-w-0 ${
                  isCurrent
                    ? 'bg-[var(--primary)]/10 border-[var(--primary)] text-[var(--fg)]'
                    : canJump
                      ? 'bg-[var(--card)] border-[var(--border)] text-[var(--fg)] hover:border-[var(--primary)]/50 cursor-pointer'
                      : 'bg-transparent border-[var(--border-subtle)] text-[var(--fg-subtle)] cursor-default'
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                    isCurrent
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : isDone
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--secondary)] text-[var(--fg-muted)]'
                  }`}
                >
                  {isDone ? <Check className="w-3 h-3" /> : s.num}
                </span>
                <span className="text-xs font-medium truncate sm:hidden">{s.shortLabel}</span>
                <span className="text-xs font-medium truncate hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </nav>

        {formError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
            {formError}
          </div>
        )}

        {/* ---------------------------------------------------------------
            STEP 1: ROOM NUMBER (OPTIONAL, FIRST) & CUSTOMER
           --------------------------------------------------------------- */}
        {step === 1 && (
          <div key="wizard-step-1" className="space-y-5 totway-tab-enter">
            {/* Room Number First (Optional) */}
            <Field
              label="Room Number (Optional)"
              hint="Enter the hospital room or suite number first, or leave blank."
            >
              <Input
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. Room 312, Suite 4B"
                autoFocus
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCustomerMode('new');
                  setFormError(null);
                }}
                className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 ${
                  customerMode === 'new'
                    ? 'bg-[var(--primary)]/10 border-[var(--primary)] ring-1 ring-[var(--primary)]/30'
                    : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/40'
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                    customerMode === 'new'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'bg-[var(--secondary)] text-[var(--primary)]'
                  }`}
                >
                  <UserPlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--fg)]">New Customer</div>
                  <div className="text-[11px] text-[var(--fg-muted)] truncate">
                    First-time family
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={customers.length === 0}
                onClick={() => {
                  setCustomerMode('existing');
                  if (!customerId && customers[0]) {
                    handleSelectExistingCustomer(customers[0].id);
                  }
                  setFormError(null);
                }}
                className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 ${
                  customerMode === 'existing'
                    ? 'bg-[var(--primary)]/10 border-[var(--primary)] ring-1 ring-[var(--primary)]/30'
                    : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/40'
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                    customerMode === 'existing'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                      : 'bg-[var(--secondary)] text-[var(--primary)]'
                  }`}
                >
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--fg)]">Existing Customer</div>
                  <div className="text-[11px] text-[var(--fg-muted)] truncate">
                    {customers.length} saved
                  </div>
                </div>
              </button>
            </div>

            {customerMode === 'new' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Customer Name" required>
                    <Input
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      placeholder="e.g. Priya & Karthik Nair"
                    />
                  </Field>
                  <Field label="WhatsApp Number" required>
                    <Input
                      type="tel"
                      value={newCustWhatsapp}
                      onChange={(e) => setNewCustWhatsapp(e.target.value)}
                      placeholder="+91 98450 00000"
                    />
                  </Field>
                  <Field label="Baby Name (Optional)">
                    <Input
                      value={newCustBabyName}
                      onChange={(e) => setNewCustBabyName(e.target.value)}
                      placeholder="e.g. Baby Aarav"
                    />
                  </Field>
                </div>

                <BabyPhotoUploader
                  value={babyPhotoUrl}
                  onChange={setBabyPhotoUrl}
                  label="Baby Photo (Optional)"
                  compact
                />

                <div>
                  <button
                    type="button"
                    onClick={() => setShowCustomerExtras((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    {showCustomerExtras ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        Hide email &amp; backup Drive link
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        Add email or backup Drive link (optional)
                      </>
                    )}
                  </button>

                  {showCustomerExtras && (
                    <div className="mt-3 p-4 rounded-2xl bg-[var(--secondary)]/50 border border-[var(--border)] space-y-3.5 totway-tab-enter">
                      <Field label="Email (Optional)">
                        <Input
                          type="email"
                          value={newCustEmail}
                          onChange={(e) => setNewCustEmail(e.target.value)}
                          placeholder="name@example.com"
                        />
                      </Field>

                      <Field
                        label="External Backup Drive Link (Private — Optional)"
                        hint="Paste your photo backup folder link anytime — never shared with clients."
                      >
                        <Input
                          type="url"
                          value={newCustDriveUrl}
                          onChange={(e) => setNewCustDriveUrl(e.target.value)}
                          placeholder="https://drive.google.com/drive/folders/..."
                        />
                      </Field>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search saved customer by name or phone..."
                    className="pl-10"
                  />
                </div>

                <div className="max-h-64 overflow-y-auto space-y-2 pr-0.5">
                  {filteredCustomers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--fg-muted)]">
                      No matching customer found.
                    </div>
                  ) : (
                    filteredCustomers.map((c) => {
                      const selected = customerId === c.id;
                      const hosp = c.primaryHospitalId
                        ? hospitalMap.get(c.primaryHospitalId)
                        : undefined;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectExistingCustomer(c.id)}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            selected
                              ? 'bg-[var(--primary)]/10 border-[var(--primary)]'
                              : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/40'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {c.babyPhotoUrl ? (
                              <img
                                src={c.babyPhotoUrl}
                                alt={c.name}
                                className="h-9 w-9 rounded-full object-cover border border-[var(--border)] shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center shrink-0">
                                {getInitials(c.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[var(--fg)] truncate">
                                {c.name}
                                {c.babyName && (
                                  <span className="text-xs text-[var(--primary)] font-normal">
                                    {' '}
                                    · {c.babyName}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-[var(--fg-muted)] truncate tabular-nums">
                                {c.whatsappNumber}
                                {hosp ? ` · ${hosp.name}` : ''}
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <span className="h-5 w-5 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------------------------------------------------------
            STEP 2: HOSPITAL, DATE & TIME
           --------------------------------------------------------------- */}
        {step === 2 && (
          <div key="wizard-step-2" className="space-y-5 totway-tab-enter">
            {/* Hospital Selector (Staff chooses existing only; Admin can also add new) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium tracking-wide text-[var(--fg-muted)] inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Hospital / Location
                </label>
                {allowAddHospital && activeHospitals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAddingNewHospital((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer"
                  >
                    {addingNewHospital ? (
                      'Choose saved hospital'
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Add New Hospital
                      </>
                    )}
                  </button>
                )}
              </div>

              {!(allowAddHospital && addingNewHospital) ? (
                activeHospitals.length > 0 ? (
                  <Select value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}>
                    {activeHospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.areaCity}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="p-4 rounded-2xl bg-[var(--warning-bg)] border border-[var(--warning)]/25 text-xs text-[var(--warning)]">
                    No hospitals available yet. Please ask Admin to add a hospital first.
                  </div>
                )
              ) : (
                <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
                  <Field label="Hospital Name" required>
                    <Input
                      value={newHospName}
                      onChange={(e) => setNewHospName(e.target.value)}
                      placeholder="e.g. Cloudnine Hospital — Whitefield"
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Address">
                      <Input
                        value={newHospAddress}
                        onChange={(e) => setNewHospAddress(e.target.value)}
                        placeholder="Road, landmark"
                      />
                    </Field>
                    <Field label="Area / City">
                      <Input
                        value={newHospAreaCity}
                        onChange={(e) => setNewHospAreaCity(e.target.value)}
                        placeholder="Bengaluru"
                      />
                    </Field>
                  </div>
                </div>
              )}
            </div>

            {/* Date & Optional Admin Staff Assignment */}
            <div className={isAdmin && state.staff.length > 0 ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
              <Field label="Shoot Date" required>
                <Input
                  type="date"
                  value={shootDate}
                  onChange={(e) => setShootDate(e.target.value)}
                  required
                />
              </Field>

              {isAdmin && state.staff.length > 0 && (
                <Field label="Assign to Photographer / Staff">
                  <Select
                    value={assignedToId}
                    onChange={(e) => setAssignedToId(e.target.value)}
                  >
                    <option value="admin">Admin (Studio Owner)</option>
                    {state.staff.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                        {!member.isActive ? ' (Disabled)' : ''}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>

            {/* Time Slots */}
            <Field label="Time Slot">
              <div className="flex flex-wrap gap-2 mb-2.5">
                {settings.booking.timeSlots.map((slot) => {
                  const selected = !customTimeOverride.trim() && shootTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setShootTime(slot);
                        setCustomTimeOverride('');
                      }}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                          : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              <Input
                value={customTimeOverride}
                onChange={(e) => setCustomTimeOverride(e.target.value)}
                placeholder="Or enter a custom time (optional)"
              />
            </Field>

            {/* Calm 1-Line Slot Conflict Tip */}
            {settings.booking.softOverlapWarning && slotConflicts.length > 0 && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning)]/30 text-xs text-[var(--warning)]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Note: Another shoot is scheduled at this time — you can still book if needed.
                </span>
              </div>
            )}

            {/* Notes */}
            <Field label="Notes (Optional)">
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Wrap colors, discharge timing, or special requests..."
              />
            </Field>
          </div>
        )}

        {/* ---------------------------------------------------------------
            STEP 3: PACKAGE, OFFER & ADVANCE
           --------------------------------------------------------------- */}
        {step === 3 && (
          <div key="wizard-step-3" className="space-y-5 totway-tab-enter">
            {/* Clickable Package Cards */}
            <div className="space-y-2.5">
              <label className="block text-xs font-medium tracking-wide text-[var(--fg-muted)]">
                Choose Package
              </label>
              {activePackages.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[var(--warning-bg)] border border-[var(--warning)]/25 text-xs text-[var(--warning)]">
                  No active packages available. Please add or activate a package first.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activePackages.map((pkg) => {
                    const selected = selectedPackage?.id === pkg.id;
                    const showStrike =
                      settings.pricing.showOriginalStrikePrice &&
                      pkg.originalPricePaise > pkg.offerPricePaise;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setPackageId(pkg.id);
                          if (offerId) {
                            const currentOffer = offers.find((o) => o.id === offerId);
                            if (
                              !currentOffer ||
                              !validateOfferForBooking(currentOffer, pkg.id, shootDate).valid
                            ) {
                              setOfferId('');
                            }
                          }
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                          selected
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)] ring-1 ring-[var(--primary)]/30'
                            : 'bg-[var(--card)] border-[var(--border)] hover:border-[var(--primary)]/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-medium text-sm text-[var(--fg)] leading-snug">
                            {pkg.name}
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-sm font-semibold text-[var(--primary)]">
                              {formatINR(pkg.offerPricePaise)}
                            </div>
                            {showStrike && (
                              <div className="text-[11px] text-[var(--fg-subtle)] line-through">
                                {formatINR(pkg.originalPricePaise)}
                              </div>
                            )}
                          </div>
                        </div>
                        {pkg.includedServices.length > 0 && (
                          <ul className="space-y-1 text-[11px] text-[var(--fg-muted)]">
                            {pkg.includedServices.slice(0, 3).map((inc, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <Check className="w-3 h-3 text-[var(--primary)] shrink-0 mt-0.5" />
                                <span className="line-clamp-1">{inc}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Collapsible Coupon / Custom Price */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPricingExtras((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-medium text-[var(--fg)] hover:bg-[var(--secondary)]/50 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Add coupon or custom price</span>
                  {(selectedOfferObj || customOverridePaise !== null) && !showPricingExtras && (
                    <Badge tone="primary" className="text-[10px]">
                      Applied
                    </Badge>
                  )}
                </span>
                {showPricingExtras ? (
                  <ChevronUp className="w-4 h-4 text-[var(--fg-muted)]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--fg-muted)]" />
                )}
              </button>

              {showPricingExtras && (
                <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Offer / Coupon">
                    <Select value={offerId} onChange={(e) => setOfferId(e.target.value)}>
                      <option value="">No offer</option>
                      {eligibleOffers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.title}
                          {o.code ? ` (${o.code})` : ''} —{' '}
                          {o.discountType === 'fixed'
                            ? `${formatINR(o.discountValue)} off`
                            : `${o.discountValue}% off`}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  {settings.pricing.allowCustomBookingOverride && (
                    <Field
                      label="Custom Price (₹)"
                      hint="Changes price for this customer only"
                    >
                      <Input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={customOverrideRupees}
                        onChange={(e) => setCustomOverrideRupees(e.target.value)}
                        placeholder="Leave blank for package price"
                      />
                    </Field>
                  )}
                </div>
              )}
            </div>

            {/* Crisp Price Summary */}
            {livePricing && (
              <div className="p-4 rounded-2xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-2 text-sm tabular-nums">
                <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <span>
                    {customOverridePaise !== null ? 'Custom Price' : 'Package Price'}
                  </span>
                  <span className="text-[var(--fg)] font-medium">
                    {formatINR(livePricing.effectiveBasePricePaise)}
                  </span>
                </div>

                {livePricing.offerDiscountPaise > 0 && (
                  <div className="flex items-center justify-between text-xs text-[var(--success)]">
                    <span>
                      Discount{selectedOfferObj ? ` (${selectedOfferObj.title})` : ''}
                    </span>
                    <span className="font-medium">
                      -{formatINR(livePricing.offerDiscountPaise)}
                    </span>
                  </div>
                )}

                {livePricing.gstEnabled && (
                  <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                    <span>
                      GST ({livePricing.gstRate}%{' '}
                      {livePricing.gstType === 'cgst_sgst' ? 'CGST + SGST' : 'IGST'}
                      {livePricing.gstMode === 'inclusive' ? ', incl.' : ''})
                    </span>
                    <span className="text-[var(--fg)]">
                      {formatINR(livePricing.totalGstPaise)}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                  <span className="font-semibold text-[var(--fg)]">Total Amount</span>
                  <span className="font-heading text-xl font-semibold text-[var(--fg)]">
                    {formatINR(livePricing.finalAmountPaise)}
                  </span>
                </div>
              </div>
            )}

            {/* Payment Status: Paid | Not Paid (Paid selected by default) */}
            <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium tracking-wide text-[var(--fg-muted)]">
                  Payment Status
                </label>
                <div
                  role="group"
                  aria-label="Select payment status"
                  className="grid grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('paid')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      paymentChoice === 'paid'
                        ? 'bg-[var(--success-bg)] border-[var(--success)] text-[var(--success)] ring-1 ring-[var(--success)]/30'
                        : 'bg-[var(--secondary)]/45 border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--primary)]/40 hover:text-[var(--fg)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">Paid</div>
                      <div className="text-[11px] opacity-80 truncate">Mark invoice as Paid</div>
                    </div>
                    {paymentChoice === 'paid' && (
                      <span className="h-5 w-5 rounded-full bg-[var(--success)] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentChoice('unpaid')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      paymentChoice === 'unpaid'
                        ? 'bg-[var(--warning-bg)] border-[var(--warning)] text-[var(--warning)] ring-1 ring-[var(--warning)]/30'
                        : 'bg-[var(--secondary)]/45 border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--primary)]/40 hover:text-[var(--fg)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">Not Paid</div>
                      <div className="text-[11px] opacity-80 truncate">Mark invoice Unpaid</div>
                    </div>
                    {paymentChoice === 'unpaid' && (
                      <span className="h-5 w-5 rounded-full bg-[var(--warning)] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {paymentChoice === 'paid' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium tracking-wide text-[var(--fg-muted)]">
                    Payment Method
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {acceptedMethods.map((method) => {
                      const active = advanceMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setAdvanceMethod(method)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                              : 'bg-[var(--secondary)]/60 text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                          }`}
                        >
                          {SHORT_METHOD_LABELS[method]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {livePricing && (
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-xs font-medium text-[var(--fg-muted)]">Invoice Status</span>
                  {paymentChoice === 'paid' ? (
                    <span className="text-sm font-semibold text-[var(--success)]">
                      Paid · {formatINR(livePricing.finalAmountPaise)}
                    </span>
                  ) : (
                    <span className="text-sm font-semibold text-[var(--warning)]">
                      Not Paid · {formatINR(livePricing.finalAmountPaise)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
