import { describe, expect, it } from 'vitest';
import {
  assertNoDriveLinkLeak,
  buildUpiPaymentUri,
  calculateBookingPricing,
  createDemoTotwayState,
  formatINR,
  normalizeIndianPhone,
  renderWhatsAppTemplate,
  rupeesToPaise,
  validateOfferForBooking,
} from '../src/index.js';

describe('Pricing & Indian GST Calculator', () => {
  it('calculates exclusive 18% CGST+SGST accurately in paise', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(12000),
      packageOfferPricePaise: rupeesToPaise(9999),
      gstEnabled: true,
      gstRate: 18,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
      amountPaidPaise: rupeesToPaise(2000),
    });

    expect(result.taxableAmountPaise).toBe(999900);
    expect(result.totalGstPaise).toBe(179982);
    expect(result.cgstPaise + result.sgstPaise).toBe(result.totalGstPaise);
    expect(result.cgstPaise).toBe(89991);
    expect(result.sgstPaise).toBe(89991);
    expect(result.igstPaise).toBe(0);
    expect(result.finalAmountPaise).toBe(1179882);
    expect(result.balanceDuePaise).toBe(979882);
    expect(result.paymentStatus).toBe('partial');
  });

  it('handles odd-paise CGST+SGST split without losing a single paisa', () => {
    const result = calculateBookingPricing({
      originalPricePaise: 100001,
      packageOfferPricePaise: 100001,
      gstEnabled: true,
      gstRate: 5,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
    });
    expect(result.cgstPaise + result.sgstPaise).toBe(result.totalGstPaise);
  });

  it('back-calculates GST-inclusive pricing cleanly', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(11800),
      packageOfferPricePaise: rupeesToPaise(11800),
      gstEnabled: true,
      gstRate: 18,
      gstMode: 'inclusive',
      gstType: 'igst',
    });
    expect(result.finalAmountPaise).toBe(rupeesToPaise(11800));
    expect(result.taxableAmountPaise).toBe(rupeesToPaise(10000));
    expect(result.igstPaise).toBe(rupeesToPaise(1800));
    expect(result.cgstPaise).toBe(0);
  });

  it('supports disabling GST completely (0% non-GST bill)', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(12000),
      packageOfferPricePaise: rupeesToPaise(9999),
      gstEnabled: false,
      gstRate: 18,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
      amountPaidPaise: rupeesToPaise(9999),
    });
    expect(result.gstEnabled).toBe(false);
    expect(result.totalGstPaise).toBe(0);
    expect(result.finalAmountPaise).toBe(rupeesToPaise(9999));
    expect(result.balanceDuePaise).toBe(0);
    expect(result.paymentStatus).toBe('paid');
  });

  it('supports custom negotiated price override and percentage coupon without altering original price', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(18000),
      packageOfferPricePaise: rupeesToPaise(14999),
      customPriceOverridePaise: rupeesToPaise(13000),
      offer: {
        id: 'off-1',
        title: '10% Off',
        offerType: 'coupon',
        discountType: 'percentage',
        discountValue: 10,
        currentUses: 0,
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
      gstEnabled: false,
      gstRate: 0,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
    });
    expect(result.effectiveBasePricePaise).toBe(rupeesToPaise(13000));
    expect(result.offerDiscountPaise).toBe(rupeesToPaise(1300));
    expect(result.finalAmountPaise).toBe(rupeesToPaise(11700));
    expect(result.totalDiscountPaise).toBe(rupeesToPaise(6300));
  });

  it('validates offer expiry, package restriction, and usage limit', () => {
    const expiredOffer = {
      id: 'off-exp',
      title: 'Expired',
      offerType: 'seasonal' as const,
      discountType: 'fixed' as const,
      discountValue: 50000,
      applicablePackageId: 'pkg-a',
      startsAt: '2026-01-01',
      expiresAt: '2026-06-01',
      maxUses: 5,
      currentUses: 2,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(validateOfferForBooking(expiredOffer, 'pkg-b', '2026-03-01').valid).toBe(false);
    expect(validateOfferForBooking(expiredOffer, 'pkg-a', '2026-07-01').valid).toBe(false);
    expect(validateOfferForBooking(expiredOffer, 'pkg-a', '2026-03-01').valid).toBe(true);
  });

  it('formats INR and builds UPI payment URI cleanly', () => {
    expect(formatINR(rupeesToPaise(112000))).toContain('1,12,000');
    const upi = buildUpiPaymentUri({
      upiId: 'totwaystudios@okhdfcbank',
      payeeName: 'Totway Studios',
      amountPaise: rupeesToPaise(7999),
      invoiceNumber: 'TOT-2026-1001',
    });
    expect(upi).toContain('upi://pay?');
    expect(upi).toContain('pa=totwaystudios%40okhdfcbank');
    expect(upi).toContain('am=7999.00');
  });
});

