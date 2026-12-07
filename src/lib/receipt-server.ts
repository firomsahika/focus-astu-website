export const MAX_RECEIPT_UPLOAD_BYTES = 2 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type ParsedReceiptUpload = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Uint8Array<ArrayBuffer>;
};

export async function parseUploadedReceipt(
  entry: FormDataEntryValue | null
): Promise<ParsedReceiptUpload | null> {
  if (!entry || typeof entry === "string") {
    return null;
  }

  if (entry.size === 0) {
    return null;
  }

  if (!ALLOWED_MIME_TYPES.has(entry.type)) {
    throw new Error(
      "Unsupported receipt format. Upload a JPG, PNG, WebP image or PDF."
    );
  }

  if (entry.size > MAX_RECEIPT_UPLOAD_BYTES) {
    throw new Error("Receipt file exceeds the 2 MB limit.");
  }

  const buffer = await entry.arrayBuffer();
  const safeName =
    entry.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 120) || "receipt";

  return {
    fileName: safeName,
    mimeType: entry.type,
    sizeBytes: entry.size,
    data: new Uint8Array(buffer),
  };
}
