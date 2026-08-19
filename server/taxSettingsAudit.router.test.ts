import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ listTaxSettingsAudit: vi.fn(), requirePermission: vi.fn(), getAuthorizationContext: vi.fn() }));
vi.mock("./db", () => ({ listTaxSettingsAudit: mocks.listTaxSettingsAudit }));
vi.mock("./authorization", () => ({ getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission }));

import { appRouter } from "./routers";

const user = { id: 42, openId: "clean-room-owner", name: "Barmuda Owner", email: "owner@example.com", loginMethod: "manus", role: "admin" as const, createdAt: new Date("2026-08-18T00:00:00.000Z"), updatedAt: new Date("2026-08-18T00:00:00.000Z"), lastSignedIn: new Date("2026-08-18T00:00:00.000Z") };
const authorizationContext = { membershipId: "member-1", companyId: "company-1", branchId: "branch-1", permissionRevision: 1, permissions: ["accounting.tax.manage"] };
const createContext = (): TrpcContext => ({ user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] });

describe("tax settings audit router", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requirePermission.mockResolvedValue(authorizationContext); });
  it("returns the authorized company audit payload with before/after values, actor and time", async () => {
    const entry = { id: "audit-1", actorName: "Barmuda Owner", metadata: { before: { enableTax: false }, after: { enableTax: true }, reason: "قرار إداري" }, occurredAt: new Date("2026-08-19T00:00:00.000Z") };
    mocks.listTaxSettingsAudit.mockResolvedValue([entry]);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.accounting.taxSettingsAudit()).resolves.toEqual([entry]);
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "accounting.tax.manage");
    expect(mocks.listTaxSettingsAudit).toHaveBeenCalledWith(authorizationContext);
  });
});
