import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ listChartAccounts: vi.fn(), requirePermission: vi.fn(), getAuthorizationContext: vi.fn() }));
vi.mock("./db", () => ({ listChartAccounts: mocks.listChartAccounts }));
vi.mock("./authorization", () => ({ getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission }));
import { appRouter } from "./routers";

const user = { id: 42, openId: "clean-room-owner", name: "Barmuda Owner", email: "owner@example.com", loginMethod: "manus", role: "admin" as const, createdAt: new Date("2026-08-18T00:00:00.000Z"), updatedAt: new Date("2026-08-18T00:00:00.000Z"), lastSignedIn: new Date("2026-08-18T00:00:00.000Z") };
const authorizationContext = { membershipId: "member-1", companyId: "company-1", branchId: "branch-1", permissionRevision: 1, permissions: ["accounting.chart.view"] };
const createContext = (): TrpcContext => ({ user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] });

describe("chart accounts router", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requirePermission.mockResolvedValue(authorizationContext); });
  it("uses accounting.chart.view and returns only the caller company read model", async () => {
    const accounts = [{ id: "account-1", code: "1101", nameAr: "الخزينة الرئيسية", category: "asset", normalBalance: "debit", isPostable: true, isActive: true }];
    mocks.listChartAccounts.mockResolvedValue(accounts);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.accounting.chartAccounts()).resolves.toEqual(accounts);
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "accounting.chart.view");
    expect(mocks.listChartAccounts).toHaveBeenCalledWith(authorizationContext);
  });
});
