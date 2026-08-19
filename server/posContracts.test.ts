import { describe, expect, it } from "vitest";
import { posInvoicePostSchema } from "./posContracts";

describe("POS invoice posting contract", () => {
  it("accepts a minimal structured invoice request", () => {
    expect(posInvoicePostSchema.safeParse({ items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "cash", amountLyd: "25.000" }] }).success).toBe(true);
  });
  it("refuses an empty invoice or non-positive payment", () => {
    expect(posInvoicePostSchema.safeParse({ items: [], payments: [] }).success).toBe(false);
    expect(posInvoicePostSchema.safeParse({ items: [{ productId: "product-0001", quantity: "1.000" }], payments: [{ method: "cash", amountLyd: "0.000" }] }).success).toBe(false);
  });
});
