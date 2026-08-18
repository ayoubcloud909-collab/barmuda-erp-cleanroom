import { describe, expect, it } from "vitest";
import { membershipRolesUpdateSchema, permissionOverrideCreateSchema, roleCreateSchema, rolePermissionsUpdateSchema } from "./accessContracts";

describe("role management contracts", () => {
  it("normalizes a role creation request with granular permission keys", () => {
    expect(roleCreateSchema.parse({ displayName: "كاشير مسائي", description: "", permissionCodes: ["pos.invoice.create", "customers.view"] })).toEqual({
      displayName: "كاشير مسائي", description: undefined, permissionCodes: ["pos.invoice.create", "customers.view"],
    });
  });

  it("rejects a role mutation without a valid role identifier", () => {
    expect(rolePermissionsUpdateSchema.safeParse({ roleId: "short", permissionCodes: [] }).success).toBe(false);
  });

  it("requires a traceable reason for a direct individual override", () => {
    expect(permissionOverrideCreateSchema.safeParse({ membershipId: "membership-1", permissionCode: "pos.refund.process", effect: "allow", reason: "ok" }).success).toBe(false);
    expect(membershipRolesUpdateSchema.parse({ membershipId: "membership-1", roleIds: ["role-default-1"] }).roleIds).toEqual(["role-default-1"]);
  });
});
