import { describe, expect, it } from "vitest";
import { evaluatePermission, hasRemainingAdministrativePath } from "./authorization";

describe("evaluatePermission", () => {
  it("accepts a permission inherited from a company-wide role", () => {
    expect(evaluatePermission([{ code: "customers.view", branchId: null }], [], "customers.view", "branch-a")).toBe(true);
  });

  it("does not extend a branch-scoped role to another branch", () => {
    expect(evaluatePermission([{ code: "pos.invoice.create", branchId: "branch-a" }], [], "pos.invoice.create", "branch-b")).toBe(false);
  });

  it("prioritizes a direct deny over inherited and direct allow permissions", () => {
    expect(
      evaluatePermission(
        [{ code: "pos.refund.process", branchId: null }],
        [
          { code: "pos.refund.process", effect: "allow", branchId: null },
          { code: "pos.refund.process", effect: "deny", branchId: "branch-a" },
        ],
        "pos.refund.process",
        "branch-a",
      ),
    ).toBe(false);
  });

  it("blocks an update that would remove the only remaining administrative path", () => {
    expect(hasRemainingAdministrativePath(0)).toBe(false);
    expect(hasRemainingAdministrativePath(1)).toBe(true);
  });
});
