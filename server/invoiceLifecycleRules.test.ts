import { describe, expect, it } from "vitest";
import { assertInvoiceTransition, canReopenInvoice } from "./invoiceLifecycleRules";

describe("invoice lifecycle rules", () => {
  it("permits only explicit lifecycle transitions", () => {
    expect(() => assertInvoiceTransition("draft", "pending_payment")).not.toThrow();
    expect(() => assertInvoiceTransition("posted", "draft")).toThrow("غير مسموح");
  });
  it("allows the creator during an open shift and demands a reason after closure", () => {
    expect(canReopenInvoice({ isCreator: true, shiftIsOpen: true, hasEditOthers: false, hasReopenPermission: false })).toBe(true);
    expect(canReopenInvoice({ isCreator: true, shiftIsOpen: false, hasEditOthers: false, hasReopenPermission: true })).toBe(false);
    expect(canReopenInvoice({ isCreator: false, shiftIsOpen: false, hasEditOthers: false, hasReopenPermission: true, reason: "تصحيح موثق" })).toBe(true);
  });
});
