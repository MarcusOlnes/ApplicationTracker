import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApplicationInput } from "./types";

const KEY = "application-tracker:applications:v1";

let backing: Map<string, string>;

function stubLocalStorage(seed?: unknown) {
  backing = new Map();
  if (seed !== undefined) backing.set(KEY, JSON.stringify(seed));
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => backing.get(k) ?? null,
    setItem: (k: string, v: string) => void backing.set(k, v),
    removeItem: (k: string) => void backing.delete(k),
  });
}

/** The store is a module-level singleton, so each test re-imports it fresh. */
async function loadStore(seed?: unknown) {
  vi.resetModules();
  stubLocalStorage(seed);
  const { applicationStore } = await import("./store");
  return applicationStore;
}

const baseInput: ApplicationInput = {
  company: "New Co",
  position: "Intern",
  status: "Wishlist",
  deadline: null,
  applicationLink: null,
  appliedDate: null,
  offerResponse: null,
  notes: "",
  tags: ["frontend"],
};

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe("loading from localStorage (untrusted input)", () => {
  it("drops invalid records and neutralizes hostile fields", async () => {
    const store = await loadStore([
      {
        id: "11111111-1111-4111-8111-111111111111",
        company: "EvilCorp",
        position: "Engineer",
        status: "Applied",
        applicationLink: "javascript:alert(document.cookie)",
        tags: ["a", "a", "  ", 42, "b"],
      },
      { id: "not-a-uuid", company: "Bad Id", position: "x", status: "Applied" },
      { id: "22222222-2222-4222-8222-222222222222", company: "", position: "x", status: "Applied" },
      "just a string",
      null,
    ]);
    const loaded = store.getSnapshot();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].company).toBe("EvilCorp");
    expect(loaded[0].applicationLink).toBeNull();
    expect(loaded[0].tags).toEqual(["a", "b"]);
  });

  it("survives corrupt JSON and non-array payloads", async () => {
    expect((await loadStore()).getSnapshot()).toEqual([]);
    vi.resetModules();
    stubLocalStorage();
    backing.set(KEY, "{corrupt json!!");
    const { applicationStore: corrupt } = await import("./store");
    expect(corrupt.getSnapshot()).toEqual([]);
    expect((await loadStore({ not: "an array" })).getSnapshot()).toEqual([]);
  });

  it("survives a throwing localStorage (storage disabled)", async () => {
    vi.resetModules();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    const { applicationStore: store } = await import("./store");
    expect(store.getSnapshot()).toEqual([]);
    // Writes fail but the in-memory state still works
    expect(store.create(baseInput)).not.toBeNull();
    expect(store.getSnapshot()).toHaveLength(1);
  });
});

describe("CRUD and automatic status history", () => {
  it("create seeds history and rejects invalid input", async () => {
    const store = await loadStore();
    const created = store.create({ ...baseInput, applicationLink: "ftp://nope.example" });
    expect(created).not.toBeNull();
    expect(created?.applicationLink).toBeNull();
    expect(created?.statusHistory).toHaveLength(1);
    expect(store.create({ ...baseInput, company: "  " })).toBeNull();
  });

  it("update appends history only on status change", async () => {
    const store = await loadStore();
    const created = store.create(baseInput)!;
    const afterStatus = store.update(created.id, { ...baseInput, status: "Applied" });
    expect(afterStatus?.statusHistory.map((h) => h.status)).toEqual(["Wishlist", "Applied"]);
    const afterNotes = store.update(created.id, {
      ...baseInput,
      status: "Applied",
      notes: "hei",
    });
    expect(afterNotes?.statusHistory).toHaveLength(2);
    expect(store.update("99999999-9999-4999-8999-999999999999", baseInput)).toBeNull();
  });

  it("keeps the newest history entries when the cap is reached", async () => {
    const { LIMITS } = await import("./sanitize");
    const store = await loadStore();
    const created = store.create(baseInput)!;
    // Alternate statuses to force a history append on every update.
    let updated = created;
    for (let i = 0; i < LIMITS.historyEntries + 5; i++) {
      updated = store.update(created.id, {
        ...baseInput,
        status: i % 2 === 0 ? "Applied" : "Screening",
      })!;
    }
    const history = updated.statusHistory;
    expect(history).toHaveLength(LIMITS.historyEntries);
    // The newest transition must survive; the oldest entries are evicted.
    expect(history[history.length - 1].status).toBe(updated.status);
  });

  it("remove deletes and persists the result", async () => {
    const store = await loadStore();
    const created = store.create(baseInput)!;
    store.remove(created.id);
    expect(store.getSnapshot()).toEqual([]);
    expect(JSON.parse(backing.get(KEY)!)).toEqual([]);
  });

  it("what commit() persists re-loads identically (round-trip)", async () => {
    const store = await loadStore();
    store.create(baseInput);
    const persisted = JSON.parse(backing.get(KEY)!);
    const reloaded = await loadStore(persisted);
    expect(reloaded.getSnapshot()).toEqual(store.getSnapshot());
  });
});
