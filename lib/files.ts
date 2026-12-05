/** File upload validation (PRD §10 + §7.3: images/documents, max 20 MB). */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const ALLOWED_UPLOADS: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/svg+xml": [".svg"],
};

const BLOCKED_EXTENSIONS = [
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".js",
  ".msi",
  ".dll",
  ".com",
  ".scr",
  ".ps1",
  ".jar",
];

export function validateUpload(
  file: Pick<File, "name" | "size" | "type">,
  allowed: string[] = Object.keys(ALLOWED_UPLOADS),
): string | null {
  const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (BLOCKED_EXTENSIONS.includes(ext)) return "Executable files are not allowed.";
  if (!allowed.includes(file.type)) return `File type ${file.type || "unknown"} is not allowed.`;
  const exts = ALLOWED_UPLOADS[file.type] ?? [];
  if (!exts.includes(ext)) return "File extension does not match its type.";
  if (file.size > MAX_UPLOAD_BYTES) return "File exceeds the 20 MB limit.";
  return null;
}
