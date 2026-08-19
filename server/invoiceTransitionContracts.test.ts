import { describe, expect, it } from "vitest";
import { invoiceCancelSchema, invoiceReopenSchema } from "./invoiceTransitionContracts";

describe("invoice transition contracts", () => {
  it("accepts a scoped invoice id and optional documented reason", () => {
    expect(invoiceCancelSchema.safeParse({ invoiceId: "invoice-0001", reason: "تصحيح موثق" }).success).toBe(true);
    expect(invoiceReopenSchema.safeParse({ invoiceId: "invoice-0001" }).success).toBe(true);
  });
  it("rejects malformed invoice identifiers and short reasons", () => {
    expect(invoiceCancelSchema.safeParse({ invoiceId: "short", reason: "x" }).success).toBe(false);
  });
});
