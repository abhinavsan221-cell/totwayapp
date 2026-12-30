import type { AdminOtpChallenge, AppSettings } from '../types/index.js';
import { normalizeIndianPhone } from '../whatsapp/renderer.js';

export const OTP_EXPIRY_MINUTES = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 5;

const GMAIL_REGEX = /^[^\s@]+@(gmail\.com|googlemail\.com)$/i;

export function isValidGmailAddress(email: string): boolean {
  return GMAIL_REGEX.test((email || '').trim());
}

export function isValidRecoveryMobile(phone: string): boolean {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) return true;
  if (digits.length === 11 && digits.startsWith('0')) return true;
  if (digits.length === 12 && digits.startsWith('91')) return true;
  return digits.length >= 10 && digits.length <= 15;
}

export function maskMobileNumber(phone: string): string {
  const norm = normalizeIndianPhone(phone || '');
  if (norm.length === 12 && norm.startsWith('91')) {
    return `+91 ${norm.slice(2, 7)} •••${norm.slice(10)}`;
  }
  if (norm.length >= 4) {
    return `${'•'.repeat(Math.max(4, norm.length - 4))}${norm.slice(-4)}`;
  }
  return '••••••••••';
}

export function maskGmailAddress(email: string): string {
  const clean = (email || '').trim();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 2) return clean;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  const visibleStart = local.slice(0, 2);
  const visibleEnd = local.length > 4 ? local.slice(-2) : '';
  return `${visibleStart}•••••${visibleEnd}${domain}`;
}

export function generateSixDigitOtp(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const num = 100000 + (arr[0]! % 900000);
    return String(num);
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export interface CreateOtpChallengeInput {
  security: AppSettings['security'];
  gmailInput: string;
  mobileInput: string;
  purpose: 'account_recovery' | 'verify_mobile';
  nowISO: string;
  idFactory: (prefix: string) => string;
  codeOverride?: string;
}

export function createAdminOtpChallenge(
  input: CreateOtpChallengeInput
): { ok: true; challenge: AdminOtpChallenge } | { ok: false; error: string } {
  const cleanGmail = (input.gmailInput || '').trim().toLowerCase();
  const cleanMobile = (input.mobileInput || '').trim();
  const normInputMobile = normalizeIndianPhone(cleanMobile);

  if (!cleanGmail) {
    return { ok: false, error: 'Please enter the linked Gmail address.' };
  }
  if (!isValidGmailAddress(cleanGmail)) {
    return { ok: false, error: 'Please enter a valid Gmail address ending with @gmail.com.' };
  }
  if (!cleanMobile || !isValidRecoveryMobile(cleanMobile)) {
    return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
  }

  if (input.purpose === 'account_recovery') {
    const savedGmail = (input.security.recoveryGmail || '').trim().toLowerCase();
    const savedMobileNorm = normalizeIndianPhone(input.security.recoveryMobile || '');

    if (!savedGmail || !savedMobileNorm) {
      return {
        ok: false,
        error:
          'Admin recovery Gmail and mobile number have not been configured in Settings yet.',
      };
    }
    if (cleanGmail !== savedGmail || normInputMobile !== savedMobileNorm) {
      return {
        ok: false,
        error:
          'The Gmail address and mobile number do not match the linked Admin recovery details.',
      };
    }
  }

  const nowMs = new Date(input.nowISO).getTime();
  const safeNowMs = Number.isNaN(nowMs) ? Date.now() : nowMs;
  const expiresAt = new Date(safeNowMs + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
  const resendAvailableAt = new Date(
    safeNowMs + OTP_RESEND_COOLDOWN_SECONDS * 1000
  ).toISOString();

  const challenge: AdminOtpChallenge = {
    id: input.idFactory('otp'),
    purpose: input.purpose,
    gmail: cleanGmail,
    mobileNumber: cleanMobile,
    code: input.codeOverride || generateSixDigitOtp(),
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    resendAvailableAt,
    createdAt: new Date(safeNowMs).toISOString(),
  };

  return { ok: true, challenge };
}

export function verifyAdminOtpChallenge(input: {
  challenge: AdminOtpChallenge;
  codeInput: string;
  nowISO: string;
}):
  | { ok: true; challenge: AdminOtpChallenge }
  | { ok: false; challenge: AdminOtpChallenge; error: string; remainingAttempts: number } {
  const { challenge, nowISO } = input;
  const cleanCode = (input.codeInput || '').replace(/\D/g, '');

  if (challenge.consumedAt) {
    return {
      ok: false,
      challenge,
      error: 'This OTP has already been used. Please request a new OTP.',
      remainingAttempts: 0,
    };
  }

  const nowMs = new Date(nowISO).getTime();
  const expMs = new Date(challenge.expiresAt).getTime();
  if (Number.isFinite(nowMs) && Number.isFinite(expMs) && nowMs > expMs) {
    return {
      ok: false,
      challenge,
      error: 'This OTP has expired. Please request a fresh 6-digit OTP.',
      remainingAttempts: Math.max(0, challenge.maxAttempts - challenge.attempts),
    };
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    return {
      ok: false,
      challenge,
      error: 'Too many incorrect attempts. Please request a new OTP.',
      remainingAttempts: 0,
    };
  }

  if (cleanCode.length !== 6) {
    return {
      ok: false,
      challenge,
      error: 'Please enter the 6-digit OTP sent to your mobile number.',
      remainingAttempts: Math.max(0, challenge.maxAttempts - challenge.attempts),
    };
  }

  if (cleanCode !== challenge.code) {
    const nextAttempts = challenge.attempts + 1;
    const remaining = Math.max(0, challenge.maxAttempts - nextAttempts);
    const updated: AdminOtpChallenge = { ...challenge, attempts: nextAttempts };
    return {
      ok: false,
      challenge: updated,
      error:
        remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new OTP.',
      remainingAttempts: remaining,
    };
  }

  return {
    ok: true,
    challenge: {
      ...challenge,
      verifiedAt: nowISO,
    },
  };
}
