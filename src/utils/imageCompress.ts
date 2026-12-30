export async function compressImageFile(
  file: File,
  maxWidth = 420,
  maxHeight = 420,
  quality = 0.78,
  maxDataUrlChars?: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const renderJpeg = (w: number, h: number, q: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', q);
        };

        let compressed = renderJpeg(width, height, quality);
        if (!compressed) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        if (maxDataUrlChars && compressed.length > maxDataUrlChars) {
          let q = Math.min(quality, 0.74);
          while (compressed.length > maxDataUrlChars && q >= 0.46) {
            compressed = renderJpeg(width, height, q);
            q -= 0.08;
          }
          let scale = 0.88;
          while (compressed.length > maxDataUrlChars && scale >= 0.45) {
            compressed = renderJpeg(
              Math.max(320, Math.round(width * scale)),
              Math.max(320, Math.round(height * scale)),
              0.68
            );
            scale -= 0.1;
          }
        }

        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function readSmallAttachment(file: File, maxBytes = 280_000): Promise<string> {
  if (file.type.startsWith('image/')) {
    return compressImageFile(file, 1000, 1200, 0.76);
  }
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(new Error('File size should be under 280 KB for cloud upload, or upload a JPG/PNG image of the schedule.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export async function compressSignatureFile(
  file: File,
  maxWidth = 1200,
  maxHeight = 460
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read signature file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid signature image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const renderAt = (w: number, h: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/png');
        };

        let out = renderAt(width, height);
        // Keep safely inside Firestore settings field limit (195,000 chars)
        let factor = 0.85;
        while (out.length > 180_000 && factor >= 0.45) {
          out = renderAt(
            Math.max(320, Math.round(width * factor)),
            Math.max(120, Math.round(height * factor))
          );
          factor -= 0.12;
        }
        if (!out) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an uploaded logo image while keeping crisp edges and transparency
 * (preserves clean SVG vectors verbatim) safely within Firestore's 250k char limit.
 */
export async function compressLogoFile(
  file: File,
  maxDataUrlChars = 246_000
): Promise<string> {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    const svgText = await file.text();
    if (/<\s*script\b|on[a-z]+\s*=|javascript:/i.test(svgText)) {
      throw new Error('SVG contains unsupported script markup. Please upload a clean SVG, PNG, or JPG logo.');
    }
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText.trim())}`;
    if (encoded.length <= maxDataUrlChars) {
      return encoded;
    }
    throw new Error('SVG file is too large for cloud sync. Please upload a smaller SVG or a PNG/JPG logo.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read logo image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid logo image format. Please choose PNG, JPG, WebP, or SVG.'));
      img.onload = () => {
        const render = (maxDim: number, mime: 'image/png' | 'image/webp' | 'image/jpeg', q?: number): string => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          if (mime === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
          } else {
            ctx.clearRect(0, 0, width, height);
          }
          ctx.drawImage(img, 0, 0, width, height);
          return q !== undefined ? canvas.toDataURL(mime, q) : canvas.toDataURL(mime);
        };

        // 1) Try lossless PNG for crisp flat graphics/text & transparency
        for (const dim of [900, 720, 560, 440]) {
          const png = render(dim, 'image/png');
          if (png && png.length <= maxDataUrlChars) {
            resolve(png);
            return;
          }
        }

        // 2) Try high-quality WebP (keeps alpha & sharper than JPEG)
        for (const dim of [1000, 800, 640]) {
          for (const q of [0.92, 0.85, 0.78]) {
            const webp = render(dim, 'image/webp', q);
            if (webp && webp.startsWith('data:image/webp') && webp.length <= maxDataUrlChars) {
              resolve(webp);
              return;
            }
          }
        }

        // 3) Fallback to sharp high-quality JPEG
        for (const dim of [960, 760, 600, 480]) {
          for (const q of [0.92, 0.86, 0.78, 0.7]) {
            const jpg = render(dim, 'image/jpeg', q);
            if (jpg && jpg.length <= maxDataUrlChars) {
              resolve(jpg);
              return;
            }
          }
        }

        reject(new Error('Logo image is too complex/large. Please try a simpler PNG or JPG logo.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
