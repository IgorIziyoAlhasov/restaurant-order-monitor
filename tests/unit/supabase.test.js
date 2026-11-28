import { expect, test, vi } from "vitest";
import {
  authenticate,
  liveConfig,
  loadStaff,
} from "../../src/features/auth/supabase";
import { canReadOrders } from "../../src/features/auth/policy";
const config = { url: "https://example.supabase.co", key: "public-test-key" };
const response = (body) => ({ ok: true, status: 200, json: async () => body });
test("live mode requires explicit valid configuration and excludes demo mode", () => {
  const env = {
    ROM_SUPABASE_URL: config.url,
    ROM_SUPABASE_ANON_KEY: config.key,
  };
  expect(liveConfig(env)).toEqual(config);
  expect(liveConfig({ ...env, ROM_DEMO_MODE: "1" })).toBeNull();
  expect(
    liveConfig({ ...env, ROM_SUPABASE_URL: "http://example.com" }),
  ).toBeNull();
});
test("staff identity and memberships are read from the provider", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      response({ id: "staff-id", email: "staff@example.test" }),
    )
    .mockResolvedValueOnce(
      response([
        {
          location_id: "a",
          role: "kitchen",
          rop_staff_locations: { id: "a", name: "A" },
        },
        {
          location_id: "b",
          role: "manager",
          rop_staff_locations: { id: "b", name: "B" },
        },
      ]),
    );
  const staff = await loadStaff(config, "token", request);
  expect(canReadOrders(staff, "a")).toBe(true);
  expect(canReadOrders(staff, "b")).toBe(true);
  expect(canReadOrders(staff, "c")).toBe(false);
  expect(staff.memberships.map((item) => item.role)).toEqual([
    "kitchen",
    "manager",
  ]);
  expect(request.mock.calls[1][1].headers.Authorization).toBe("Bearer token");
});
test("no membership denies staff access", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(response({ id: "user" }))
    .mockResolvedValueOnce(response([]));
  expect(await loadStaff(config, "token", request)).toBeNull();
});
test("successful password authentication returns bounded token lifetime", async () => {
  const request = vi
    .fn()
    .mockResolvedValue(response({ access_token: "token", expires_in: 7200 }));
  expect(
    await authenticate(config, "staff@example.test", "password", request),
  ).toEqual({ token: "token", ttl: 3600 });
  expect(await authenticate(config, "", "", request)).toBeNull();
});
