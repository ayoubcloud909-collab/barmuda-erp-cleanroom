import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ listCatalog: vi.fn(), requirePermission: vi.fn(), getAuthorizationContext: vi.fn() }));
vi.mock("./db", () => ({ listCatalog: mocks.listCatalog }));
vi.mock("./authorization", () => ({ getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission }));

import { appRouter } from "./routers";

const user = { id: 42, openId: "clean-room-owner", name: "Barmuda Owner", email: "owner@example.com", loginMethod: "manus", role: "admin" as const, createdAt: new Date("2026-08-18T00:00:00.000Z"), updatedAt: new Date("2026-08-18T00:00:00.000Z"), lastSignedIn: new Date("2026-08-18T00:00:00.000Z") };
const authorizationContext = { membershipId: "member-1", companyId: "company-1", branchId: "branch-1", permissionRevision: 1, permissions: ["catalog.products.view"] };
const createContext = (): TrpcContext => ({ user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] });

describe("catalog list router", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requirePermission.mockResolvedValue(authorizationContext); });
  it("requires the catalog-view permission and returns the company-scoped read model without a 403", async () => {
    const result = { categories: [], products: [] };
    mocks.listCatalog.mockResolvedValue(result);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.catalog.list()).resolves.toEqual(result);
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "catalog.products.view");
    expect(mocks.listCatalog).toHaveBeenCalledWith(authorizationContext);
  });
});
