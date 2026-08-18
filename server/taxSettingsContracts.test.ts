import { describe, expect, it } from "vitest";
import { taxSettingsUpdateSchema } from "./taxSettingsContracts";

describe("tax settings contract", () => {
  it("requires a reason and validates the percentage range", () => {
    expect(taxSettingsUpdateSchema.safeParse({ enableTax: true, defaultTaxRate: "5.00", reason: "تفعيل الضريبة الرسمية" }).success).toBe(true);
    expect(taxSettingsUpdateSchema.safeParse({ enableTax: true, defaultTaxRate: "105.00", reason: "تفعيل الضريبة الرسمية" }).success).toBe(false);
    expect(taxSettingsUpdateSchema.safeParse({ enableTax: false, defaultTaxRate: "0.00", reason: "لا" }).success).toBe(false);
  });
});
