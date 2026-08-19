import { describe, expect, it } from "vitest";
import { cashMoveCreateSchema, shiftCloseSchema, shiftOpenSchema } from "./treasuryContracts";

describe("treasury and shift contracts", () => {
  it("requires a treasury and a non-negative opening amount to open a shift", () => {
    expect(shiftOpenSchema.safeParse({ treasuryId: "treasury-0001", openingCashLyd: "0.000" }).success).toBe(true);
    expect(shiftOpenSchema.safeParse({ treasuryId: "treasury-0001", openingCashLyd: "-1.000" }).success).toBe(false);
  });
  it("requires categorized and explained non-zero cash moves", () => {
    expect(cashMoveCreateSchema.safeParse({ shiftId: "shift-0001", type: "cash_out", amountLyd: "10.000", reasonCategory: "expense", notes: "شراء مستلزمات تشغيلية" }).success).toBe(true);
    expect(cashMoveCreateSchema.safeParse({ shiftId: "shift-0001", type: "cash_out", amountLyd: "0.000", reasonCategory: "expense", notes: "شراء" }).success).toBe(false);
  });
  it("requires the policy-specific cash sweep amount", () => {
    expect(shiftCloseSchema.safeParse({ shiftId: "shift-0001", countedCashLyd: "100.000", sweepPolicy: "keep_float" }).success).toBe(false);
    expect(shiftCloseSchema.safeParse({ shiftId: "shift-0001", countedCashLyd: "100.000", sweepPolicy: "custom", customSweepLyd: "50.000" }).success).toBe(true);
  });
});
