import { STATUSES } from "./types";
import type {
  ApplicationInput,
  ApplicationStatus,
  JobApplication,
  OfferResponse,
  StatusChange,
} from "./types";

/**
 * Trust boundary: everything read from localStorage (or, later, a remote API)
 * is treated as untrusted input. Nothing enters application state without
 * passing through these validators, so a tampered or corrupted store can
 * never smuggle unexpected shapes, oversized payloads, or dangerous URLs
 * into the UI layer.
 */

export const LIMITS = {
  company: 200,
  position: 200,
  link: 2000,
  notes: 10_000,
  tag: 50,
  tagsPerApplication: 20,
  applications: 5_000,
  historyEntries: 200,
} as const;

const STATUS_SET: ReadonlySet<string> = new Set(STATUSES);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function clampText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  // Strip control characters (except newline/tab) so stored text can never
  // carry terminal escapes or zero-width tricks into exports or logs.
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return cleaned.slice(0, maxLength);
}

/** Only http(s) URLs survive; javascript:, data:, file: etc. are rejected. */
export function sanitizeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > LIMITS.link) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  // Percent-encoding can expand the href past the input length; reject rather
  // than truncate, which could split an escape and change the URL's meaning.
  return parsed.href.length > LIMITS.link ? null : parsed.href;
}

export function sanitizeDate(value: unknown): string | null {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ? null : value;
}

function sanitizeTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function sanitizeStatus(value: unknown): ApplicationStatus | null {
  // "Wishlist" was removed as a status; map stored records to "Planned"
  // instead of dropping them wholesale on load.
  if (value === "Wishlist") return "Planned";
  return typeof value === "string" && STATUS_SET.has(value)
    ? (value as ApplicationStatus)
    : null;
}

function sanitizeOfferResponse(value: unknown): OfferResponse | null {
  return value === "Accepted" || value === "Declined" ? value : null;
}

export function sanitizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const raw of value) {
    // Commas are stripped: the edit form round-trips tags comma-separated,
    // so a tag containing one would split into different tags on re-save.
    const tag = clampText(raw, LIMITS.tag).replace(/,/g, " ").replace(/\s+/g, " ").trim();
    if (tag !== "") seen.add(tag);
    if (seen.size >= LIMITS.tagsPerApplication) break;
  }
  return [...seen];
}

function sanitizeHistory(value: unknown, fallback: StatusChange): StatusChange[] {
  if (!Array.isArray(value)) return [fallback];
  const entries: StatusChange[] = [];
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) continue;
    const record = raw as Record<string, unknown>;
    const status = sanitizeStatus(record.status);
    const changedAt = sanitizeTimestamp(record.changedAt);
    if (status !== null && changedAt !== null) entries.push({ status, changedAt });
    if (entries.length >= LIMITS.historyEntries) break;
  }
  return entries.length > 0 ? entries : [fallback];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validate one stored record. Returns null if it is not salvageable. */
export function sanitizeApplication(raw: unknown): JobApplication | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;

  const id = typeof record.id === "string" && UUID.test(record.id) ? record.id : null;
  const company = clampText(record.company, LIMITS.company).trim();
  const position = clampText(record.position, LIMITS.position).trim();
  const status = sanitizeStatus(record.status);
  if (id === null || company === "" || position === "" || status === null) return null;

  const createdAt = sanitizeTimestamp(record.createdAt) ?? new Date().toISOString();
  return {
    id,
    company,
    position,
    deadline: sanitizeDate(record.deadline),
    applicationLink: sanitizeUrl(record.applicationLink),
    appliedDate: sanitizeDate(record.appliedDate),
    status,
    offerResponse: sanitizeOfferResponse(record.offerResponse),
    notes: clampText(record.notes, LIMITS.notes),
    tags: sanitizeTags(record.tags),
    statusHistory: sanitizeHistory(record.statusHistory, { status, changedAt: createdAt }),
    createdAt,
    updatedAt: sanitizeTimestamp(record.updatedAt) ?? createdAt,
  };
}

/** Normalize user-supplied form input before it is persisted. */
export function sanitizeInput(input: ApplicationInput): ApplicationInput | null {
  const company = clampText(input.company, LIMITS.company).trim();
  const position = clampText(input.position, LIMITS.position).trim();
  const status = sanitizeStatus(input.status);
  if (company === "" || position === "" || status === null) return null;
  return {
    company,
    position,
    deadline: sanitizeDate(input.deadline),
    applicationLink: sanitizeUrl(input.applicationLink),
    appliedDate: sanitizeDate(input.appliedDate),
    status,
    offerResponse: sanitizeOfferResponse(input.offerResponse),
    notes: clampText(input.notes, LIMITS.notes),
    tags: sanitizeTags(input.tags),
  };
}
