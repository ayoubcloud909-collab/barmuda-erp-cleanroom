import { describe, expect, it } from "vitest";
import { posInvoicePostSchema, posInvoiceRepostSchema } from "./posContracts";

describe("POS invoice posting contract", () => {
  it("accepts a minimal structured invoice request", () => {
    expect(posInvoicePostSchema.safeParse({ items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "cash", amountLyd: "25.000" }] }).success).toBe(true);
  });
  it("validates an optional bounded credit-term amendment", () => {
    expect(posInvoicePostSchema.safeParse({ creditTermsDays: 45, creditTermsReason: "اتفاق مكتوب", items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "credit_debt", amountLyd: "25.000" }] }).success).toBe(true);
    expect(posInvoicePostSchema.safeParse({ creditTermsDays: 0, items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "credit_debt", amountLyd: "25.000" }] }).success).toBe(false);
  });
  it("refuses an empty invoice or non-positive payment", () => {
    expect(posInvoicePostSchema.safeParse({ items: [], payments: [] }).success).toBe(false);
    expect(posInvoicePostSchema.safeParse({ items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "cash", amountLyd: "0.000" }] }).success).toBe(false);
  });
  it("requires the identity of the modifying invoice before re-posting it", () => {
    const base = { items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "bank_transfer", amountLyd: "25.000" }] };
    expect(posInvoiceRepostSchema.safeParse(base).success).toBe(false);
    expect(posInvoiceRepostSchema.safeParse({ ...base, invoiceId: "invoice-0001" }).success).toBe(true);
  });
});
