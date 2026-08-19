import { describe, expect, it } from "vitest";
import { assertCanCancelInvoice, assertInvoiceTransition, canReopenInvoice, requiresCancelReason } from "./invoiceLifecycleRules";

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
  it("requires an audited cancellation reason when policy or a strict closed shift demands it", () => {
    expect(requiresCancelReason({ requireCancelReason: false, strictShiftLock: false, shiftStatus: "closed" })).toBe(false);
    expect(requiresCancelReason({ requireCancelReason: true, strictShiftLock: false, shiftStatus: "open" })).toBe(true);
    expect(requiresCancelReason({ requireCancelReason: false, strictShiftLock: true, shiftStatus: "closed" })).toBe(true);
  });
  it("distinguishes the invoice creator, another cashier, and a closed shift for cancellation", () => {
    expect(() => assertCanCancelInvoice({ isCreator: true, shiftStatus: "open", hasEditOthers: false, hasReopenPermission: false })).not.toThrow();
    expect(() => assertCanCancelInvoice({ isCreator: false, shiftStatus: "open", hasEditOthers: false, hasReopenPermission: false })).toThrow("فواتير الآخرين");
    expect(() => assertCanCancelInvoice({ isCreator: false, shiftStatus: "open", hasEditOthers: true, hasReopenPermission: false })).not.toThrow();
    expect(() => assertCanCancelInvoice({ isCreator: true, shiftStatus: "closed", hasEditOthers: true, hasReopenPermission: false })).toThrow("وردية مغلقة");
    expect(() => assertCanCancelInvoice({ isCreator: false, shiftStatus: "closed", hasEditOthers: false, hasReopenPermission: true })).not.toThrow();
  });
});
