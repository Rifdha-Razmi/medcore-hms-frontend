import DOMPurify from "dompurify";

/**
 * XSS protection (PRD §10): sanitise any user-supplied rich text before it is
 * sent to the API or rendered. Server-side we strip all tags as a safe fallback.
 */
export function sanitizeHtml(dirty: string): string {
  if (typeof window === "undefined") return dirty.replace(/<[^>]*>/g, "");
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: ["b", "strong", "i", "em", "u", "br", "p", "ul", "ol", "li"],
    ALLOWED_ATTR: [],
  });
}

/** Plain text: strips every tag. Used for clinical free-text fields. */
export function sanitizeText(dirty: string): string {
  if (typeof window === "undefined") return dirty.replace(/<[^>]*>/g, "");
  return DOMPurify.sanitize(dirty, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}

/** Recursively sanitises every string field in a payload. */
export function sanitizePayload<T>(value: T): T {
  if (typeof value === "string") return sanitizeText(value) as T;
  if (Array.isArray(value)) return value.map((v) => sanitizePayload(v)) as T;
  if (value && typeof value === "object" && !(value instanceof File) && !(value instanceof Blob)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, sanitizePayload(v)]),
    ) as T;
  }
  return value;
}
