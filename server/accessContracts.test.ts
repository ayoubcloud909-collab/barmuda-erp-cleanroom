import { describe, expect, it } from "vitest";
import { roleCreateSchema, rolePermissionsUpdateSchema } from "./accessContracts";

describe("role management contracts", () => {
  it("normalizes a role creation request with granular permission keys", () => {
    expect(roleCreateSchema.parse({ displayName: "كاشير مسائي", description: "", permissionCodes: ["pos.invoice.create", "customers.view"] })).toEqual({
      displayName: "كاشير مسائي", description: undefined, permissionCodes: ["pos.invoice.create", "customers.view"],
    });
  });

  it("rejects a role mutation without a valid role identifier", () => {
    expect(rolePermissionsUpdateSchema.safeParse({ roleId: "short", permissionCodes: [] }).success).toBe(false);
  });
});
