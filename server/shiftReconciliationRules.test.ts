import { describe, expect, it } from "vitest";
import { assertCanOpenShift, reconcileShiftCash } from "./shiftReconciliationRules";

describe("shift reconciliation rules", () => {
  it("allows only one active shift per cashier and a non-negative opening amount", () => {
    expect(() => assertCanOpenShift(false, "0.000")).not.toThrow();
    expect(() => assertCanOpenShift(true, "0.000")).toThrow("وردية جديدة");
  });
  it("calculates expected cash from sales, refunds, cash in, cash out, and a blind-count variance server-side", () => {
    expect(reconcileShiftCash({ openingCashLyd: "10.000", cashSalesLyd: "100.000", cashRefundsLyd: "5.000", cashInLyd: "7.000", cashOutLyd: "3.000", countedCashLyd: "101.000" })).toEqual({ expectedCashLyd: "109.000", countedCashLyd: "101.000", varianceLyd: "-8.000" });
  });
});
