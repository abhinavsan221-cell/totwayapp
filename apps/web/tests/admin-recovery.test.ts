import { describe, expect, it } from 'vitest';
import {
  createAdminOtpChallenge,
  createDemoTotwayState,
  isValidGmailAddress,
  isValidRecoveryMobile,
  maskGmailAddress,
  maskMobileNumber,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  verifyAdminOtpChallenge,
} from '@totway/shared';
import {
  applyChangeAdminPassword,
  applyMarkRecoveryMobileVerified,
  applyResetAdminPasswordViaRecovery,
  applyUpdateAdminRecoveryRelay,
  authenticateUser,
  makeStudioId,
  migrateCachedStudioState,
} from '../src/store/studioLogic';
import loginPageSource from '../src/features/auth/LoginPage.tsx?raw';
import settingsPageSource from '../src/features/settings/SettingsPage.tsx?raw';

describe('Admin Gmail + Mobile OTP Account Recovery Relay', () => {
  it('validates Gmail addresses, Indian mobile numbers, and masks them safely', () => {
    expect(isValidGmailAddress('owner@gmail.com')).toBe(true);
    expect(isValidGmailAddress('OWNER@googlemail.com')).toBe(true);
    expect(isValidGmailAddress('admin@totwaystudios.com')).toBe(false);
    expect(isValidGmailAddress('not-an-email')).toBe(false);

    expect(isValidRecoveryMobile('+91 98450 12345')).toBe(true);
    expect(isValidRecoveryMobile('9845012345')).toBe(true);
    expect(isValidRecoveryMobile('09845012345')).toBe(true);
    expect(isValidRecoveryMobile('12345')).toBe(false);

    expect(maskMobileNumber('+91 98450 12345')).toBe('+91 98450 •••45');
    expect(maskGmailAddress('totwaystudios@gmail.com')).toBe('to•••••os@gmail.com');
  });

  it('enforces persisted Admin password and accepts either Admin email or linked Recovery Gmail', () => {
    const demo = createDemoTotwayState();

    expect(authenticateUser(demo, 'admin@totwaystudios.com', 'totway2026', 'admin').ok).toBe(true);
    expect(authenticateUser(demo, 'totwaystudios@gmail.com', 'totway2026', 'admin').ok).toBe(true);
    expect(authenticateUser(demo, 'admin@totwaystudios.com', 'wrongpass', 'admin').ok).toBe(false);
    expect(authenticateUser(demo, 'random@gmail.com', 'totway2026', 'admin').ok).toBe(false);
  });

  it('requires BOTH linked Gmail and registered Mobile Number to issue a recovery OTP', () => {
    const demo = createDemoTotwayState();
    const nowISO = '2026-12-30T10:00:00.000Z';

    // Non-Gmail rejected
    const badGmail = createAdminOtpChallenge({
      security: demo.settings.security,
      gmailInput: 'admin@totwaystudios.com',
      mobileInput: '+91 98450 12345',
      purpose: 'account_recovery',
      nowISO,
      idFactory: makeStudioId,
    });
    expect(badGmail.ok).toBe(false);

    // Wrong Gmail with right mobile rejected
    const wrongGmail = createAdminOtpChallenge({
      security: demo.settings.security,
      gmailInput: 'someoneelse@gmail.com',
      mobileInput: '+91 98450 12345',
      purpose: 'account_recovery',
      nowISO,
      idFactory: makeStudioId,
    });
    expect(wrongGmail.ok).toBe(false);

    // Right Gmail with wrong mobile rejected
    const wrongMobile = createAdminOtpChallenge({
      security: demo.settings.security,
      gmailInput: 'totwaystudios@gmail.com',
      mobileInput: '+91 99999 00000',
      purpose: 'account_recovery',
      nowISO,
      idFactory: makeStudioId,
    });
    expect(wrongMobile.ok).toBe(false);

    // Matching Gmail (case-insensitive) + matching Mobile (normalized 10-digit) succeeds
    const okRes = createAdminOtpChallenge({
      security: demo.settings.security,
      gmailInput: 'TOTWAYSTUDIOS@GMAIL.COM',
      mobileInput: '9845012345',
      purpose: 'account_recovery',
      nowISO,
      idFactory: makeStudioId,
      codeOverride: '482910',
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.challenge.code).toBe('482910');
      expect(okRes.challenge.maxAttempts).toBe(OTP_MAX_ATTEMPTS);
      expect(okRes.challenge.purpose).toBe('account_recovery');
    }
  });

  it('verifies OTP code, tracks max attempts, rejects expired/consumed OTP, and resets Admin password', () => {
    const demo = createDemoTotwayState();
    const startISO = '2026-12-30T10:00:00.000Z';

    const created = createAdminOtpChallenge({
      security: demo.settings.security,
      gmailInput: 'totwaystudios@gmail.com',
      mobileInput: '+91 98450 12345',
      purpose: 'account_recovery',
      nowISO: startISO,
      idFactory: makeStudioId,
      codeOverride: '739204',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // 1. Wrong code increments attempt count
    const wrong = verifyAdminOtpChallenge({
      challenge: created.challenge,
      codeInput: '111111',
      nowISO: '2026-12-30T10:01:00.000Z',
    });
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) {
      expect(wrong.remainingAttempts).toBe(OTP_MAX_ATTEMPTS - 1);
      expect(wrong.challenge.attempts).toBe(1);
    }

    // 2. Expired OTP (> 5 min) rejected even with right code
    const expiredMs =
      new Date(startISO).getTime() + (OTP_EXPIRY_MINUTES * 60 + 10) * 1000;
    const expired = verifyAdminOtpChallenge({
      challenge: created.challenge,
      codeInput: '739204',
      nowISO: new Date(expiredMs).toISOString(),
    });
    expect(expired.ok).toBe(false);

    // 3. Valid OTP within window succeeds
    const verified = verifyAdminOtpChallenge({
      challenge: wrong.challenge,
      codeInput: '739204',
      nowISO: '2026-12-30T10:02:00.000Z',
    });
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.challenge.verifiedAt).toBe('2026-12-30T10:02:00.000Z');
    }

    // 4. Exhausted attempts lock out the challenge
    let lockedChallenge = created.challenge;
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
      const attempt = verifyAdminOtpChallenge({
        challenge: lockedChallenge,
        codeInput: '000000',
        nowISO: '2026-12-30T10:01:00.000Z',
      });
      lockedChallenge = attempt.challenge;
    }
    const afterLock = verifyAdminOtpChallenge({
      challenge: lockedChallenge,
      codeInput: '739204',
      nowISO: '2026-12-30T10:02:00.000Z',
    });
    expect(afterLock.ok).toBe(false);

    // 5. Completing password reset rejects old password and accepts new password
    const resetRes = applyResetAdminPasswordViaRecovery(demo, 'TotwayNew#2027');
    expect(resetRes.ok).toBe(true);
    expect(
      authenticateUser(resetRes.state, 'admin@totwaystudios.com', 'totway2026', 'admin').ok
    ).toBe(false);
    expect(
      authenticateUser(resetRes.state, 'admin@totwaystudios.com', 'TotwayNew#2027', 'admin').ok
    ).toBe(true);
    expect(
      authenticateUser(resetRes.state, 'totwaystudios@gmail.com', 'TotwayNew#2027', 'admin').ok
    ).toBe(true);
  });

  it('persists Change Password, resets mobile verified badge when mobile changes, and migrates legacy cache', () => {
    const demo = createDemoTotwayState();

    // Change password rejects wrong current password
    const badChange = applyChangeAdminPassword(demo, 'wrongcurr', 'NewPass1234');
    expect(badChange.ok).toBe(false);

    // Change password succeeds with right current password
    const goodChange = applyChangeAdminPassword(demo, 'totway2026', 'StudioPass99');
    expect(goodChange.ok).toBe(true);
    expect(
      authenticateUser(goodChange.state, 'admin@totwaystudios.com', 'StudioPass99', 'admin').ok
    ).toBe(true);

    // Updating mobile number clears recoveryMobileVerified until re-verified
    const updatedRelay = applyUpdateAdminRecoveryRelay(goodChange.state, {
      recoveryGmail: 'abhinav.studio@gmail.com',
      recoveryMobile: '+91 90001 55555',
      otpRelayProvider: 'msg91_sms',
      otpRelayEndpointUrl: 'https://api.totwaystudios.com/auth/send-otp',
      otpRelaySenderId: 'TOTWAY',
    });
    expect(updatedRelay.ok).toBe(true);
    expect(updatedRelay.mobileChanged).toBe(true);
    expect(updatedRelay.state.settings.security.recoveryMobileVerified).toBe(false);
    expect(updatedRelay.state.settings.security.otpRelayProvider).toBe('msg91_sms');

    // Marking verified sets recoveryMobileVerified = true
    const verifiedRelay = applyMarkRecoveryMobileVerified(
      updatedRelay.state,
      'abhinav.studio@gmail.com',
      '+91 90001 55555',
      '2026-12-30T11:00:00.000Z'
    );
    expect(verifiedRelay.ok).toBe(true);
    expect(verifiedRelay.state.settings.security.recoveryMobileVerified).toBe(true);

    // Legacy localStorage cache missing new security fields gets safe defaults
    const legacyState = structuredClone(demo);
    const secRecord = legacyState.settings.security as unknown as Record<string, unknown>;
    delete secRecord.adminPassword;
    delete secRecord.recoveryGmail;
    delete secRecord.recoveryMobile;
    delete secRecord.recoveryMobileVerified;
    delete secRecord.otpRelayProvider;

    const migrated = migrateCachedStudioState(legacyState);
    expect(migrated.settings.security.adminPassword).toBe('totway2026');
    expect(migrated.settings.security.recoveryGmail).toBe('totwaystudios@gmail.com');
    expect(migrated.settings.security.recoveryMobile).toBe('+91 98450 12345');
    expect(migrated.settings.security.recoveryMobileVerified).toBe(true);
    expect(migrated.settings.security.otpRelayProvider).toBe('demo_preview');
  });

  it('wires Forgot Password Mobile OTP modal on LoginPage and Recovery Relay in SettingsPage', () => {
    expect(loginPageSource).toContain('Forgot password? Recover via Mobile OTP');
    expect(loginPageSource).toContain('Recover Admin Account');
    expect(loginPageSource).toContain('requestAdminRecoveryOtp');
    expect(loginPageSource).toContain('verifyAdminRecoveryOtp');
    expect(loginPageSource).toContain('completeAdminRecoveryReset');

    expect(settingsPageSource).toContain('Gmail & Mobile OTP Recovery Relay');
    expect(settingsPageSource).toContain('Verify Mobile with OTP');
    expect(settingsPageSource).toContain('changeAdminPassword');
    expect(settingsPageSource).toContain('Live SMS / OTP Relay Config (Phase 3)');
  });
});
