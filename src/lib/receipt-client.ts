export const MAX_RECEIPT_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_FILE_BYTES = 1.5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function isSupportedReceiptType(file: File): boolean {
  return (
    ALLOWED_IMAGE_TYPES.has(file.type) || file.type === "application/pdf"
  );
}

/**
 * Compresses image screenshots in the browser (max 1400px, JPEG ~0.78) so
 * mobile screenshots drop from several megabytes to ~100-250 KB before upload.
 */
export async function prepareReceiptFile(file: File): Promise<File> {
  if (!isSupportedReceiptType(file)) {
    throw new Error("Please upload a JPG, PNG, WebP screenshot or PDF receipt.");
  }

  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_FILE_BYTES) {
      throw new Error("PDF receipts must be 1.5 MB or smaller.");
    }
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not read image file."));
      element.src = objectUrl;
    });

    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const exportBlob = (quality: number) =>
      new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );

    let blob = await exportBlob(0.78);
    if (blob && blob.size > MAX_RECEIPT_FILE_BYTES) {
      blob = await exportBlob(0.55);
    }

    if (!blob) {
      return file;
    }

    if (blob.size > MAX_RECEIPT_FILE_BYTES) {
      throw new Error(
        "Receipt image is still too large after compression (max 2 MB)."
      );
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
