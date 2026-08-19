import { describe, expect, it } from "vitest";
import { invoiceGovernanceUpdateSchema } from "./invoiceGovernanceContracts";

describe("invoice governance update contract", () => {
  it("requires an explicit reason for a policy change", () => {
    expect(invoiceGovernanceUpdateSchema.safeParse({ enableStrictShiftLock: true, requireCancelReason: true, reason: "تشديد رقابة الإقفال" }).success).toBe(true);
    expect(invoiceGovernanceUpdateSchema.safeParse({ enableStrictShiftLock: true, requireCancelReason: false, reason: "" }).success).toBe(false);
  });
});
