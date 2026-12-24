import type {
  GstMode,
  GstType,
  Offer,
  PaymentStatus,
} from '../types/index.js';

export interface PricingInput {
  originalPricePaise: number;
  packageOfferPricePaise: number;
  /** Optional individual negotiated price (replaces package offer price before offer/coupon or as final net pre-tax/inclusive base). */
  customPriceOverridePaise?: number | null;
  offer?: Offer | null;
  gstEnabled: boolean;
  gstRate: number;
  gstMode: GstMode;
  gstType: GstType;
  amountPaidPaise?: number;
}

export interface PricingBreakdown {
  originalPricePaise: number;
  packageOfferPricePaise: number;
  effectiveBasePricePaise: number;
  packageSavingsPaise: number;
  offerDiscountPaise: number;
  totalDiscountPaise: number;
  taxableAmountPaise: number;
  gstEnabled: boolean;
  gstRate: number;
  gstMode: GstMode;
  gstType: GstType;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalGstPaise: number;
  finalAmountPaise: number;
  amountPaidPaise: number;
  balanceDuePaise: number;
  paymentStatus: PaymentStatus;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

export function formatINR(paise: number, options?: { showDecimals?: boolean }): string {
  const rupees = paiseToRupees(paise);
  const hasFractional = Math.abs(Math.round(paise) % 100) > 0;
  const showDecimals = options?.showDecimals ?? hasFractional;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

export function validateOfferForBooking(
  offer: Offer,
  packageId: string,
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): { valid: boolean; reason?: string } {
  if (!offer.isActive) {
    return { valid: false, reason: 'This offer is currently inactive.' };
  }
  if (offer.applicablePackageId && offer.applicablePackageId !== packageId) {
    return { valid: false, reason: 'This offer does not apply to the selected package.' };
  }
  if (offer.startsAt && referenceDateISO < offer.startsAt.slice(0, 10)) {
    return { valid: false, reason: `Offer starts on ${offer.startsAt.slice(0, 10)}.` };
  }
  if (offer.expiresAt && referenceDateISO > offer.expiresAt.slice(0, 10)) {
    return { valid: false, reason: `Offer expired on ${offer.expiresAt.slice(0, 10)}.` };
  }
  if (offer.maxUses != null && offer.maxUses > 0 && offer.currentUses >= offer.maxUses) {
    return { valid: false, reason: 'Offer usage limit has been reached.' };
  }
  return { valid: true };
}

export function derivePaymentStatus(
  finalAmountPaise: number,
  amountPaidPaise: number
): PaymentStatus {
  const paid = Number.isFinite(amountPaidPaise) ? Math.max(0, Math.round(amountPaidPaise)) : 0;
  const total = Number.isFinite(finalAmountPaise) ? Math.max(0, Math.round(finalAmountPaise)) : 0;
  if (total === 0) return 'paid';
  if (paid <= 0) return 'unpaid';
  if (paid >= total) return 'paid';
  return 'partial';
}

export function calculateBookingPricing(input: PricingInput): PricingBreakdown {
  const safeOriginal = Number.isFinite(input.originalPricePaise) ? input.originalPricePaise : 0;
  const originalPricePaise = Math.max(0, Math.round(safeOriginal));
  const safePackageOffer = Number.isFinite(input.packageOfferPricePaise)
    ? input.packageOfferPricePaise
    : 0;
  const packageOfferPricePaise = Math.max(
    0,
    Math.round(safePackageOffer > 0 ? safePackageOffer : originalPricePaise)
  );

  const hasCustomOverride =
    input.customPriceOverridePaise != null &&
    Number.isFinite(input.customPriceOverridePaise) &&
    input.customPriceOverridePaise >= 0;

  // Base selling price before additional coupon/offer discount
  const effectiveBasePricePaise = hasCustomOverride
    ? Math.max(0, Math.round(input.customPriceOverridePaise!))
    : packageOfferPricePaise;

  let offerDiscountPaise = 0;
  if (input.offer && Number.isFinite(input.offer.discountValue)) {
    if (input.offer.discountType === 'fixed') {
      offerDiscountPaise = Math.min(
        effectiveBasePricePaise,
        Math.max(0, Math.round(input.offer.discountValue))
      );
    } else if (input.offer.discountType === 'percentage') {
      const clampedPct = Math.min(100, Math.max(0, input.offer.discountValue));
      offerDiscountPaise = Math.round((effectiveBasePricePaise * clampedPct) / 100);
    }
  }

  const netSellingPricePaise = Math.max(0, effectiveBasePricePaise - offerDiscountPaise);
  const packageSavingsPaise = Math.max(0, originalPricePaise - effectiveBasePricePaise);
  const totalDiscountPaise = Math.max(0, originalPricePaise - netSellingPricePaise);

  const safeGstRate = Number.isFinite(input.gstRate) ? input.gstRate : 0;
  const gstEnabled = Boolean(input.gstEnabled && safeGstRate > 0);
  const gstRate = gstEnabled ? Math.max(0, safeGstRate) : 0;

  let taxableAmountPaise = netSellingPricePaise;
  let totalGstPaise = 0;
  let finalAmountPaise = netSellingPricePaise;

  if (gstEnabled) {
    if (input.gstMode === 'exclusive') {
      taxableAmountPaise = netSellingPricePaise;
      totalGstPaise = Math.round((taxableAmountPaise * gstRate) / 100);
      finalAmountPaise = taxableAmountPaise + totalGstPaise;
    } else {
      // Inclusive: finalAmount is netSellingPricePaise; back-calculate taxable + GST
      finalAmountPaise = netSellingPricePaise;
      taxableAmountPaise = Math.round((finalAmountPaise * 100) / (100 + gstRate));
      totalGstPaise = finalAmountPaise - taxableAmountPaise;
    }
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (gstEnabled && totalGstPaise > 0) {
    if (input.gstType === 'cgst_sgst') {
      cgstPaise = Math.floor(totalGstPaise / 2);
      sgstPaise = totalGstPaise - cgstPaise; // guarantees cgst + sgst === totalGst
    } else {
      igstPaise = totalGstPaise;
    }
  }

  const safeAmountPaid = Number.isFinite(input.amountPaidPaise ?? 0)
    ? (input.amountPaidPaise ?? 0)
    : 0;
  const amountPaidPaise = Math.max(0, Math.round(safeAmountPaid));
  const balanceDuePaise = Math.max(0, finalAmountPaise - amountPaidPaise);
  const paymentStatus = derivePaymentStatus(finalAmountPaise, amountPaidPaise);

  return {
    originalPricePaise,
    packageOfferPricePaise,
    effectiveBasePricePaise,
    packageSavingsPaise,
    offerDiscountPaise,
    totalDiscountPaise,
    taxableAmountPaise,
    gstEnabled,
    gstRate,
    gstMode: input.gstMode,
    gstType: input.gstType,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalGstPaise,
    finalAmountPaise,
    amountPaidPaise,
    balanceDuePaise,
    paymentStatus,
  };
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  invoiceNumber: string;
  note?: string;
}): string {
  const cleanUpi = params.upiId.trim();
  if (!cleanUpi) return '';
  const amount = paiseToRupees(Math.max(0, params.amountPaise)).toFixed(2);
  const qp = new URLSearchParams({
    pa: cleanUpi,
    pn: params.payeeName.trim() || 'Totway Studios',
    cu: 'INR',
    tn: params.note || `Invoice ${params.invoiceNumber}`,
  });
  if (params.amountPaise > 0) {
    qp.set('am', amount);
  }
  return `upi://pay?${qp.toString()}`;
}
