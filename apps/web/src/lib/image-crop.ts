export interface CroppedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Center-crops and scales a selected browser File onto an offscreen canvas at exact
 * target dimensions (e.g. 1200x675 for 16:9 kitchen covers, 1200x480 for promo banners).
 */
export async function normalizeImageAspect(
  file: File,
  targetWidth: number,
  targetHeight: number,
  quality = 0.88
): Promise<CroppedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const targetAspect = targetWidth / targetHeight;
    const srcAspect = srcW / srcH;

    let cropW = srcW;
    let cropH = srcH;
    let offsetX = 0;
    let offsetY = 0;

    if (srcAspect > targetAspect) {
      cropW = srcH * targetAspect;
      offsetX = (srcW - cropW) / 2;
    } else if (srcAspect < targetAspect) {
      cropH = srcW / targetAspect;
      offsetY = (srcH - cropH) / 2;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.drawImage(img, offsetX, offsetY, cropW, cropH, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl, width: targetWidth, height: targetHeight };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
