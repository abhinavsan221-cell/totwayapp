import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { compressImageFile } from '../../utils/imageCompress';

export interface BabyPhotoUploaderProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

const MAX_TARGET_KB = 400;
const INVALID_FILE_ERROR = 'Please choose a photo (JPG, PNG, or WebP).';

export const BabyPhotoUploader: React.FC<BabyPhotoUploaderProps> = ({
  value,
  onChange,
  label = 'Baby Photo',
  helperText,
  compact = false,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const resetInputs = () => {
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  const processFile = async (file: File | undefined) => {
    if (!file) return;

    setError(null);

    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isImageMime = file.type.startsWith('image/');
    const isImageExt = /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(lowerName);

    if (isPdf || (!isImageMime && !isImageExt)) {
      setError(INVALID_FILE_ERROR);
      resetInputs();
      return;
    }

    setPreparing(true);
    try {
      let result = await compressImageFile(file, {
        maxDimension: 900,
        quality: 0.82,
      });

      if (result.sizeKb > MAX_TARGET_KB) {
        const smaller = await compressImageFile(file, {
          maxDimension: 680,
          quality: 0.72,
        });
        if (smaller.sizeKb < result.sizeKb) {
          result = smaller;
        }
      }

      onChange(result.dataUrl);
    } catch {
      setError(INVALID_FILE_ERROR);
    } finally {
      setPreparing(false);
      resetInputs();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    void processFile(file);
  };

  const handleRemove = () => {
    setError(null);
    resetInputs();
    onChange(undefined);
  };

  return (
    <div className="space-y-2 min-w-0">
      {label && (
        <label className="block text-xs font-medium tracking-wide text-[var(--fg-muted)]">
          {label}
        </label>
      )}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Take baby photo"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Upload baby photo"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border transition-all ${
          isDragOver
            ? 'border-[var(--primary)] bg-[var(--primary)]/5 ring-2 ring-[var(--primary)]/15'
            : error
              ? 'border-[var(--danger)]/45 bg-[var(--card)]'
              : 'border-[var(--border)] bg-[var(--card)]'
        } ${compact ? 'p-3' : 'p-4'}`}
      >
        <div
          className={`flex ${
            compact ? 'items-center gap-3' : 'flex-col sm:flex-row sm:items-center gap-4'
          }`}
        >
          {/* Photo Thumbnail Preview */}
          <div
            className={`relative shrink-0 rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--secondary)] flex items-center justify-center ${
              compact ? 'w-16 h-16' : 'w-20 h-20'
            }`}
          >
            {preparing ? (
              <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin" />
            ) : value ? (
              <img
                src={value}
                alt="Baby preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-5 h-5 text-[var(--fg-subtle)]" />
            )}
          </div>

          {/* Actions */}
          <div className="flex-1 min-w-0 space-y-2.5">
            {value && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--fg-muted)]">
                  Photo added
                </span>
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={preparing}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={preparing}
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] active:scale-[0.99] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span className="truncate">Take Photo</span>
              </button>

              <button
                type="button"
                disabled={preparing}
                onClick={() => uploadInputRef.current?.click()}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)] active:scale-[0.99] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
              >
                <ImagePlus className="w-4 h-4 shrink-0 text-[var(--primary)]" />
                <span className="truncate">Upload Photo</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : helperText ? (
        <p className="text-[11px] text-[var(--fg-subtle)]">{helperText}</p>
      ) : null}
    </div>
  );
};
