export const ALLOWED_WHATSAPP_VARIABLES = [
  'customerName',
  'babyName',
  'bookingCode',
  'packageName',
  'hospitalName',
  'shootDate',
  'shootTime',
  'originalPrice',
  'discountAmount',
  'gstAmount',
  'finalAmount',
  'advancePaid',
  'amountPaid',
  'balanceDue',
  'invoiceNumber',
  'businessName',
  'businessPhone',
  'upiId',
] as const;

export type AllowedWhatsAppVariable = (typeof ALLOWED_WHATSAPP_VARIABLES)[number];

/**
 * Strictly client-safe variable payload.
 * Notice: driveFolderUrl is intentionally excluded so internal Google Drive links
 * can NEVER be interpolated into WhatsApp messages sent to clients.
 */
export type ClientSafeWhatsAppVariables = Partial<
  Record<AllowedWhatsAppVariable, string>
>;

const BLOCKED_DRIVE_PATTERNS = [
  /drive\.google\.com/i,
  /drive\.usercontent\.google\.com/i,
  /docs\.google\.com\/folder/i,
  /\{\{[^}]*drive[^}]*\}\}/i,
];

export function renderWhatsAppTemplate(
  template: string,
  variables: ClientSafeWhatsAppVariables
): string {
  // Strip any disallowed drive-related placeholders before interpolation
  const sanitizedTemplate = template.replace(/\{\{\s*[a-zA-Z0-9_]*drive[a-zA-Z0-9_]*\s*\}\}/gi, '');

  return sanitizedTemplate.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    if (
      (ALLOWED_WHATSAPP_VARIABLES as readonly string[]).includes(key) &&
      variables[key as AllowedWhatsAppVariable] !== undefined
    ) {
      return variables[key as AllowedWhatsAppVariable] ?? '';
    }
    return match;
  });
}

export function assertNoDriveLinkLeak(
  message: string,
  internalDriveUrls: Array<string | undefined | null> = []
): { safe: boolean; reason?: string } {
  for (const pattern of BLOCKED_DRIVE_PATTERNS) {
    if (pattern.test(message)) {
      return {
        safe: false,
        reason:
          'Google Drive links are strictly internal admin-only and cannot be sent to clients.',
      };
    }
  }
  const normalizedMsg = message.toLowerCase();
  for (const url of internalDriveUrls) {
    const clean = url?.trim().toLowerCase();
    if (clean && clean.length > 8 && normalizedMsg.includes(clean)) {
      return {
        safe: false,
        reason:
          'Internal customer Google Drive folder link detected in client message and blocked.',
      };
    }
  }
  return { safe: true };
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function formatPhoneDisplay(raw: string): string {
  const norm = normalizeIndianPhone(raw);
  if (norm.length === 12 && norm.startsWith('91')) {
    return `+91 ${norm.slice(2, 7)} ${norm.slice(7)}`;
  }
  return raw;
}

export function buildWaMeUrl(phone: string, message: string): string {
  const normalized = normalizeIndianPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
