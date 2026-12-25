import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, MessageCircle, Phone, User, X } from 'lucide-react';
import type { Customer } from '@totway/shared';
import { getInitials } from '../../utils/formatters';

interface ProfilePhotoLightboxProps {
  customer: Customer | null;
  hospitalName?: string;
  onClose: () => void;
  onOpenProfile?: (customerId: string) => void;
  onOpenWhatsApp?: (customerId: string) => void;
  onNewBooking?: (customer: Customer) => void;
}

/**
 * WhatsApp-style circular avatar lightbox popup: clicking a customer's profile
 * picture pops up their full baby photo with quick Call, WhatsApp, Booking & Profile actions.
 */
export const ProfilePhotoLightbox: React.FC<ProfilePhotoLightboxProps> = ({
  customer,
  hospitalName,
  onClose,
  onOpenProfile,
  onOpenWhatsApp,
  onNewBooking,
}) => {
  useEffect(() => {
    if (!customer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [customer, onClose]);

  if (!customer) return null;

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${customer.name} profile photo`}
      className="fixed inset-0 z-[95] flex items-center justify-center p-5 no-print"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-[#14100D]/75 backdrop-blur-sm totway-backdrop-enter" />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[340px] rounded-3xl overflow-hidden bg-[var(--card)] border border-[var(--border)] shadow-2xl totway-modal-enter"
      >
        {/* Top Overlay Title Bar */}
        <div className="relative aspect-square w-full bg-[var(--secondary)] flex items-center justify-center overflow-hidden">
          {customer.babyPhotoUrl ? (
            <img
              src={customer.babyPhotoUrl}
              alt={customer.babyName || customer.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-center px-6">
              <div className="h-24 w-24 rounded-full bg-[var(--primary)]/15 border border-[var(--primary)]/25 text-[var(--primary)] font-heading text-3xl flex items-center justify-center">
                {getInitials(customer.name)}
              </div>
              <span className="text-xs text-[var(--fg-muted)]">No baby photo added yet</span>
            </div>
          )}

          {/* Soft gradient header strip just like WhatsApp */}
          <div className="absolute inset-x-0 top-0 px-4 py-3 bg-gradient-to-b from-black/70 via-black/35 to-transparent flex items-start justify-between gap-2 text-white">
            <div className="min-w-0">
              <div className="font-medium text-sm leading-tight truncate drop-shadow-xs">
                {customer.name}
              </div>
              {(customer.babyName || hospitalName) && (
                <div className="text-[11px] text-white/80 truncate mt-0.5">
                  {[customer.babyName, hospitalName].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo"
              className="h-8 w-8 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* WhatsApp-style Bottom Quick Action Bar */}
        <div className="grid grid-cols-4 divide-x divide-[var(--border-subtle)] bg-[var(--card)] border-t border-[var(--border)]">
          {onOpenWhatsApp && (
            <button
              type="button"
              onClick={() => {
                const id = customer.id;
                onClose();
                onOpenWhatsApp(id);
              }}
              className="py-3 flex flex-col items-center justify-center gap-1 text-[var(--whatsapp)] hover:bg-[var(--secondary)]/70 transition-colors cursor-pointer"
              title="Send WhatsApp"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="text-[10px] font-medium">WhatsApp</span>
            </button>
          )}

          <a
            href={`tel:${customer.whatsappNumber.replace(/\s+/g, '')}`}
            className="py-3 flex flex-col items-center justify-center gap-1 text-[var(--primary)] hover:bg-[var(--secondary)]/70 transition-colors"
            title="Call customer"
          >
            <Phone className="w-5 h-5" />
            <span className="text-[10px] font-medium">Call</span>
          </a>

          {onNewBooking && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNewBooking(customer);
              }}
              className="py-3 flex flex-col items-center justify-center gap-1 text-[var(--primary)] hover:bg-[var(--secondary)]/70 transition-colors cursor-pointer"
              title="New Booking"
            >
              <CalendarPlus className="w-5 h-5" />
              <span className="text-[10px] font-medium">Book</span>
            </button>
          )}

          {onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                const id = customer.id;
                onClose();
                onOpenProfile(id);
              }}
              className="py-3 flex flex-col items-center justify-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)]/70 transition-colors cursor-pointer"
              title="Open full profile"
            >
              <User className="w-5 h-5" />
              <span className="text-[10px] font-medium">Profile</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};
