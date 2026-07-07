import { useSyncExternalStore } from "react";
import type { ApplicationInput, JobApplication } from "./types";
import { LIMITS, sanitizeApplication, sanitizeInput } from "./sanitize";

const STORAGE_KEY = "application-tracker:applications:v1";

/**
 * Local-first store backed by localStorage, designed so a Supabase-backed
 * implementation can replace it later without touching the UI: components
 * only ever talk to `subscribe`/`getSnapshot`/`create`/`update`/`remove`.
 *
 * Everything loaded from storage passes through the sanitize layer —
 * localStorage is writable by any script on the origin and by the user, so
 * it is treated as untrusted input, never as our own trusted state.
 */
class LocalApplicationStore {
  private applications: JobApplication[];
  private listeners = new Set<() => void>();

  constructor() {
    this.applications = this.load();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): JobApplication[] => this.applications;

  create(input: ApplicationInput): JobApplication | null {
    const clean = sanitizeInput(input);
    if (clean === null) return null;
    if (this.applications.length >= LIMITS.applications) return null;
    const now = new Date().toISOString();
    const application: JobApplication = {
      ...clean,
      id: crypto.randomUUID(),
      statusHistory: [{ status: clean.status, changedAt: now }],
      createdAt: now,
      updatedAt: now,
    };
    this.commit([application, ...this.applications]);
    return application;
  }

  update(id: string, input: ApplicationInput): JobApplication | null {
    const existing = this.applications.find((app) => app.id === id);
    const clean = sanitizeInput(input);
    if (existing === undefined || clean === null) return null;
    const now = new Date().toISOString();
    const statusChanged = clean.status !== existing.status;
    const updated: JobApplication = {
      ...existing,
      ...clean,
      statusHistory: statusChanged
        ? [
            // Keep the newest entries when capped — evicting from the front
            // would silently drop the most recent transitions from stats.
            ...existing.statusHistory.slice(-(LIMITS.historyEntries - 1)),
            { status: clean.status, changedAt: now },
          ]
        : existing.statusHistory,
      updatedAt: now,
    };
    this.commit(this.applications.map((app) => (app.id === id ? updated : app)));
    return updated;
  }

  remove(id: string): void {
    const next = this.applications.filter((app) => app.id !== id);
    if (next.length !== this.applications.length) this.commit(next);
  }

  private commit(next: JobApplication[]): void {
    this.applications = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or unavailable — keep in-memory state; the UI stays
      // usable and the next successful commit persists everything.
    }
    for (const listener of this.listeners) listener();
  }

  private load(): JobApplication[] {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      return [];
    }
    if (raw === null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const applications: JobApplication[] = [];
    for (const entry of parsed) {
      const app = sanitizeApplication(entry);
      if (app !== null) applications.push(app);
      if (applications.length >= LIMITS.applications) break;
    }
    return applications;
  }
}

export const applicationStore = new LocalApplicationStore();

export function useApplications(): JobApplication[] {
  return useSyncExternalStore(applicationStore.subscribe, applicationStore.getSnapshot);
}
