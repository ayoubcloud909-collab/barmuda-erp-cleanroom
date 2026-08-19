import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ cancelPostedInvoice: vi.fn(), reopenPostedInvoice: vi.fn(), requirePermission: vi.fn(), getAuthorizationContext: vi.fn() }));
vi.mock("./db", () => ({ cancelPostedInvoice: mocks.cancelPostedInvoice, reopenPostedInvoice: mocks.reopenPostedInvoice }));
vi.mock("./authorization", () => ({ getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission }));

import { appRouter } from "./routers";

const user = { id: 42, openId: "clean-room-owner", name: "Barmuda Owner", email: "owner@example.com", loginMethod: "manus", role: "admin" as const, createdAt: new Date("2026-08-18T00:00:00.000Z"), updatedAt: new Date("2026-08-18T00:00:00.000Z"), lastSignedIn: new Date("2026-08-18T00:00:00.000Z") };
const context = { membershipId: "member-1", companyId: "company-1", branchId: "branch-1", permissionRevision: 1, permissions: ["invoices.void", "pos.invoice.edit_others"] };
const makeContext = (): TrpcContext => ({ user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] });

describe("POS invoice cancellation router", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requirePermission.mockResolvedValue(context); });
  it("requires the separate financial void permission and forwards the trusted operating context", async () => {
    mocks.cancelPostedInvoice.mockResolvedValue({ invoiceId: "invoice-0001", status: "cancelled" });
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.pos.invoice.cancel({ invoiceId: "invoice-0001", reason: "تصحيح موثق" })).resolves.toEqual({ invoiceId: "invoice-0001", status: "cancelled" });
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "invoices.void");
    expect(mocks.cancelPostedInvoice).toHaveBeenCalledWith({ invoiceId: "invoice-0001", reason: "تصحيح موثق" }, 42, context);
  });
  it("forwards a documented reopen request with the trusted authorization context", async () => {
    mocks.reopenPostedInvoice.mockResolvedValue({ invoiceId: "invoice-0001", status: "modifying" });
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.pos.invoice.reopen({ invoiceId: "invoice-0001", reason: "تصحيح موثق" })).resolves.toEqual({ invoiceId: "invoice-0001", status: "modifying" });
    expect(mocks.requirePermission).toHaveBeenCalledWith(42, "pos.invoice.create");
    expect(mocks.reopenPostedInvoice).toHaveBeenCalledWith({ invoiceId: "invoice-0001", reason: "تصحيح موثق" }, 42, context);
  });
});
