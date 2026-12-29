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
