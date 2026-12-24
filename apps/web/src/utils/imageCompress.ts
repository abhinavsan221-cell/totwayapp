export async function compressImageFile(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<{ dataUrl: string; sizeKb: number; mimeType: string }> {
  const maxDimension = options?.maxDimension ?? 900;
  const quality = options?.quality ?? 0.82;

  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP) are allowed for R2 storage.');
  }
  if (file.type === 'application/pdf') {
    throw new Error('PDF files cannot be uploaded to R2 — R2 is strictly for images only.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({
          dataUrl,
          sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
          mimeType,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
