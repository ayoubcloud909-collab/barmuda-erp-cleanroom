import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createCustomer: vi.fn(),
  listCustomers: vi.fn(),
  getAuthorizationContext: vi.fn(),
  requirePermission: vi.fn(),
}));

vi.mock("./db", () => ({ createCustomer: mocks.createCustomer, listCustomers: mocks.listCustomers }));
vi.mock("./authorization", () => ({ getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission }));

import { appRouter } from "./routers";

function createContext(user: TrpcContext["user"]): TrpcContext {
  return { user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] };
}

const authenticatedUser = {
  id: 42,
  openId: "clean-room-owner",
  name: "Barmuda Owner",
  email: "owner@example.com",
  loginMethod: "manus",
  role: "admin" as const,
  createdAt: new Date("2026-08-18T00:00:00.000Z"),
  updatedAt: new Date("2026-08-18T00:00:00.000Z"),
  lastSignedIn: new Date("2026-08-18T00:00:00.000Z"),
};

const authorizationContext = { membershipId: "member-1", companyId: "company-1", branchId: "branch-1", permissionRevision: 1, permissions: ["customers.view", "customers.manage"] };

describe("customers router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue(authorizationContext);
  });

  it("requires an authenticated session before returning a customer list", async () => {
    const caller = appRouter.createCaller(createContext(null));
    await expect(caller.customers.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.listCustomers).not.toHaveBeenCalled();
  });

  it("passes the trusted authorization context to the customer read model", async () => {
    mocks.listCustomers.mockResolvedValue([]);
    const caller = appRouter.createCaller(createContext(authenticatedUser));
    await expect(caller.customers.list()).resolves.toEqual([]);
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "customers.view");
    expect(mocks.listCustomers).toHaveBeenCalledWith(authorizationContext);
  });

  it("delegates a validated customer creation with the authenticated actor and trusted scope", async () => {
    const created = { id: "customer-001", displayName: "مؤسسة المدار الرقمي" };
    mocks.createCustomer.mockResolvedValue(created);
    const caller = appRouter.createCaller(createContext(authenticatedUser));
    await expect(caller.customers.create({ displayName: "مؤسسة المدار الرقمي", kind: "business", phone: "", email: "" })).resolves.toEqual(created);
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "customers.manage");
    expect(mocks.createCustomer).toHaveBeenCalledWith(
      { displayName: "مؤسسة المدار الرقمي", kind: "business", phone: undefined, email: undefined },
      42,
      authorizationContext,
    );
  });
});
