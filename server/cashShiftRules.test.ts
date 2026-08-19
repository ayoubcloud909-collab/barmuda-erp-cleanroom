import { describe, expect, it } from "vitest";
import { assertCashPaymentShift } from "./cashShiftRules";

describe("cash payment shift guard", () => {
  it("allows fully non-cash payments without an open shift", () => {
    expect(() => assertCashPaymentShift({ cashAmountLyd: "0.000", shift: null })).not.toThrow();
  });
  it("rejects any cash amount without an open cashier shift and treasury", () => {
    expect(() => assertCashPaymentShift({ cashAmountLyd: "1.000", shift: null })).toThrow("وردية مفتوحة");
    expect(() => assertCashPaymentShift({ cashAmountLyd: "1.000", shift: { status: "closed", treasuryId: "treasury-1" } })).toThrow("وردية مفتوحة");
    expect(() => assertCashPaymentShift({ cashAmountLyd: "1.000", shift: { status: "open", treasuryId: "treasury-1" } })).not.toThrow();
  });
});