describe('WhatsApp Privacy & Google Drive Link Guard', () => {
  it('strips any disallowed drive placeholder and blocks Google Drive URLs', () => {
    const rendered = renderWhatsAppTemplate(
      'Hi {{customerName}}, booking {{bookingCode}} is ready! {{driveFolderUrl}}',
      { customerName: 'Rahul', bookingCode: 'BK101' }
    );
    expect(rendered).toBe('Hi Rahul, booking BK101 is ready! ');

    const leakCheck = assertNoDriveLinkLeak(
      'Download here: https://drive.google.com/drive/folders/1Totway_Rahul',
      ['https://drive.google.com/drive/folders/1Totway_Rahul']
    );
    expect(leakCheck.safe).toBe(false);

    const safeCheck = assertNoDriveLinkLeak(
      'Hi Rahul, your album is ready for collection!',
      ['https://drive.google.com/drive/folders/1Totway_Rahul']
    );
    expect(safeCheck.safe).toBe(true);
  });

  it('normalizes Indian WhatsApp numbers properly', () => {
    expect(normalizeIndianPhone('98451 22310')).toBe('919845122310');
    expect(normalizeIndianPhone('+91 98451-22310')).toBe('919845122310');
    expect(normalizeIndianPhone('09845122310')).toBe('919845122310');
  });

  it('clamps advance payment exceeding final amount cleanly at 0 balance and paid status', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(10000),
      packageOfferPricePaise: rupeesToPaise(8000),
      gstEnabled: false,
      gstRate: 0,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
      amountPaidPaise: rupeesToPaise(12000),
    });
    expect(result.finalAmountPaise).toBe(rupeesToPaise(8000));
    expect(result.amountPaidPaise).toBe(rupeesToPaise(12000));
    expect(result.balanceDuePaise).toBe(0);
    expect(result.paymentStatus).toBe('paid');
  });

  it('safely guards against negative and NaN numeric inputs', () => {
    const result = calculateBookingPricing({
      originalPricePaise: rupeesToPaise(10000),
      packageOfferPricePaise: rupeesToPaise(9000),
      customPriceOverridePaise: -50000,
      gstEnabled: true,
      gstRate: Number.NaN,
      gstMode: 'exclusive',
      gstType: 'cgst_sgst',
      amountPaidPaise: -15000,
    });
    expect(result.effectiveBasePricePaise).toBe(rupeesToPaise(9000));
    expect(result.gstEnabled).toBe(false);
    expect(result.totalGstPaise).toBe(0);
    expect(result.amountPaidPaise).toBe(0);
    expect(result.balanceDuePaise).toBe(rupeesToPaise(9000));
    expect(result.paymentStatus).toBe('unpaid');
  });

  it('never includes driveFolderUrl inside any seeded invoice snapshot', () => {
    const demo = createDemoTotwayState();
    for (const inv of demo.invoices) {
      const serialized = JSON.stringify(inv.snapshot);
      expect(serialized).not.toContain('drive.google.com');
      expect(serialized).not.toContain('driveFolderUrl');
      expect(inv.snapshot.showUpiQr).toBe(false);
      expect(inv.snapshot.bankDetails).toBe('');
      expect(inv.snapshot.businessName).toBe('Totway Studios');
    }
  });

  it('blocks drive.usercontent.google.com and custom drive template variables', () => {
    const rendered = renderWhatsAppTemplate(
      'Hi {{customerName}} {{customerDriveFolderUrl}} {{driveFolderUrl}}',
      { customerName: 'Sneha' }
    );
    expect(rendered).toBe('Hi Sneha  ');
    expect(
      assertNoDriveLinkLeak('Link: https://drive.usercontent.google.com/u/0/uc?id=123').safe
    ).toBe(false);
    expect(assertNoDriveLinkLeak('Check {{customerDriveUrl}}').safe).toBe(false);
  });
});
