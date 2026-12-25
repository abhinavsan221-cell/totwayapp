import React, { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { compressImageFile } from '../../utils/imageCompress';
import { getInitials } from '../../utils/formatters';

export interface QuickBabyPhotoButtonProps {
  photoUrl?: string;
  label: string;
  canEdit: boolean;
  onUploaded: (dataUrl: string) => void;
  size?: 'md' | 'lg';
}

const MAX_TARGET_KB = 400;

export const QuickBabyPhotoButton: React.FC<QuickBabyPhotoButtonProps> = ({
  photoUrl,
  label,
  canEdit,
  onUploaded,
  size = 'md',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const dims = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      e.target.value = '';
      return;
    }
    setBusy(true);
    try {
      let result = await compressImageFile(file, { maxDimension: 900, quality: 0.82 });
      if (result.sizeKb > MAX_TARGET_KB) {
        const smaller = await compressImageFile(file, { maxDimension: 680, quality: 0.72 });
        if (smaller.sizeKb < result.sizeKb) result = smaller;
      }
      onUploaded(result.dataUrl);
    } catch {
      // silently ignore invalid image decode
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  if (!canEdit) {
    return photoUrl ? (
      <img
        src={photoUrl}
        alt={label}
        className={`${dims} rounded-full object-cover border border-[var(--border)] shrink-0`}
      />
    ) : (
      <div
        className={`${dims} rounded-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center shrink-0`}
      >
        {getInitials(label)}
      </div>
    );
  }

  return (
    <div
      className="relative shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
        aria-label={`Upload baby photo for ${label}`}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        title={photoUrl ? 'Update baby photo' : 'Add baby photo'}
        aria-label={photoUrl ? `Update baby photo for ${label}` : `Add baby photo for ${label}`}
        className={`relative ${dims} rounded-full overflow-hidden border border-[var(--border)] hover:border-[var(--primary)] transition-all cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/35`}
      >
        {busy ? (
          <div className="w-full h-full bg-[var(--secondary)] flex items-center justify-center">
            <Loader2 className="w-4 h-4 text-[var(--primary)] animate-spin" />
          </div>
        ) : photoUrl ? (
          <img src={photoUrl} alt={label} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[var(--secondary)] text-[var(--primary)] font-semibold text-xs flex items-center justify-center">
            {getInitials(label)}
          </div>
        )}
      </button>

      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] border-2 border-[var(--card)] flex items-center justify-center shadow-xs"
      >
        <Camera className="w-2.5 h-2.5" />
      </span>
    </div>
  );
};
