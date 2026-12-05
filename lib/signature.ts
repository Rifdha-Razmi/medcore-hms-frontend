import { USE_MOCK_API } from "@/constants/api";
import { validateUpload } from "./files";
import { uploadFile } from "./uploads";

export const SIGNATURE_TYPES = ["image/png", "image/svg+xml"];
export const MAX_SIGNATURE_BYTES = 1024 * 1024; // 1 MB is plenty for a signature image

/** Validates a signature image: PNG or SVG only (PRD §7.4), max 1 MB. */
export function validateSignature(file: Pick<File, "name" | "size" | "type">): string | null {
  const problem = validateUpload(file, SIGNATURE_TYPES);
  if (problem) return problem.replace(/File type .* is not allowed\./, "Use a PNG or SVG image.");
  if (file.size > MAX_SIGNATURE_BYTES) return "Signature image must be under 1 MB.";
  return null;
}

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });

/**
 * Stores the signature and returns its URL. The real API puts it in S3/Cloudinary;
 * in mock mode it is kept as a data URL so it survives a page reload.
 */
export async function storeSignature(file: File): Promise<string> {
  const problem = validateSignature(file);
  if (problem) throw new Error(problem);
  if (USE_MOCK_API) return readAsDataUrl(file);
  return (await uploadFile(file, SIGNATURE_TYPES)).url;
}
