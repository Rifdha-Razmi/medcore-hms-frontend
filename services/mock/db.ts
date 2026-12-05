import { format } from "date-fns";
import { buildSeed, type MockDb } from "./seed";

const STORAGE_KEY = "medcore-mock-db-v5";
let memory: MockDb | null = null;

function safeGet(): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
  } catch {
    return null;
  }
}
/** True when the last save did not fit in browser storage; this tab then works from memory. */
let unsaved = false;

/** Removes demo databases left behind by older versions of the app (each is ~1 MB). */
function removeOldVersions() {
  try {
    const ls = window.localStorage;
    Object.keys(ls)
      .filter((k) => /^medcore-mock-db(-v\d+)?$/.test(k) && k !== STORAGE_KEY)
      .forEach((k) => ls.removeItem(k));
  } catch {
    /* storage blocked */
  }
}

function safeSet(value: string) {
  if (typeof window === "undefined") return;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
      unsaved = false;
      return;
    } catch {
      if (attempt === 0) removeOldVersions(); // free space, then try once more
    }
  }
  if (!unsaved)
    console.warn(
      "[MedCore demo] Browser storage for this site is full, so demo changes are kept in this tab only. " +
        "Clear old data for this site (DevTools → Application → Local storage) to share changes between tabs.",
    );
  unsaved = true;
}

if (typeof window !== "undefined") removeOldVersions();

/**
 * Loads the mock database. It is re-read from localStorage on every request so
 * several tabs (e.g. a doctor and a patient side-by-side) share the same state.
 * The seed is regenerated daily so dates in the demo stay current.
 */
export function loadDb(): MockDb {
  // Changes this tab could not save are newer than what is in storage.
  if (unsaved && memory && memory.seededOn === format(new Date(), "yyyy-MM-dd")) return memory;
  const raw = safeGet();
  let previous: MockDb | null = null;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed.seededOn === format(new Date(), "yyyy-MM-dd")) {
        memory = parsed;
        return parsed;
      }
      previous = parsed;
    } catch {
      /* corrupted — reseed */
    }
  }
  if (memory && memory.seededOn === format(new Date(), "yyyy-MM-dd")) return memory;
  memory = withSessions(buildSeed(), previous ?? memory);
  saveDb(memory);
  return memory;
}

/** Keeps sign-in sessions when the demo data is rebuilt, so nobody is logged out. */
function withSessions(fresh: MockDb, old: MockDb | null): MockDb {
  fresh.refreshTokens = (old?.refreshTokens ?? []).filter((t) =>
    fresh.users.some((u) => u.id === t.userId),
  );
  return fresh;
}

export function saveDb(db: MockDb) {
  memory = db;
  safeSet(JSON.stringify(db));
}

/** Rebuilds the demo data. Sign-in sessions are kept so the user stays logged in. */
export function resetDb() {
  memory = withSessions(buildSeed(), loadDb());
  saveDb(memory);
}
