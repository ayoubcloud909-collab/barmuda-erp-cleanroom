import { describe, expect, it } from "vitest";
import { buildInvoiceRevisionDiff } from "./invoiceRevisionDiff";

describe("invoice revision diff", () => {
  it("captures an item quantity change and a payment-method replacement", () => {
    const diff = buildInvoiceRevisionDiff({ items: [{ productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "20.000" }], payments: [{ method: "cash", amountLyd: "20.000" }] }, { items: [{ productId: "item-a", quantity: "2.000", appliedUnitPriceLyd: "20.000" }], payments: [{ method: "bank_transfer", amountLyd: "40.000", referenceNo: "TRX-1" }] });
    expect(diff.hasChanges).toBe(true);
    expect(diff.changedItems).toHaveLength(1);
    expect(diff.changedPayments).toHaveLength(2);
  });
  it("does not generate an audit diff for unchanged lines", () => {
    const snapshot = { items: [{ productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "20.000" }], payments: [{ method: "cash", amountLyd: "20.000" }] };
    expect(buildInvoiceRevisionDiff(snapshot, snapshot)).toEqual({ changedItems: [], changedPayments: [], hasChanges: false });
  });
  it("keeps a price amendment attached to the same product line", () => {
    const diff = buildInvoiceRevisionDiff({ items: [{ productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "20.000" }], payments: [] }, { items: [{ productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "18.000" }], payments: [] });
    expect(diff.changedItems).toEqual([{ before: { productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "20.000" }, after: { productId: "item-a", quantity: "1.000", appliedUnitPriceLyd: "18.000" } }]);
  });
});
