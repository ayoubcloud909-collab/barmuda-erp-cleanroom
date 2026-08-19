import { describe, expect, it } from "vitest";
import { buildPostableInvoice } from "./invoicePostingRules";

describe("invoice posting rules", () => {
  const product = { id: "product-1", name: "خدمة", sku: "SERVICE-1", costCurrency: "USD" as const, costPrice: "5.000", sellPriceLyd: "50.000", minSellPriceLyd: "40.000" };
  it("fixes pricing, cost and tax snapshots at posting time", () => {
    const result = buildPostableInvoice({ products: [product], lines: [{ productId: product.id, quantity: "2.000", appliedUnitPriceLyd: "45.000" }], exchangeRateLyd: "7.000000", taxEnabled: true, taxRatePercent: "5.00", canOverridePrice: false });
    expect(result.totalBeforeDiscountLyd).toBe("100.000");
    expect(result.totalDiscountLyd).toBe("10.000");
    expect(result.totalBeforeTaxLyd).toBe("90.000");
    expect(result.totalCostLyd).toBe("70.000");
    expect(result.taxAmountLyd).toBe("4.500");
    expect(result.totalWithTaxLyd).toBe("94.500");
  });
  it("rejects a price below the floor without an authorized override", () => {
    expect(() => buildPostableInvoice({ products: [product], lines: [{ productId: product.id, quantity: "1.000", appliedUnitPriceLyd: "39.000" }], exchangeRateLyd: "7.000000", taxEnabled: false, taxRatePercent: "0.00", canOverridePrice: false })).toThrow("الحد الأدنى");
  });
});
