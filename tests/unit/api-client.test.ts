import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorMessage, refreshAccessToken, setSessionHint } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { resetDb } from "@/services/mock/db";

beforeEach(() => {
  resetDb();
  useAuthStore.getState().clear();
});

describe("api client (mock transport)", () => {
  it("unwraps success envelopes", async () => {
    const data = await api.post<{ accessToken: string }>("/auth/login", {
      email: "doctor@citycare.in",
      password: "Demo@1234",
    });
    expect(data.accessToken).toMatch(/^mock\./);
  });

  it("throws ApiError with code and status", async () => {
    await expect(
      api.post("/auth/login", { email: "x@y.z", password: "nope" }),
    ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
  });

  it("returns pagination meta from list()", async () => {
    const { accessToken, user } = await api.post<{ accessToken: string; user: never }>(
      "/auth/login",
      { email: "admin@citycare.in", password: "Demo@1234" },
    );
    useAuthStore.getState().setSession(accessToken, user);
    const res = await api.list("/patients", { limit: 5, page: 1 });
    expect(res.data).toHaveLength(5);
    expect(res.meta.limit).toBe(5);
  });

  it("transparently refreshes an expired access token and retries", async () => {
    const { user } = await api.post<{ accessToken: string; user: never }>("/auth/login", {
      email: "admin@citycare.in",
      password: "Demo@1234",
    });
    const expired = `mock.${btoa(JSON.stringify({ sub: "usr_admin1", exp: 1 }))}.sig`;
    useAuthStore.getState().setSession(expired, user);
    const res = await api.list("/patients", { limit: 1 });
    expect(res.data).toHaveLength(1);
    expect(useAuthStore.getState().accessToken).not.toBe(expired);
  });

  it("refresh fails without a session cookie", async () => {
    await new Promise((r) => setTimeout(r, 5)); // let any in-flight single-flight refresh settle
    localStorage.removeItem("medcore-mock-refresh-cookie");
    sessionStorage.removeItem("medcore-mock-refresh-cookie");
    expect(await refreshAccessToken()).toBeNull();
  });

  it("mutate() returns the server message", async () => {
    const r = await api.mutate("POST", "/auth/forgot-password", { email: "doctor@citycare.in" });
    expect(r.message).toMatch(/reset link/);
  });

  it("formats error messages", () => {
    expect(errorMessage(new ApiError(400, "X", "Bad"))).toBe("Bad");
    expect(errorMessage(new Error("Oops"))).toBe("Oops");
    expect(errorMessage(42)).toBe("Something went wrong.");
  });

  it("writes and clears the routing hint cookie", () => {
    const spy = vi.spyOn(document, "cookie", "set");
    setSessionHint("DOCTOR");
    expect(spy.mock.calls[0]![0]).toMatch(/medcore_session=DOCTOR/);
    setSessionHint(null);
    expect(spy.mock.calls[1]![0]).toMatch(/Max-Age=0/);
  });
});
