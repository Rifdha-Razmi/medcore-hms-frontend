import { afterEach, describe, expect, it, vi } from "vitest";
import { loadDb, resetDb, saveDb } from "@/services/mock/db";

afterEach(() => vi.restoreAllMocks());

describe("demo database storage", () => {
  it("frees space by removing old demo database versions when storage is full", () => {
    resetDb();
    localStorage.setItem("medcore-mock-db-v4", "old");
    localStorage.setItem("shopsphere-cart", "keep");
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
      if (k === "medcore-mock-db-v5" && this.getItem("medcore-mock-db-v4") !== null)
        throw new DOMException("full", "QuotaExceededError");
      real.call(this, k, v);
    });
    const db = loadDb();
    db.notifications = [];
    saveDb(db);
    expect(localStorage.getItem("medcore-mock-db-v4")).toBeNull();
    expect(localStorage.getItem("shopsphere-cart")).toBe("keep");
    expect(JSON.parse(localStorage.getItem("medcore-mock-db-v5")!).notifications).toEqual([]);
  });

  it("keeps this tab's changes in memory when storage stays full", () => {
    resetDb();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const db = loadDb();
    db.refreshTokens.push({ token: "rt_x", userId: "u", revoked: false, createdAt: "" });
    saveDb(db);
    expect(loadDb().refreshTokens.some((t) => t.token === "rt_x")).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });
});
