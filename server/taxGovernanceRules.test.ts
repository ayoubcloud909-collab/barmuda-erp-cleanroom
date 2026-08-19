import { describe, expect, it } from "vitest";
import { normalizeTaxAuditMetadata, shouldProvisionTaxPayableAccount, TAX_PAYABLE_ACCOUNT } from "./taxGovernanceRules";

describe("tax governance rules", () => {
  it("provisions account 2301 only when tax is enabled and the account is missing", () => {
    expect(shouldProvisionTaxPayableAccount(false)).toBe(false);
    expect(shouldProvisionTaxPayableAccount(true)).toBe(true);
    expect(shouldProvisionTaxPayableAccount(true, TAX_PAYABLE_ACCOUNT.code)).toBe(false);
  });
  it("normalizes a recorded before-and-after tax audit payload for safe display", () => {
    expect(normalizeTaxAuditMetadata({ before: { enableTax: false, defaultTaxRate: "0.00", taxNumber: null }, after: { enableTax: true, defaultTaxRate: "5.00", taxNumber: "TN-1" }, reason: "قرار إداري" })).toEqual({ before: { enableTax: false, defaultTaxRate: "0.00", taxNumber: null }, after: { enableTax: true, defaultTaxRate: "5.00", taxNumber: "TN-1" }, reason: "قرار إداري" });
  });
});
