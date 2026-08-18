import { describe, expect, it } from "vitest";
import { evaluateLinePrice, validateProductPricing, validateSplitPayment } from "./posRules";

describe("POS pricing and payment rules", () => {
  it("rejects a catalog minimum price above the standard selling price", () => {
    expect(() => validateProductPricing({ costPrice: "2.000", sellPriceLyd: "10.000", minSellPriceLyd: "11.000" })).toThrow("الحد الأدنى");
  });

  it("requires an explicit override reason for a price below the safety floor", () => {
    expect(() => evaluateLinePrice({ standardUnitPriceLyd: "10.000", minUnitPriceLyd: "8.000", appliedUnitPriceLyd: "7.000", quantity: "1.000", hasPriceOverride: true })).toThrow("سببا");
    expect(evaluateLinePrice({ standardUnitPriceLyd: "10.000", minUnitPriceLyd: "8.000", appliedUnitPriceLyd: "7.000", quantity: "1.000", hasPriceOverride: true, overrideReason: "موافقة مدير المبيعات" })).toEqual({ discountLyd: "3.000", lineTotalLyd: "7.000" });
    expect(evaluateLinePrice({ standardUnitPriceLyd: "10.000", minUnitPriceLyd: "8.000", appliedUnitPriceLyd: "8.500", quantity: "2.000", hasPriceOverride: false })).toEqual({ discountLyd: "3.000", lineTotalLyd: "17.000" });
  });

  it("enforces exact split-payment balance and credit-debt requirements", () => {
    expect(() => validateSplitPayment("10.000", [{ method: "cash", amountLyd: "6.000" }, { method: "bank_transfer", amountLyd: "3.000", referenceNo: "TX-1" }], { hasRegisteredCustomer: false, creditAvailableLyd: "0.000" })).toThrow("يطابق");
    expect(() => validateSplitPayment("10.000", [{ method: "credit_debt", amountLyd: "10.000" }], { hasRegisteredCustomer: true, creditAvailableLyd: "20.000" })).toThrow("تاريخ استحقاق");
    expect(() => validateSplitPayment("10.000", [{ method: "credit_debt", amountLyd: "10.000", creditDueAt: new Date("2030-01-01") }], { hasRegisteredCustomer: true, creditAvailableLyd: "4.000" })).toThrow("سقف الائتمان");
    expect(() => validateSplitPayment("10.000", [{ method: "credit_debt", amountLyd: "10.000", creditDueAt: new Date("2030-01-01") }], { hasRegisteredCustomer: true, creditAvailableLyd: "4.000", hasCreditOverride: true, creditOverrideReason: "اعتماد مدير الائتمان" })).not.toThrow();
    expect(() => validateSplitPayment("10.000", [{ method: "cash", amountLyd: "6.000" }, { method: "credit_debt", amountLyd: "4.000", creditDueAt: new Date("2030-01-01") }], { hasRegisteredCustomer: true, creditAvailableLyd: "4.000" })).not.toThrow();
  });
});
