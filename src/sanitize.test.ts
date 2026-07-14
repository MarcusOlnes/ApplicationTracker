import { describe, expect, it } from "vitest";
import {
  clampText,
  LIMITS,
  sanitizeApplication,
  sanitizeDate,
  sanitizeTags,
  sanitizeUrl,
} from "./sanitize";

describe("sanitizeUrl", () => {
  it("accepts http and https", () => {
    expect(sanitizeUrl("https://example.com/job")).toBe("https://example.com/job");
    expect(sanitizeUrl("http://example.com")).toBe("http://example.com/");
  });

  it("rejects dangerous or non-web schemes", () => {
    expect(sanitizeUrl("javascript:alert(document.cookie)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("file:///etc/passwd")).toBeNull();
    expect(sanitizeUrl("ftp://example.com")).toBeNull();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
  });

  it("rejects scheme-smuggling via whitespace and case", () => {
    expect(sanitizeUrl("  javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("JaVaScRiPt:alert(1)")).toBeNull();
    expect(sanitizeUrl("java\nscript:alert(1)")).toBeNull();
  });

  it("rejects URLs that exceed the limit instead of truncating", () => {
    const long = `https://example.com/${"a".repeat(LIMITS.link)}`;
    expect(sanitizeUrl(long)).toBeNull();
    // Percent-encoding expansion past the limit is also rejected, not cut.
    const expanding = `https://example.com/${"æ".repeat(LIMITS.link / 2)}`;
    expect(sanitizeUrl(expanding)).toBeNull();
  });

  it("rejects non-strings, empty, and garbage", () => {
    expect(sanitizeUrl(null)).toBeNull();
    expect(sanitizeUrl(42)).toBeNull();
    expect(sanitizeUrl("")).toBeNull();
    expect(sanitizeUrl("not a url")).toBeNull();
    expect(sanitizeUrl("//protocol-relative.example")).toBeNull();
  });
});

describe("clampText", () => {
  it("strips control characters but keeps newlines and tabs", () => {
    expect(clampText("a\u0000b\u001b[31mc", 100)).toBe("ab[31mc");
    expect(clampText("line1\nline2\tend", 100)).toBe("line1\nline2\tend");
  });

  it("enforces max length and non-strings", () => {
    expect(clampText("x".repeat(500), 10)).toHaveLength(10);
    expect(clampText(12345, 10)).toBe("");
    expect(clampText(undefined, 10)).toBe("");
  });
});

describe("sanitizeDate", () => {
  it("accepts YYYY-MM-DD only", () => {
    expect(sanitizeDate("2026-06-01")).toBe("2026-06-01");
    expect(sanitizeDate("not-a-date")).toBeNull();
    expect(sanitizeDate("2026-13-99")).toBeNull();
    expect(sanitizeDate("01/06/2026")).toBeNull();
    expect(sanitizeDate(20260601)).toBeNull();
  });
});

describe("sanitizeTags", () => {
  it("dedupes, drops non-strings and blanks, caps count", () => {
    expect(sanitizeTags(["a", "a", "  ", 42, "b"])).toEqual(["a", "b"]);
    expect(sanitizeTags("not-an-array")).toEqual([]);
    // Commas would break the comma-separated round-trip in the edit form.
    expect(sanitizeTags(["backend, urgent"])).toEqual(["backend urgent"]);
    const many = Array.from({ length: 100 }, (_, i) => `tag${i}`);
    expect(sanitizeTags(many)).toHaveLength(LIMITS.tagsPerApplication);
  });
});

describe("sanitizeApplication", () => {
  const valid = {
    id: "44444444-4444-4444-8444-444444444444",
    company: "Good Co",
    position: "Dev",
    status: "Applied",
    createdAt: "2026-05-01T09:00:00Z",
  };

  it("accepts a minimal valid record and fills defaults", () => {
    const app = sanitizeApplication(valid);
    expect(app).not.toBeNull();
    expect(app?.tags).toEqual([]);
    expect(app?.statusHistory).toHaveLength(1);
    expect(app?.statusHistory[0].status).toBe("Applied");
  });

  it("rejects records missing identity or with unknown status", () => {
    expect(sanitizeApplication({ ...valid, id: "not-a-uuid" })).toBeNull();
    expect(sanitizeApplication({ ...valid, company: "" })).toBeNull();
    expect(sanitizeApplication({ ...valid, status: "Hacked" })).toBeNull();
    // Removed legacy status migrates instead of destroying the record.
    expect(sanitizeApplication({ ...valid, status: "Wishlist" })?.status).toBe("Planned");
    expect(sanitizeApplication("just a string")).toBeNull();
    expect(sanitizeApplication(null)).toBeNull();
  });

  it("neutralizes hostile fields instead of trusting them", () => {
    const app = sanitizeApplication({
      ...valid,
      applicationLink: "javascript:alert(1)",
      deadline: "not-a-date",
      offerResponse: "Exploded",
      notes: "a".repeat(LIMITS.notes + 5000),
      statusHistory: [
        { status: "Applied", changedAt: "2026-05-01T09:00:00Z" },
        { status: "TotallyFake", changedAt: "2026-05-02T09:00:00Z" },
        { status: "Interview 1", changedAt: "2026-05-05T09:00:00Z" },
      ],
    });
    expect(app?.applicationLink).toBeNull();
    expect(app?.deadline).toBeNull();
    expect(app?.offerResponse).toBeNull();
    expect(app?.notes).toHaveLength(LIMITS.notes);
    expect(app?.statusHistory.map((h) => h.status)).toEqual(["Applied", "Interview 1"]);
  });
});
