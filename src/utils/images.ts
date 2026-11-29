export interface ImageProcessOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
  preserveTransparency?: boolean;
}

/**
 * Reads a user-selected image File and resizes/compresses it into a compact Data URL
 * suitable for localStorage persistence and portable `.otto.json` exports.
 * Preserves SVG files verbatim and preserves PNG/WebP transparency for icons/portraits.
 */
export function processUploadedImage(
  file: File,
  options: ImageProcessOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, GIF, or SVG).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));

    reader.onload = () => {
      const rawDataUrl = String(reader.result ?? '');

      // Keep small SVGs or animated GIFs intact without rasterizing
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
        if (rawDataUrl.length > 2_500_000) {
          reject(new Error('SVG/GIF file is too large (please keep under ~1.8 MB).'));
          return;
        }
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(
          1,
          options.maxWidth / Math.max(1, width),
          options.maxHeight / Math.max(1, height)
        );
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const wantsAlpha =
          options.preserveTransparency ||
          file.type === 'image/png' ||
          file.type === 'image/webp';

        const outputMime = wantsAlpha ? 'image/webp' : 'image/jpeg';
        const quality = options.quality ?? (wantsAlpha ? 0.88 : 0.84);

        try {
          const encoded = canvas.toDataURL(outputMime, quality);
          // Fallback to PNG if WebP unsupported in environment
          if (wantsAlpha && !encoded.startsWith('data:image/webp')) {
            resolve(canvas.toDataURL('image/png'));
          } else {
            resolve(encoded);
          }
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };

    reader.readAsDataURL(file);
  });
}
