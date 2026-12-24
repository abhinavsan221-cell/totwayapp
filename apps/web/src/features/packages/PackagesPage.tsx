import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Edit3,
  Package as PackageIcon,
  Percent,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  type DiscountType,
  type Offer,
  type OfferType,
  type StudioPackage,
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
  Select,
  Switch,
  Textarea,
} from '../../components/ui/Primitives';
import { BabyPhotoUploader } from '../../components/shared/BabyPhotoUploader';
import { formatDateDisplay, getTodayISO } from '../../utils/formatters';

export interface PackagesPageProps {
  initialTab?: 'packages' | 'offers';
}

const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  coupon: 'Coupon Code',
  seasonal: 'Seasonal Offer',
  package_specific: 'Package Special',
  general: 'General Discount',
};

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `pkg-${Date.now().toString(36)}`
  );
}

const CompactToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="inline-flex items-center gap-2.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors cursor-pointer"
  >
    <span
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </span>
    <span>{label ?? (checked ? 'Active' : 'Paused')}</span>
  </button>
);

export const PackagesPage: React.FC<PackagesPageProps> = ({ initialTab = 'packages' }) => {
  const { state, upsertPackage, deletePackage, upsertOffer, deleteOffer, notify } = useStudio();
  const { packages, offers, settings } = state;
  const todayISO = getTodayISO();

  const [activeTab, setActiveTab] = useState<'packages' | 'offers'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const sortedPackages = useMemo(
    () => [...packages].sort((a, b) => a.sortOrder - b.sortOrder),
    [packages]
  );

  const packageMap = useMemo(
    () => new Map(packages.map((p) => [p.id, p])),
    [packages]
  );

  // ---------------- Package Modal State ----------------
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<StudioPackage | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgOriginalRupees, setPkgOriginalRupees] = useState('');
  const [pkgOfferRupees, setPkgOfferRupees] = useState('');
  const [pkgGstOverride, setPkgGstOverride] = useState('');
  const [pkgServices, setPkgServices] = useState<string[]>([]);
  const [newServiceDraft, setNewServiceDraft] = useState('');
  const [pkgImageUrl, setPkgImageUrl] = useState<string | undefined>(undefined);
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgError, setPkgError] = useState<string | null>(null);
  const [confirmDeletePkg, setConfirmDeletePkg] = useState(false);

  // ---------------- Offer Modal State ----------------
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const [offerType, setOfferType] = useState<OfferType>('coupon');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [applicablePackageId, setApplicablePackageId] = useState('');
  const [startsAt, setStartsAt] = useState(todayISO);
  const [expiresAt, setExpiresAt] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [offerActive, setOfferActive] = useState(true);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [confirmDeleteOffer, setConfirmDeleteOffer] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // ---------------- Package Handlers ----------------
  const openAddPackage = () => {
    setEditingPkg(null);
    setPkgName('');
    setPkgDescription('');
    setPkgOriginalRupees('12000');
    setPkgOfferRupees('9999');
    setPkgGstOverride('');
    setPkgServices([
      'Hospital Room Newborn Session',
      '20 High-Resolution Retouched Portraits',
      'Sanitized Organic Wraps & Props',
    ]);
    setNewServiceDraft('');
    setPkgImageUrl(undefined);
    setPkgActive(true);
    setPkgError(null);
    setConfirmDeletePkg(false);
    setPkgModalOpen(true);
  };

  const openEditPackage = (pkg: StudioPackage) => {
    setEditingPkg(pkg);
    setPkgName(pkg.name);
    setPkgDescription(pkg.description);
    setPkgOriginalRupees(String(paiseToRupees(pkg.originalPricePaise)));
    setPkgOfferRupees(String(paiseToRupees(pkg.offerPricePaise)));
    setPkgGstOverride(pkg.gstRateOverride != null ? String(pkg.gstRateOverride) : '');
    setPkgServices([...pkg.includedServices]);
    setNewServiceDraft('');
    setPkgImageUrl(pkg.imageUrl);
    setPkgActive(pkg.isActive);
    setPkgError(null);
    setConfirmDeletePkg(false);
    setPkgModalOpen(true);
  };

  const handleAddService = (value?: string) => {
    const clean = (value ?? newServiceDraft).trim();
    if (!clean) return;
    if (pkgServices.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      if (!value) setNewServiceDraft('');
      return;
    }
    setPkgServices((prev) => [...prev, clean]);
    if (!value) setNewServiceDraft('');
  };

  const handleTogglePackageActive = (pkg: StudioPackage, next: boolean) => {
    upsertPackage({
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      description: pkg.description,
      originalPricePaise: pkg.originalPricePaise,
      offerPricePaise: pkg.offerPricePaise,
      gstRateOverride: pkg.gstRateOverride ?? null,
      includedServices: pkg.includedServices,
      imageUrl: pkg.imageUrl,
      isActive: next,
      sortOrder: pkg.sortOrder,
    });
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    setPkgError(null);

    const origNum = Number(pkgOriginalRupees);
    const offerNum = Number(pkgOfferRupees);
    if (!pkgName.trim()) {
      setPkgError('Please enter a package name.');
      return;
    }
    if (!Number.isFinite(origNum) || origNum <= 0) {
      setPkgError('Please enter a valid original price.');
      return;
    }
    if (!Number.isFinite(offerNum) || offerNum <= 0) {
      setPkgError('Please enter a valid offer price.');
      return;
    }

    let parsedGst: number | null = null;
    if (pkgGstOverride.trim() !== '') {
      const g = Number(pkgGstOverride);
      if (!Number.isFinite(g) || g < 0 || g > 50) {
        setPkgError('GST rate must be between 0% and 50%.');
        return;
      }
      parsedGst = g;
    }

    upsertPackage({
      id: editingPkg?.id,
      name: pkgName.trim(),
      slug: editingPkg?.slug || slugify(pkgName.trim()),
      description: pkgDescription.trim() || 'Curated Totway Studios portrait session.',
      originalPricePaise: rupeesToPaise(origNum),
      offerPricePaise: rupeesToPaise(offerNum),
      gstRateOverride: parsedGst,
      includedServices: pkgServices.filter((s) => s.trim().length > 0),
      imageUrl: pkgImageUrl,
      isActive: pkgActive,
      sortOrder: editingPkg?.sortOrder ?? packages.length + 1,
    });
    setPkgModalOpen(false);
  };

  // ---------------- Offer Handlers ----------------
  const openAddOffer = () => {
    setEditingOffer(null);
    setOfferTitle('');
    setOfferCode('');
    setOfferType('coupon');
    setDiscountType('fixed');
    setDiscountValueInput('1000');
    setApplicablePackageId('');
    setStartsAt(todayISO);
    setExpiresAt('');
    setMaxUses('');
    setOfferActive(true);
    setOfferError(null);
    setConfirmDeleteOffer(false);
    setOfferModalOpen(true);
  };

  const openEditOffer = (offer: Offer) => {
    setEditingOffer(offer);
    setOfferTitle(offer.title);
    setOfferCode(offer.code || '');
    setOfferType(offer.offerType);
    setDiscountType(offer.discountType);
    setDiscountValueInput(
      offer.discountType === 'fixed'
        ? String(paiseToRupees(offer.discountValue))
        : String(offer.discountValue)
    );
    setApplicablePackageId(offer.applicablePackageId || '');
    setStartsAt(offer.startsAt?.slice(0, 10) || '');
    setExpiresAt(offer.expiresAt?.slice(0, 10) || '');
    setMaxUses(offer.maxUses != null ? String(offer.maxUses) : '');
    setOfferActive(offer.isActive);
    setOfferError(null);
    setConfirmDeleteOffer(false);
    setOfferModalOpen(true);
  };

  const handleToggleOfferActive = (offer: Offer, next: boolean) => {
    upsertOffer({
      id: offer.id,
      title: offer.title,
      code: offer.code,
      offerType: offer.offerType,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      applicablePackageId: offer.applicablePackageId ?? null,
      startsAt: offer.startsAt,
      expiresAt: offer.expiresAt,
      maxUses: offer.maxUses ?? null,
      currentUses: offer.currentUses,
      isActive: next,
    });
  };

  const handleCopyCode = async (couponCode: string) => {
    try {
      await navigator.clipboard.writeText(couponCode);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    setCopiedCode(couponCode);
    notify('Coupon copied', `${couponCode} is ready to paste.`, 'info');
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === couponCode ? null : prev));
    }, 1800);
  };

  const handleSaveOffer = (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError(null);

    if (!offerTitle.trim()) {
      setOfferError('Please enter an offer title.');
      return;
    }

    const numericVal = Number(discountValueInput);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      setOfferError('Please enter a valid discount amount.');
      return;
    }
    if (discountType === 'percentage' && numericVal > 100) {
      setOfferError('Percentage discount cannot be more than 100%.');
      return;
    }
    if (startsAt && expiresAt && expiresAt < startsAt) {
      setOfferError('End date must be on or after the start date.');
      return;
    }

    let parsedMaxUses: number | null = null;
    if (maxUses.trim() !== '') {
      const m = Math.floor(Number(maxUses));
      if (!Number.isFinite(m) || m <= 0) {
        setOfferError('Max uses must be a whole number, or leave blank for unlimited.');
        return;
      }
      parsedMaxUses = m;
    }

    upsertOffer({
      id: editingOffer?.id,
      title: offerTitle.trim(),
      code: offerCode.trim() ? offerCode.trim().toUpperCase().replace(/\s+/g, '') : undefined,
      offerType,
      discountType,
      discountValue:
        discountType === 'fixed'
          ? rupeesToPaise(numericVal)
          : Math.round(numericVal * 100) / 100,
      applicablePackageId: applicablePackageId || null,
      startsAt: startsAt || undefined,
      expiresAt: expiresAt || undefined,
      maxUses: parsedMaxUses,
      currentUses: editingOffer?.currentUses ?? 0,
      isActive: offerActive,
    });
    setOfferModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
          Packages &amp; Offers
        </h1>
        <p className="text-sm text-[var(--fg-muted)] mt-1">
          Set your photoshoot packages, prices, and studio discounts.
        </p>
      </div>

      {/* Segmented Switch + Contextual Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Packages and offers"
          className="inline-flex p-1 rounded-full bg-[var(--secondary)] border border-[var(--border)] w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'packages'}
            onClick={() => setActiveTab('packages')}
            className={`flex-1 sm:flex-initial px-5 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'packages'
                ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Packages
            <span className="ml-2 text-xs text-[var(--fg-subtle)] tabular-nums">
              {packages.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'offers'}
            onClick={() => setActiveTab('offers')}
            className={`flex-1 sm:flex-initial px-5 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
              activeTab === 'offers'
                ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Offers &amp; Coupons
            <span className="ml-2 text-xs text-[var(--fg-subtle)] tabular-nums">
              {offers.length}
            </span>
          </button>
        </div>

        {activeTab === 'packages' ? (
          <Button variant="primary" size="lg" onClick={openAddPackage} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            Add Package
          </Button>
        ) : (
          <Button variant="primary" size="lg" onClick={openAddOffer} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            Add Offer
          </Button>
        )}
      </div>

      {/* ======================== PACKAGES TAB ======================== */}
      {activeTab === 'packages' && (
        <div key="tab-packages" className="totway-tab-enter">
          {sortedPackages.length === 0 ? (
            <EmptyState
              icon={<PackageIcon className="w-5 h-5" />}
              title="No packages yet"
              description="Add your first photography package with pricing and what’s included."
              action={
                <Button onClick={openAddPackage}>
                  <Plus className="w-4 h-4" />
                  Add Package
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {sortedPackages.map((pkg) => {
                const hasSavings = pkg.originalPricePaise > pkg.offerPricePaise;
                return (
                  <Card
                    key={pkg.id}
                    className={`overflow-hidden flex flex-col justify-between transition-opacity ${
                      !pkg.isActive ? 'opacity-65' : ''
                    }`}
                  >
                    <div>
                      {pkg.imageUrl && (
                        <div className="h-48 w-full bg-[var(--secondary)] overflow-hidden border-b border-[var(--border-subtle)]">
                          <img
                            src={pkg.imageUrl}
                            alt={pkg.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="p-6 space-y-5">
                        {/* Title & Description */}
                        <div className="space-y-1.5">
                          <h2 className="font-heading text-2xl text-[var(--fg)] leading-snug">
                            {pkg.name}
                          </h2>
                          <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
                            {pkg.description}
                          </p>
                        </div>

                        {/* Price Display */}
                        <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
                          <span className="font-heading text-3xl font-semibold text-[var(--fg)] leading-none">
                            {formatINR(pkg.offerPricePaise)}
                          </span>
                          {hasSavings && (
                            <span className="text-sm text-[var(--fg-subtle)] line-through">
                              {formatINR(pkg.originalPricePaise)}
                            </span>
                          )}
                          {settings.gst.enabled && pkg.gstRateOverride != null && (
                            <span className="text-xs text-[var(--fg-subtle)]">
                              · {pkg.gstRateOverride}% GST
                            </span>
                          )}
                        </div>

                        {/* Compact Included Services */}
                        {pkg.includedServices.length > 0 && (
                          <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
                            {pkg.includedServices.map((service, idx) => (
                              <li
                                key={`${pkg.id}-srv-${idx}`}
                                className="flex items-start gap-2.5 text-sm text-[var(--fg)]"
                              >
                                <Check className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                                <span className="leading-snug text-[13.5px]">{service}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Calm Card Footer */}
                    <div className="px-6 py-4 bg-[var(--bg)]/60 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <CompactToggle
                        checked={pkg.isActive}
                        onChange={(next) => handleTogglePackageActive(pkg, next)}
                      />
                      <Button variant="outline" size="sm" onClick={() => openEditPackage(pkg)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================== OFFERS & COUPONS TAB ======================== */}
      {activeTab === 'offers' && (
        <div key="tab-offers" className="totway-tab-enter">
          {offers.length === 0 ? (
            <EmptyState
              icon={<Tag className="w-5 h-5" />}
              title="No offers yet"
              description="Create a discount or coupon code to apply when booking a photoshoot."
              action={
                <Button onClick={openAddOffer}>
                  <Plus className="w-4 h-4" />
                  Add Offer
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {offers.map((offer) => {
                const pkg = offer.applicablePackageId
                  ? packageMap.get(offer.applicablePackageId)
                  : null;
                const discountLabel =
                  offer.discountType === 'fixed'
                    ? `${formatINR(offer.discountValue)} off`
                    : `${offer.discountValue}% off`;
                const isExpired =
                  (offer.expiresAt && todayISO > offer.expiresAt.slice(0, 10)) ||
                  (offer.maxUses != null && offer.maxUses > 0 && offer.currentUses >= offer.maxUses);
                const isScheduled =
                  !isExpired && offer.startsAt && todayISO < offer.startsAt.slice(0, 10);

                return (
                  <Card
                    key={offer.id}
                    className={`overflow-hidden flex flex-col justify-between transition-opacity ${
                      !offer.isActive ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="p-6 space-y-4">
                      {/* Discount + Optional Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-heading text-2xl sm:text-3xl text-[var(--primary)] tabular-nums leading-none">
                          {discountLabel}
                        </div>
                        {isExpired ? (
                          <Badge tone="danger">Expired</Badge>
                        ) : isScheduled ? (
                          <Badge tone="info">Upcoming</Badge>
                        ) : (
                          <Badge tone="neutral">{OFFER_TYPE_LABELS[offer.offerType]}</Badge>
                        )}
                      </div>

                      <h2 className="font-heading text-xl text-[var(--fg)] leading-snug">
                        {offer.title}
                      </h2>

                      {/* Coupon Code with 1-Click Copy */}
                      {offer.code && (
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--secondary)]/80 border border-dashed border-[var(--primary)]/40">
                          <span className="font-mono text-sm font-semibold tracking-wider text-[var(--fg)] truncate">
                            {offer.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(offer.code!)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-xs font-medium text-[var(--fg)] hover:border-[var(--primary)] transition-colors cursor-pointer shrink-0"
                          >
                            {copiedCode === offer.code ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[var(--fg-muted)]" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Clean Details */}
                      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--fg-muted)]">
                        <div className="flex items-center justify-between gap-3">
                          <span>Applies to</span>
                          <span className="font-medium text-[var(--fg)] text-right truncate">
                            {offer.applicablePackageId
                              ? pkg?.name || 'Removed Package'
                              : 'All Packages'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
                            Valid
                          </span>
                          <span className="font-medium text-[var(--fg)] tabular-nums text-right">
                            {offer.startsAt || offer.expiresAt
                              ? `${offer.startsAt ? formatDateDisplay(offer.startsAt) : 'Now'} – ${
                                  offer.expiresAt ? formatDateDisplay(offer.expiresAt) : 'Ongoing'
                                }`
                              : 'Always valid'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Calm Card Footer */}
                    <div className="px-6 py-4 bg-[var(--bg)]/60 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <CompactToggle
                        checked={offer.isActive}
                        onChange={(next) => handleToggleOfferActive(offer, next)}
                      />
                      <Button variant="outline" size="sm" onClick={() => openEditOffer(offer)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================== ADD / EDIT PACKAGE MODAL ======================== */}
      <Modal
        open={pkgModalOpen}
        onClose={() => setPkgModalOpen(false)}
        title={editingPkg ? 'Edit Package' : 'Add Package'}
        subtitle="Update package details, pricing, and included deliverables."
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
            <div>
              {editingPkg &&
                (confirmDeletePkg ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      variant="danger"
                      size="sm"
                      type="button"
                      onClick={() => {
                        deletePackage(editingPkg.id);
                        setPkgModalOpen(false);
                      }}
                    >
                      Yes, Delete
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => setConfirmDeletePkg(false)}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => setConfirmDeletePkg(true)}
                    className="text-[var(--danger)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </Button>
                ))}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="outline" type="button" onClick={() => setPkgModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="totway-package-form">
                <Check className="w-4 h-4" />
                {editingPkg ? 'Save Changes' : 'Add Package'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="totway-package-form" onSubmit={handleSavePackage} className="space-y-5">
          {pkgError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/25 text-xs text-[var(--danger)]">
              {pkgError}
            </div>
          )}

          <Field label="Package Name" required>
            <Input
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="e.g. Newborn Signature Wrapped"
              required
            />
          </Field>

          <Field label="Short Description">
            <Textarea
              rows={2}
              value={pkgDescription}
              onChange={(e) => setPkgDescription(e.target.value)}
              placeholder="Describe the session length, style, and experience..."
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Original Price (₹)" required hint="Shown crossed out">
              <Input
                type="number"
                min={1}
                step="1"
                value={pkgOriginalRupees}
                onChange={(e) => setPkgOriginalRupees(e.target.value)}
                placeholder="12000"
                className="tabular-nums"
                required
              />
            </Field>
            <Field label="Offer Price (₹)" required hint="Price charged to client">
              <Input
                type="number"
                min={1}
                step="1"
                value={pkgOfferRupees}
                onChange={(e) => setPkgOfferRupees(e.target.value)}
                placeholder="9999"
                className="tabular-nums"
                required
              />
            </Field>
            <Field
              label="Optional GST Rate (%)"
              hint={`Default is ${settings.gst.defaultRate}%`}
            >
              <Input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={pkgGstOverride}
                onChange={(e) => setPkgGstOverride(e.target.value)}
                placeholder={`${settings.gst.defaultRate}`}
                className="tabular-nums"
              />
            </Field>
          </div>

          {/* Included Services */}
          <div className="rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)] p-4 space-y-3">
            <div className="text-xs font-medium text-[var(--fg)]">Included Services</div>

            {pkgServices.length > 0 && (
              <ul className="space-y-1.5">
                {pkgServices.map((srv, idx) => (
                  <li
                    key={`${srv}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--border-subtle)] text-xs text-[var(--fg)]"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                      <span className="truncate">{srv}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPkgServices((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${srv}`}
                      className="h-6 w-6 rounded-md flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-center gap-2">
              <Input
                value={newServiceDraft}
                onChange={(e) => setNewServiceDraft(e.target.value)}
                placeholder="Add an item (e.g. 10x10 Linen Photo Album)"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddService();
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={() => handleAddService()}>
                <Plus className="w-4 h-4" />
                Add
              </Button>
            </div>

            {settings.pricing.defaultIncludedServicesPresets.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] text-[var(--fg-subtle)]">Quick suggestions:</div>
                <div className="flex flex-wrap gap-1.5">
                  {settings.pricing.defaultIncludedServicesPresets.map((preset) => {
                    const added = pkgServices.some(
                      (s) => s.toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={added}
                        onClick={() => handleAddService(preset)}
                        className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                          added
                            ? 'bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/30'
                            : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:border-[var(--primary)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {added ? '✓ ' : '+ '}
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <BabyPhotoUploader
            value={pkgImageUrl}
            onChange={setPkgImageUrl}
            label="Package Photo (Optional)"
            helperText="Shown at the top of this package card."
            compact
          />

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <Switch
              checked={pkgActive}
              onChange={setPkgActive}
              label="Active"
              description="Available when creating new bookings."
            />
          </div>
        </form>
      </Modal>

      {/* ======================== ADD / EDIT OFFER MODAL ======================== */}
      <Modal
        open={offerModalOpen}
        onClose={() => setOfferModalOpen(false)}
        title={editingOffer ? 'Edit Offer' : 'Add Offer'}
        subtitle="Create a flat discount, percentage off, seasonal offer, or coupon code."
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
            <div>
              {editingOffer &&
                (confirmDeleteOffer ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      variant="danger"
                      size="sm"
                      type="button"
                      onClick={() => {
                        deleteOffer(editingOffer.id);
                        setOfferModalOpen(false);
                      }}
                    >
                      Yes, Delete
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => setConfirmDeleteOffer(false)}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => setConfirmDeleteOffer(true)}
                    className="text-[var(--danger)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </Button>
                ))}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="outline" type="button" onClick={() => setOfferModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="totway-offer-form">
                <Check className="w-4 h-4" />
                {editingOffer ? 'Save Changes' : 'Add Offer'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="totway-offer-form" onSubmit={handleSaveOffer} className="space-y-4">
          {offerError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/25 text-xs text-[var(--danger)]">
              {offerError}
            </div>
          )}

          <Field label="Offer Title" required>
            <Input
              value={offerTitle}
              onChange={(e) => setOfferTitle(e.target.value)}
              placeholder="e.g. Hospital Welcome ₹1,000 Off"
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Offer Type" required>
              <Select
                value={offerType}
                onChange={(e) => setOfferType(e.target.value as OfferType)}
              >
                <option value="coupon">Coupon Code</option>
                <option value="seasonal">Seasonal Offer</option>
                <option value="package_specific">Package Special</option>
                <option value="general">General Discount</option>
              </Select>
            </Field>

            <Field label="Coupon Code (Optional)" hint="e.g. WELCOME1000">
              <Input
                value={offerCode}
                onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                placeholder="TOTWAY10"
                className="uppercase font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Discount Type" required>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDiscountType('fixed')}
                  className={`h-10 rounded-[10px] border text-xs font-medium transition-colors cursor-pointer ${
                    discountType === 'fixed'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                  }`}
                >
                  Fixed (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percentage')}
                  className={`h-10 rounded-[10px] border text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    discountType === 'percentage'
                      ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                  }`}
                >
                  <Percent className="w-3.5 h-3.5" />
                  Percentage (%)
                </button>
              </div>
            </Field>

            <Field
              label={discountType === 'fixed' ? 'Discount Amount (₹)' : 'Discount (%)'}
              required
            >
              <Input
                type="number"
                min={1}
                max={discountType === 'percentage' ? 100 : undefined}
                step={discountType === 'fixed' ? '1' : '0.5'}
                value={discountValueInput}
                onChange={(e) => setDiscountValueInput(e.target.value)}
                placeholder={discountType === 'fixed' ? '1000' : '10'}
                className="tabular-nums"
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Applicable Package">
              <Select
                value={applicablePackageId}
                onChange={(e) => setApplicablePackageId(e.target.value)}
              >
                <option value="">All Packages</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatINR(p.offerPricePaise)})
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Max Uses (Optional)" hint="Leave blank for unlimited">
              <Input
                type="number"
                min={1}
                step="1"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Unlimited"
                className="tabular-nums"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Start Date (Optional)">
              <Input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field label="End Date (Optional)">
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </Field>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <Switch
              checked={offerActive}
              onChange={setOfferActive}
              label="Active"
              description="Available to apply on new bookings."
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
