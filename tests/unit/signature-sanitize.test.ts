import { describe, expect, it, vi } from "vitest";
import { MAX_SIGNATURE_BYTES, storeSignature, validateSignature } from "@/lib/signature";
import { sanitizeHtml, sanitizeText } from "@/lib/sanitize";

const file = (name: string, type: string, size = 2048) =>
  new File([new Uint8Array(size)], name, { type });

describe("doctor signature upload (PRD §7.4)", () => {
  it("accepts PNG and SVG", () => {
    expect(validateSignature(file("sig.png", "image/png"))).toBeNull();
    expect(validateSignature(file("sig.svg", "image/svg+xml"))).toBeNull();
  });

  it("rejects other image types with a clear message", () => {
    expect(validateSignature(file("sig.jpg", "image/jpeg"))).toBe("Use a PNG or SVG image.");
  });

  it("rejects images over 1 MB", () => {
    expect(validateSignature(file("big.png", "image/png", MAX_SIGNATURE_BYTES + 1))).toMatch(
      /under 1 MB/,
    );
  });

  it("stores a valid signature as a data URL in mock mode", async () => {
    const url = await storeSignature(file("sig.png", "image/png", 16));
    expect(url).toMatch(/^data:image\/png;base64,/);
  });

  it("refuses to store an invalid signature", async () => {
    await expect(storeSignature(file("sig.gif", "image/gif"))).rejects.toThrow(/PNG or SVG/);
  });
});

describe("XSS sanitisation (PRD §10)", () => {
  it("keeps basic formatting but removes scripts and attributes", () => {
    const out = sanitizeHtml('<p onclick="x()">Hi <b>there</b><script>alert(1)</script></p>');
    expect(out).toBe("<p>Hi <b>there</b></p>");
  });

  it("strips every tag from clinical free text", () => {
    expect(sanitizeText('<img src=x onerror="alert(1)">Fever <i>3 days</i>')).toBe("Fever 3 days");
  });
});

describe("sanitisation during server render (no DOM)", () => {
  it("falls back to stripping all tags", () => {
    vi.stubGlobal("window", undefined);
    try {
      expect(sanitizeHtml("<b>Bold</b><script>x</script>")).toBe("Boldx");
      expect(sanitizeText("<p>Plain</p>")).toBe("Plain");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
