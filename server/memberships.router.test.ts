import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createCustomer: vi.fn(), listCustomers: vi.fn(), getAuthorizationContext: vi.fn(), requirePermission: vi.fn(),
  createManagedRole: vi.fn(), getRoleManagementData: vi.fn(), updateManagedRolePermissions: vi.fn(),
  getMembershipManagementData: vi.fn(), updateMembershipRoles: vi.fn(), createPermissionOverride: vi.fn(),
}));

vi.mock("./db", () => ({ createCustomer: mocks.createCustomer, listCustomers: mocks.listCustomers }));
vi.mock("./authorization", () => ({
  getAuthorizationContext: mocks.getAuthorizationContext, requirePermission: mocks.requirePermission,
  createManagedRole: mocks.createManagedRole, getRoleManagementData: mocks.getRoleManagementData, updateManagedRolePermissions: mocks.updateManagedRolePermissions,
  getMembershipManagementData: mocks.getMembershipManagementData, updateMembershipRoles: mocks.updateMembershipRoles, createPermissionOverride: mocks.createPermissionOverride,
}));

import { appRouter } from "./routers";

const user = { id: 42, openId: "owner", name: "Owner", email: "owner@example.com", loginMethod: "manus", role: "admin" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
function context(authenticated = true): TrpcContext { return { user: authenticated ? user : null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"] }; }

describe("membership access router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication before exposing membership data", async () => {
    const caller = appRouter.createCaller(context(false));
    await expect(caller.access.memberships.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.getMembershipManagementData).not.toHaveBeenCalled();
  });

  it("delegates assignment updates and records the actor through the authorization service", async () => {
    mocks.updateMembershipRoles.mockResolvedValue({ membershipId: "membership-1", permissionRevisionUpdated: true });
    const caller = appRouter.createCaller(context());
    await expect(caller.access.memberships.updateRoles({ membershipId: "membership-1", roleIds: ["role-default-1"] })).resolves.toMatchObject({ permissionRevisionUpdated: true });
    expect(mocks.updateMembershipRoles).toHaveBeenCalledWith(42, { membershipId: "membership-1", roleIds: ["role-default-1"] });
  });

  it("delegates a traceable direct override to the authorization service", async () => {
    mocks.createPermissionOverride.mockResolvedValue({ overrideId: "override-1", permissionRevisionUpdated: true });
    const caller = appRouter.createCaller(context());
    await expect(caller.access.memberships.createOverride({ membershipId: "membership-1", permissionCode: "pos.refund.process", effect: "allow", reason: "موافقة تشغيلية موثقة" })).resolves.toMatchObject({ overrideId: "override-1" });
    expect(mocks.createPermissionOverride).toHaveBeenCalledWith(42, expect.objectContaining({ permissionCode: "pos.refund.process", effect: "allow" }));
  });
});
